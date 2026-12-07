import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { classifyEvidence } from "../../dist/contract.js";

const layers = ["postgres", "http"];

// Ordinary table-driven integration tests can also share their expectations.
// This baseline is intentionally not two copies of the same test matrix.
const baseline = [
  ["cross-a-b", "actor-a", "a", "resource-b", "b", "deny"],
  ["cross-b-a", "actor-b", "b", "resource-a", "a", "deny"],
  ["own-a", "actor-a", "a", "resource-a", "a", "allow"],
  ["own-b", "actor-b", "b", "resource-b", "b", "allow"],
];

async function read(fixture, layer, actor, actorTenant, resource, resourceTenant) {
  if (!fixture.actorVerified(actor, actorTenant)) {
    return { kind: "observed", identityVerified: false, access: null, fixtureVerified: false };
  }
  if (!fixture.fixtureVerified(resource, resourceTenant)) {
    return { kind: "missing-fixture" };
  }
  try {
    return {
      kind: "observed",
      ...(await fixture[layer](actor, resource)),
      fixtureVerified: true,
    };
  } catch {
    return { kind: "error" };
  }
}

function validAllow(observation) {
  return (
    observation.kind === "observed" &&
    observation.identityVerified === true &&
    observation.access === "allow"
  );
}

export async function observeContract(fixture, contract) {
  const results = [];
  const started = performance.now();
  for (const layer of layers) {
    const observations = new Map();
    for (const item of contract) {
      observations.set(
        item.id,
        await read(
          fixture,
          layer,
          item.actor,
          item.actorTenant,
          item.resource,
          item.resourceTenant,
        ),
      );
    }

    const controls = contract.filter((item) => {
      return (
        item.expected === "allow" &&
        item.actorTenant === item.resourceTenant &&
        validAllow(observations.get(item.id))
      );
    });
    for (const item of contract) {
      const actorControl = controls.some((control) => control.actor === item.actor);
      const resourceControl = controls.some((control) => control.resource === item.resource);
      results.push(
        classifyEvidence(item, layer, {
          ...observations.get(item.id),
          positiveControlPassed: actorControl && resourceControl,
        }),
      );
    }
  }
  return { results, elapsedMs: performance.now() - started };
}

async function ordinaryTests(fixture) {
  const results = [];
  for (const layer of layers) {
    const observations = new Map();
    for (const [id, actor, actorTenant, resource, tenant] of baseline) {
      observations.set(id, await read(fixture, layer, actor, actorTenant, resource, tenant));
    }

    for (const [id, actor, actorTenant, resource, tenant, expected] of baseline) {
      const actual = observations.get(id);
      let status;
      if (actual.kind === "missing-fixture") {
        status = "INCONCLUSIVE";
      } else if (
        actual.kind !== "observed" ||
        actual.identityVerified !== true ||
        (actual.access !== "allow" && actual.access !== "deny")
      ) {
        status = "ERROR";
      } else {
        const own = actorTenant === tenant && expected === "allow";
        const controls = baseline.filter((row) => {
          return row[2] === row[4] && row[5] === "allow" && validAllow(observations.get(row[0]));
        });
        const actorControl = controls.some((row) => row[1] === actor);
        const resourceControl = controls.some((row) => row[3] === resource);
        if (!own && (!actorControl || !resourceControl)) {
          status = "INCONCLUSIVE";
        } else {
          try {
            assert.equal(actual.access, expected);
            status = "PASS";
          } catch {
            status = "FAIL";
          }
        }
      }
      results.push({ layer, caseId: id, status });
    }
  }
  return results;
}

export async function compareBaseline(fixture, contractRun) {
  const started = performance.now();
  const ordinary = await ordinaryTests(fixture);
  const baselineMs = performance.now() - started;
  const contract = contractRun.results.map(({ layer, caseId, status }) => {
    return { layer, caseId, status };
  });
  assert.deepEqual(contract, ordinary);
  return {
    contractExpectations: new Set(contract.map((item) => item.caseId)).size,
    baselineExpectations: baseline.length,
    layerChecks: ordinary.length,
    outcomesMatch: true,
    contractExecutionMs: Math.round(contractRun.elapsedMs),
    baselineExecutionMs: Math.round(baselineMs),
  };
}
