import assert from "node:assert/strict";
import { classifyEvidence, validateContract } from "../../dist/contract.js";
import { reportEvidence } from "../../dist/evidence-report.js";
import { summarizeRun } from "../../dist/run-summary.js";

const layers = ["postgres", "http"];
const forms = {
  A: { tenants: ["a", "b"], resourceType: "documents", addedType: "attachments" },
  B: { tenants: ["x", "y"], resourceType: "reports", addedType: "exports" },
};

// This is a deterministic observation simulator, not a database or HTTP server.
// The fixture policy is independent of the test expectation table.
export function scenario(form, stage = 0, fault = "none") {
  const definition = forms[form];
  if (!definition || ![0, 1, 2].includes(stage)) {
    throw new TypeError("Unknown study form or stage.");
  }
  if (
    ![
      "none",
      "postgres",
      "http",
      "missing",
      "identity",
      "transport",
      "control",
      "cleanup",
    ].includes(fault)
  ) {
    throw new TypeError("Unknown synthetic fault.");
  }
  const [a, b] = definition.tenants;
  const actors = [a + "1", a + "2", b + "1"];
  const resources = actors.map((id) => id + "-item");
  if (stage > 0) resources.push(actors[0] + "-added");
  const actorTenant = new Map(actors.map((id) => [id, id[0]]));
  const resourceTenant = new Map(resources.map((id) => [id, id[0]]));
  const owner = new Map(resources.map((id) => [id, id.split("-")[0]]));
  const mappings = {
    postgresActors: new Map(actors.map((id) => [id, "role_" + id])),
    httpActors: new Map(actors.map((id) => [id, "identity_" + id])),
    postgresResources: new Map(resources.map((id, index) => [id, "row_" + (index + 1)])),
    httpResources: new Map(
      resources.map((id) => [
        id,
        "/" + (id.endsWith("-added") ? definition.addedType : definition.resourceType) + "/" + id,
      ]),
    ),
  };
  const target = actors[2] + "--" + resources[0];
  let reads = 0;
  return {
    actors,
    resources,
    actorTenant,
    resourceTenant,
    owner,
    mappings,
    target,
    cleanup: fault === "cleanup" ? "not-verified" : "succeeded",
    readCount: () => reads,
    observe(layer, actor, resource) {
      reads += 1;
      if (!layers.includes(layer) || !actorTenant.has(actor) || !resourceTenant.has(resource)) {
        throw new Error("Unknown synthetic observation.");
      }
      if (fault === "missing" && resource === resources[2]) {
        return { kind: "missing-fixture" };
      }
      if (fault === "transport" && layer === "http") {
        return { kind: "error" };
      }
      let allow = actorTenant.get(actor) === resourceTenant.get(resource);
      if (stage === 2 && resource === resources[0]) allow = actor === owner.get(resource);
      if (fault === layer && actor + "--" + resource === target) allow = true;
      if (fault === "control" && actor === actors[2] && resource === resources[2]) allow = false;
      return {
        kind: "observed",
        access: allow ? "allow" : "deny",
        identityVerified: !(fault === "identity" && actor === actors[2]),
        fixtureVerified: true,
        raw: "synthetic-private-marker",
      };
    },
  };
}

// Explicit reference expectation table; not derived from fixture policy.
export function expectations(fixture, stage) {
  const rows = [
    ["allow", "allow", "deny", "allow"],
    [stage === 2 ? "deny" : "allow", "allow", "deny", "allow"],
    ["deny", "deny", "allow", "deny"],
  ];
  return fixture.actors.flatMap((actor, i) =>
    fixture.resources.map((resource, j) => ({
      id: actor + "--" + resource,
      actor,
      actorTenant: fixture.actorTenant.get(actor),
      resource,
      resourceTenant: fixture.resourceTenant.get(resource),
      action: "read",
      expected: rows[i][j],
    })),
  );
}

function own(item) {
  return item.expected === "allow" && item.actorTenant === item.resourceTenant;
}

function read(fixture, layer, item) {
  try {
    return fixture.observe(layer, item.actor, item.resource);
  } catch {
    return { kind: "error" };
  }
}

// Shared fixture plumbing, not shared outcome classification.
function observations(fixture, cases, layer) {
  return new Map(cases.map((item) => [item.id, read(fixture, layer, item)]));
}

function controlPassed(cases, observed, item) {
  const valid = cases.filter((candidate) => {
    const value = observed.get(candidate.id);
    return (
      own(candidate) &&
      value.kind === "observed" &&
      value.identityVerified === true &&
      value.fixtureVerified === true &&
      value.access === "allow"
    );
  });
  return (
    valid.some((candidate) => candidate.actor === item.actor) &&
    valid.some((candidate) => candidate.resource === item.resource)
  );
}

// Study-specific preflight: require explicit, unique mappings and complete cases.
// Applied equally to both workflows; not part of the production API.
export function verifyInput(fixture, cases) {
  for (const [name, ids] of [
    ["postgresActors", fixture.actors],
    ["httpActors", fixture.actors],
    ["postgresResources", fixture.resources],
    ["httpResources", fixture.resources],
  ]) {
    const map = fixture.mappings[name];
    if (
      map.size !== ids.length ||
      ids.some((id) => !map.has(id) || typeof map.get(id) !== "string" || !map.get(id)) ||
      new Set(map.values()).size !== ids.length
    ) {
      throw new TypeError("Invalid study mapping.");
    }
  }
  const expectedIds = fixture.actors.flatMap((actor) =>
    fixture.resources.map((resource) => actor + "--" + resource),
  );
  if (
    cases.length !== expectedIds.length ||
    new Set(cases.map((item) => item.id)).size !== expectedIds.length ||
    cases.some(
      (item) =>
        !expectedIds.includes(item.id) ||
        item.id !== item.actor + "--" + item.resource ||
        fixture.actorTenant.get(item.actor) !== item.actorTenant ||
        fixture.resourceTenant.get(item.resource) !== item.resourceTenant ||
        item.action !== "read" ||
        !["allow", "deny"].includes(item.expected),
    )
  ) {
    throw new TypeError("Invalid study case matrix.");
  }
  for (const [resource, actor] of fixture.owner) {
    if (!cases.some((item) => item.actor === actor && item.resource === resource && own(item))) {
      throw new TypeError("Missing own-item study control.");
    }
  }
}

function ordinaryClassify(item, layer, value, passed) {
  let status;
  let reason;
  let observed = null;
  if (value.kind === "error") {
    [status, reason] = ["ERROR", "adapter-error"];
  } else if (value.kind === "missing-fixture") {
    [status, reason] = ["INCONCLUSIVE", "fixture-unverified"];
  } else if (value.kind === "unsupported") {
    [status, reason] = ["INCONCLUSIVE", "unsupported-observation"];
  } else if (value.kind !== "observed") {
    [status, reason] = ["ERROR", "invalid-evidence"];
  } else if (value.identityVerified !== true) {
    [status, reason] = ["ERROR", "identity-unverified"];
  } else if (!["allow", "deny"].includes(value.access)) {
    [status, reason] = ["ERROR", "invalid-evidence"];
  } else if (value.fixtureVerified !== true) {
    [status, reason] = ["INCONCLUSIVE", "fixture-unverified"];
  } else if (!passed && !own(item)) {
    [status, reason] = ["INCONCLUSIVE", "positive-control-failed"];
  } else {
    observed = value.access;
    try {
      assert.equal(observed, item.expected);
      [status, reason] = ["PASS", "expectation-matched"];
    } catch {
      [status, reason] = ["FAIL", "expectation-violated"];
    }
  }
  return { caseId: item.id, layer, expected: item.expected, observed, status, reason };
}

function ordinaryReport(cases, results) {
  if (results.length !== cases.length * layers.length) {
    throw new TypeError("Incomplete ordinary report.");
  }
  return [...cases]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((item) => {
      const pair = layers.map((layer) => {
        const entries = results.filter((row) => row.caseId === item.id && row.layer === layer);
        if (entries.length !== 1 || entries[0].expected !== item.expected) {
          throw new TypeError("Invalid ordinary report.");
        }
        return entries[0];
      });
      const [postgres, http] = pair;
      return {
        caseId: item.id,
        expected: item.expected,
        postgres,
        http,
        statusDisagreement: postgres.status !== http.status,
        accessDisagreement:
          postgres.observed !== null &&
          http.observed !== null &&
          postgres.observed !== http.observed,
      };
    });
}

export function executeStudy(fixture, input, workflow) {
  if (!["O", "E"].includes(workflow)) throw new TypeError("Unknown study workflow.");
  verifyInput(fixture, input);
  const cases = workflow === "E" ? validateContract(input) : input;
  const results = layers.flatMap((layer) => {
    const observed = observations(fixture, cases, layer);
    return cases.map((item) => {
      const value = observed.get(item.id);
      const passed = controlPassed(cases, observed, item);
      return workflow === "E"
        ? classifyEvidence(item, layer, { ...value, positiveControlPassed: passed })
        : ordinaryClassify(item, layer, value, passed);
    });
  });
  const report = workflow === "E" ? reportEvidence(cases, results) : ordinaryReport(cases, results);
  const statuses = results.map((item) => item.status);
  const overall =
    workflow === "E"
      ? summarizeRun(statuses, fixture.cleanup).status
      : fixture.cleanup !== "succeeded" || statuses.includes("ERROR")
        ? "ERROR"
        : statuses.includes("FAIL")
          ? "FAIL"
          : statuses.includes("INCONCLUSIVE")
            ? "INCONCLUSIVE"
            : "PASS";
  return { report, overall };
}
