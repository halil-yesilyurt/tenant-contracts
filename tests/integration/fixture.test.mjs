import assert from "node:assert/strict";
import test from "node:test";
import { validateContract } from "../../dist/contract.js";
import { summarizeRun } from "../../dist/run-summary.js";
import { withFixture } from "./fixture.mjs";
import { compareBaseline, observeContract } from "./comparison.mjs";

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

async function observe(fixture, diagnostic = () => {}) {
  const results = await observeContract(fixture, contract);
  const comparison = await compareBaseline(fixture, results);
  diagnostic(JSON.stringify(comparison));
  return results.results;
}

test("secure fixture passes both layers and rejects privileged identity", async (t) => {
  const results = await withFixture("secure", async (fixture) => {
    t.diagnostic("PostgreSQL image ID: " + fixture.imageId);
    t.diagnostic("PostgreSQL registry digest: " + fixture.imageDigest);
    assert.equal((await fixture.checkPrivilegedIdentity()).identityVerified, false);
    return observe(fixture, (message) => t.diagnostic(message));
  });
  assert.equal(results.length, 8);
  const statuses = results.map((item) => item.status);
  assert.equal(summarizeRun(statuses, "succeeded").status, "PASS");
});

for (const [mode, layer] of [
  ["database-regression", "postgres"],
  ["http-regression", "http"],
]) {
  test(mode + " fails only the affected layer", async (t) => {
    const results = await withFixture(mode, (fixture) => {
      return observe(fixture, (message) => t.diagnostic(message));
    });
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

test("a missing resource is inconclusive rather than a successful denial", async () => {
  const results = await withFixture("missing-resource", observe);
  assert.equal(results.length, 8);
  for (const layer of ["postgres", "http"]) {
    const cases = new Map(
      results.filter((item) => item.layer === layer).map((item) => [item.caseId, item]),
    );
    for (const id of ["cross-a-b", "own-b"]) {
      assert.equal(cases.get(id).status, "INCONCLUSIVE");
      assert.equal(cases.get(id).reason, "fixture-unverified");
    }
    assert.equal(cases.get("cross-b-a").status, "INCONCLUSIVE");
    assert.equal(cases.get("cross-b-a").reason, "positive-control-failed");
    assert.equal(cases.get("own-a").status, "PASS");
  }
  const statuses = results.map((item) => item.status);
  assert.equal(summarizeRun(statuses, "succeeded").status, "INCONCLUSIVE");
});

test("an HTTP timeout is an error rather than a successful denial", async () => {
  const results = await withFixture("http-timeout", observe);
  assert.equal(results.length, 8);
  const http = new Map(
    results.filter((item) => item.layer === "http").map((item) => [item.caseId, item]),
  );
  for (const id of ["cross-a-b", "own-b"]) {
    assert.equal(http.get(id).status, "ERROR");
    assert.equal(http.get(id).reason, "adapter-error");
  }
  assert.equal(http.get("cross-b-a").status, "INCONCLUSIVE");
  assert.equal(http.get("cross-b-a").reason, "positive-control-failed");
  assert.equal(http.get("own-a").status, "PASS");
  assert.ok(
    results.filter((item) => item.layer === "postgres").every((item) => item.status === "PASS"),
  );
  const statuses = results.map((item) => item.status);
  assert.equal(summarizeRun(statuses, "succeeded").status, "ERROR");
});

test("a failed owner control blocks dependent denials", async () => {
  const results = await withFixture("positive-control-regression", observe);
  const postgres = new Map(
    results.filter((item) => item.layer === "postgres").map((item) => [item.caseId, item]),
  );
  assert.equal(results.length, 8);
  assert.equal(postgres.get("own-a").status, "PASS");
  assert.equal(postgres.get("own-b").status, "FAIL");
  assert.equal(postgres.get("own-b").reason, "expectation-violated");
  for (const id of ["cross-a-b", "cross-b-a"]) {
    assert.equal(postgres.get(id).status, "INCONCLUSIVE");
    assert.equal(postgres.get(id).reason, "positive-control-failed");
  }
  assert.ok(
    results.filter((item) => item.layer === "http").every((item) => item.status === "PASS"),
  );
  const statuses = results.map((item) => item.status);
  assert.equal(summarizeRun(statuses, "succeeded").status, "FAIL");
});

test("operation failure propagates after verified fixture teardown", async () => {
  await assert.rejects(
    withFixture("secure", async () => {
      throw new Error("Synthetic operation failure.");
    }),
    /^Error: Synthetic operation failure\.$/,
  );
});

test("a real Docker cleanup command failure rejects an otherwise passing run", async () => {
  let operationCompleted = false;
  await assert.rejects(
    withFixture("cleanup-failure", async (fixture) => {
      const results = await observe(fixture);
      assert.equal(results.length, 8);
      assert.ok(results.every((item) => item.status === "PASS"));
      operationCompleted = true;
    }),
    /^Error: Docker fixture command failed: rm$/,
  );
  assert.equal(operationCompleted, true);
});
