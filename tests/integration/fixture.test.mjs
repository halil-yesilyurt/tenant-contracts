import assert from "node:assert/strict";
import test from "node:test";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { classifyEvidence, validateContract } from "../../dist/contract.js";
import { summarizeRun } from "../../dist/run-summary.js";
import { reportEvidence } from "../../dist/evidence-report.js";
import { withFixture } from "./fixture.mjs";
import { compareBaseline, comparePair, observeContract } from "./comparison.mjs";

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
  const report = reportEvidence(contract, results.results);
  assert.deepEqual(reportEvidence(contract, [...results.results].reverse()), report);
  diagnostic(JSON.stringify(report));
  return results.results;
}

test("secure fixture passes both layers and rejects privileged identity", async (t) => {
  const started = performance.now();
  const results = await withFixture("secure", async (fixture) => {
    t.diagnostic("first-fixture-setup-ms " + Math.round(performance.now() - started));
    t.diagnostic("PostgreSQL image ID: " + fixture.imageId);
    t.diagnostic("PostgreSQL registry digest: " + fixture.imageDigest);
    const privileged = await fixture.checkPrivilegedIdentity();
    assert.equal(privileged.identityVerified, false);
    const privilegedResult = classifyEvidence(contract[0], "postgres", {
      kind: "observed",
      ...privileged,
      fixtureVerified: true,
      positiveControlPassed: true,
    });
    assert.equal(privilegedResult.status, "ERROR");
    assert.equal(privilegedResult.reason, "identity-unverified");

    const mismatched = validateContract([
      {
        ...contract.find((item) => item.id === "own-b"),
        actor: "actor-a",
      },
    ]);
    const wrongMapping = await observeContract(fixture, mismatched);
    assert.equal(wrongMapping.results.length, 2);
    for (const item of wrongMapping.results) {
      assert.equal(item.status, "ERROR");
      assert.equal(item.reason, "identity-unverified");
    }
    const wrongResource = validateContract([
      {
        ...contract.find((item) => item.id === "own-b"),
        resource: "resource-a",
      },
    ]);
    const wrongOwnership = await observeContract(fixture, wrongResource);
    assert.equal(wrongOwnership.results.length, 2);
    for (const item of wrongOwnership.results) {
      assert.equal(item.status, "INCONCLUSIVE");
      assert.equal(item.reason, "fixture-unverified");
    }
    return observe(fixture, (message) => t.diagnostic(message));
  });
  assert.equal(results.length, 8);
  const statuses = results.map((item) => item.status);
  assert.equal(summarizeRun(statuses, "succeeded").status, "PASS");
  assert.ok(reportEvidence(contract, results).every((item) => !item.statusDisagreement));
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
    const report = reportEvidence(contract, results);
    assert.deepEqual(
      report.filter((item) => item.accessDisagreement).map((item) => item.caseId),
      ["cross-a-b", "cross-b-a"],
    );
    assert.deepEqual(
      report.filter((item) => item.statusDisagreement).map((item) => item.caseId),
      ["cross-a-b", "cross-b-a"],
    );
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
  const report = reportEvidence(contract, results);
  assert.ok(report.every((item) => !item.accessDisagreement));
  assert.deepEqual(
    report.filter((item) => item.statusDisagreement).map((item) => item.caseId),
    ["cross-a-b", "cross-b-a", "own-b"],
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

for (const mode of ["http-authentication-regression", "http-identity-regression"]) {
  test(mode + " cannot become an authorization denial", async () => {
    const results = await withFixture(mode, observe);
    assert.equal(results.length, 8);
    const http = new Map(
      results.filter((item) => item.layer === "http").map((item) => [item.caseId, item]),
    );
    for (const id of ["cross-b-a", "own-b"]) {
      assert.equal(http.get(id).status, "ERROR");
      assert.equal(http.get(id).reason, "identity-unverified");
    }
    assert.equal(http.get("cross-a-b").status, "INCONCLUSIVE");
    assert.equal(http.get("cross-a-b").reason, "positive-control-failed");
    assert.equal(http.get("own-a").status, "PASS");
    assert.ok(
      results.filter((item) => item.layer === "postgres").every((item) => item.status === "PASS"),
    );
    assert.equal(
      summarizeRun(
        results.map((item) => item.status),
        "succeeded",
      ).status,
      "ERROR",
    );
  });
}

test("a loopback connection reset is an error rather than a denial", async () => {
  const results = await withFixture("http-connection-reset", observe);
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
  assert.equal(
    summarizeRun(
      results.map((item) => item.status),
      "succeeded",
    ).status,
    "ERROR",
  );
});

test("counterbalanced paired timing preserves equivalent secure observations", async (t) => {
  const started = performance.now();
  let teardownStarted;
  const measurement = await withFixture("secure", async (fixture) => {
    const setupMs = Math.round(performance.now() - started);
    for (const first of ["contract", "baseline"]) {
      const warmup = await comparePair(fixture, contract, first);
      assert.ok(warmup.results.every((item) => item.status === "PASS"));
    }

    const samples = [];
    for (const first of ["contract", "baseline", "contract", "baseline", "contract", "baseline"]) {
      const { results, ...sample } = await comparePair(fixture, contract, first);
      assert.equal(results.length, 8);
      assert.ok(results.every((item) => item.status === "PASS"));
      samples.push(sample);
    }
    assert.equal(samples.filter((sample) => sample.first === "contract").length, 3);
    assert.equal(samples.filter((sample) => sample.first === "baseline").length, 3);

    function summarize(key) {
      const values = samples.map((sample) => sample[key]).sort((a, b) => a - b);
      return {
        medianMs: (values[2] + values[3]) / 2,
        minMs: values[0],
        maxMs: values[5],
      };
    }

    const result = {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      imageDigest: fixture.imageDigest,
      warmupPairs: 2,
      setupMs,
      samples,
      contract: summarize("contractExecutionMs"),
      baseline: summarize("baselineExecutionMs"),
    };
    teardownStarted = performance.now();
    return result;
  });
  t.diagnostic(
    "paired-timing " +
      JSON.stringify({
        ...measurement,
        teardownMs: Math.round(performance.now() - teardownStarted),
        totalMs: Math.round(performance.now() - started),
      }),
  );
});

test("a stopped HTTP listener cannot become an authorization denial", async () => {
  const results = await withFixture("http-unavailable", async (fixture) => {
    await assert.rejects(fixture.http("actor-a", "resource-a"), (error) => {
      return error.cause?.code === "ECONNREFUSED";
    });
    return observe(fixture);
  });
  assert.equal(results.length, 8);
  const http = results.filter((item) => item.layer === "http");
  const postgres = results.filter((item) => item.layer === "postgres");
  assert.equal(http.length, 4);
  assert.equal(postgres.length, 4);
  assert.ok(http.every((item) => item.status === "ERROR" && item.reason === "adapter-error"));
  assert.ok(postgres.every((item) => item.status === "PASS"));
  const statuses = results.map((item) => item.status);
  assert.equal(summarizeRun(statuses, "succeeded").status, "ERROR");
  const report = reportEvidence(contract, results);
  assert.ok(report.every((item) => item.statusDisagreement && !item.accessDisagreement));
});

for (const mode of ["http-unexpected-404", "http-server-error", "http-wrong-resource"]) {
  test(mode + " cannot become valid isolation evidence", async () => {
    const results = await withFixture(mode, observe);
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
    assert.equal(
      summarizeRun(
        results.map((item) => item.status),
        "succeeded",
      ).status,
      "ERROR",
    );
  });
}
