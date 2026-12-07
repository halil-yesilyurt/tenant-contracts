import assert from "node:assert/strict";
import test from "node:test";
import { classifyEvidence, validateContract } from "../../dist/contract.js";
import { summarizeRun } from "../../dist/run-summary.js";
import { withFixture } from "./fixture.mjs";

const contract = validateContract([
  {
    id: "own-a",
    actor: "actor-a",
    actorTenant: "a",
    resource: "resource-a",
    resourceTenant: "a",
    action: "read",
    expected: "allow",
  },
  {
    id: "own-b",
    actor: "actor-b",
    actorTenant: "b",
    resource: "resource-b",
    resourceTenant: "b",
    action: "read",
    expected: "allow",
  },
  {
    id: "cross-a-b",
    actor: "actor-a",
    actorTenant: "a",
    resource: "resource-b",
    resourceTenant: "b",
    action: "read",
    expected: "deny",
  },
  {
    id: "cross-b-a",
    actor: "actor-b",
    actorTenant: "b",
    resource: "resource-a",
    resourceTenant: "a",
    action: "read",
    expected: "deny",
  },
]);

async function observe(fixture) {
  const results = [];
  for (const layer of ["postgres", "http"]) {
    const positives = new Map();
    for (const item of contract.filter((entry) => entry.expected === "allow")) {
      const observation = await fixture[layer](item.actor, item.resource);
      positives.set(item.actor, observation.identityVerified && observation.access === "allow");
    }
    for (const item of contract) {
      const observation = await fixture[layer](item.actor, item.resource);
      const evidence = {
        kind: "observed",
        ...observation,
        fixtureVerified: fixture.fixtureVerified(item.resource, item.resourceTenant),
        positiveControlPassed: positives.get(item.actor) === true,
      };
      results.push(classifyEvidence(item, layer, evidence));
    }
  }
  return results;
}

test("secure fixture passes both layers and rejects privileged identity", async (t) => {
  const results = await withFixture("secure", async (fixture) => {
    t.diagnostic("PostgreSQL image ID: " + fixture.imageId);
    assert.equal((await fixture.checkPrivilegedIdentity()).identityVerified, false);
    return observe(fixture);
  });
  assert.equal(results.length, 8);
  const statuses = results.map((item) => item.status);
  assert.equal(summarizeRun(statuses, "succeeded").status, "PASS");
});

for (const [mode, layer] of [
  ["database-regression", "postgres"],
  ["http-regression", "http"],
]) {
  test(mode + " fails only the affected layer", async () => {
    const results = await withFixture(mode, observe);
    const failures = results.filter((item) => item.status === "FAIL");
    assert.deepEqual(
      failures.map((item) => [item.layer, item.caseId]),
      [
        [layer, "cross-a-b"],
        [layer, "cross-b-a"],
      ],
    );
    assert.equal(results.filter((item) => item.status === "PASS").length, 6);
    const statuses = results.map((item) => item.status);
    assert.equal(summarizeRun(statuses, "succeeded").status, "FAIL");
  });
}
