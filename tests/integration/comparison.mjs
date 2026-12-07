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
      let reason;
      let observed = null;
      if (actual.kind === "missing-fixture") {
        status = "INCONCLUSIVE";
        reason = "fixture-unverified";
      } else if (actual.kind === "error") {
        status = "ERROR";
        reason = "adapter-error";
      } else if (actual.kind === "observed" && actual.identityVerified !== true) {
        status = "ERROR";
        reason = "identity-unverified";
      } else if (
        actual.kind !== "observed" ||
        (actual.access !== "allow" && actual.access !== "deny")
      ) {
        status = "ERROR";
        reason = "invalid-evidence";
      } else {
        const own = actorTenant === tenant && expected === "allow";
        const controls = baseline.filter((row) => {
          return row[2] === row[4] && row[5] === "allow" && validAllow(observations.get(row[0]));
        });
        const actorControl = controls.some((row) => row[1] === actor);
        const resourceControl = controls.some((row) => row[3] === resource);
        if (!own && (!actorControl || !resourceControl)) {
          status = "INCONCLUSIVE";
          reason = "positive-control-failed";
        } else {
          observed = actual.access;
          try {
            assert.equal(actual.access, expected);
            status = "PASS";
            reason = "expectation-matched";
          } catch {
            status = "FAIL";
            reason = "expectation-violated";
          }
        }
      }
      results.push({ caseId: id, layer, expected, observed, status, reason });
    }
  }
  return results;
}

export async function compareBaseline(fixture, contractRun) {
  const started = performance.now();
  const ordinary = await ordinaryTests(fixture);
  const baselineMs = performance.now() - started;
  const contract = contractRun.results;
  assert.deepEqual(contract, ordinary);
  return {
    contractExpectations: new Set(contract.map((item) => item.caseId)).size,
    baselineExpectations: baseline.length,
    layerChecks: ordinary.length,
    outcomesMatch: true,
    diagnosticsMatch: true,
    contractExecutionMs: Math.round(contractRun.elapsedMs),
    baselineExecutionMs: Math.round(baselineMs),
  };
}
