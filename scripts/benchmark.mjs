import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { performance } from "node:perf_hooks";
import process from "node:process";
import {
  compileContract,
  collectHttpObservations,
  collectPostgresObservations,
  evaluateContract,
} from "../dist/index.js";
import { createFixture } from "../examples/local-fixture.mjs";
import { ordinary } from "./ordinary-baseline.mjs";

function workload(size) {
  const tenants = Array.from({ length: size }, (_, index) => String.fromCharCode(97 + index));
  const actors = tenants.map((tenant) => ({ id: "actor-" + tenant, tenant, role: "member" }));
  const resources = tenants.map((tenant) => ({ id: "resource-" + tenant, tenant }));
  const expectations = actors.flatMap((actor) =>
    resources.map((resource) => ({
      id: actor.tenant + "-" + resource.tenant,
      actor: actor.id,
      resource: resource.id,
      expected: actor.tenant === resource.tenant ? "allow" : "deny",
    })),
  );
  const declaration = { tenants, actors, resources, expectations };
  return { declaration, rows: compileContract(declaration).cases };
}

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const middle = Math.floor(sorted.length / 2);
  return {
    n: values.length,
    medianMs: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
    minMs: sorted[0],
    maxMs: sorted.at(-1),
    varianceMs2: values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
  };
}

function compare(rows, observations, cleanup) {
  const a = evaluateContract(rows, observations, cleanup);
  const b = ordinary(rows, observations, cleanup);
  assert.deepEqual(a, b);
  return a.summary.status;
}

function injected(rows, observations) {
  for (const kind of ["leak", "identity", "missing", "control", "transport", "cleanup"]) {
    const changed = globalThis.structuredClone(observations);
    const cross = changed.find((item) => item.caseId === "a-b" && item.layer === "http");
    if (kind === "leak") cross.evidence.access = "allow";
    if (kind === "identity")
      cross.evidence = { ...cross.evidence, identityVerified: false, access: null };
    if (kind === "missing") cross.evidence = { kind: "missing-fixture" };
    if (kind === "transport") cross.evidence = { kind: "error" };
    if (kind === "control")
      changed.find((item) => item.caseId === "b-b" && item.layer === "http").evidence.access =
        "deny";
    const status = compare(rows, changed, kind === "cleanup" ? "failed" : "succeeded");
    assert.equal(
      status,
      {
        leak: "FAIL",
        identity: "ERROR",
        missing: "INCONCLUSIVE",
        control: "FAIL",
        transport: "ERROR",
        cleanup: "ERROR",
      }[kind],
    );
  }
}

function summary(samples) {
  return {
    product: stats(samples.map((row) => row.productMs)),
    ordinary: stats(samples.map((row) => row.ordinaryMs)),
  };
}

async function live(size) {
  const { declaration, rows } = workload(size);
  const fixture = createFixture("secure", size);
  const started = performance.now();
  const samples = [];
  let setupMs, cleanupMs, cleanup, containerMetrics;
  let initial;
  const executionPairs = [];
  try {
    const config = await fixture.open(new globalThis.AbortController().signal);
    setupMs = performance.now() - started;
    async function measure(method) {
      const start = performance.now();
      const options = { concurrency: 2 };
      const observations = [
        ...(await collectPostgresObservations(rows, config.postgres, options)),
        ...(await collectHttpObservations(rows, config.http, options)),
      ];
      // Common transport, identical requests and control checks. Evaluation is
      // provisional until the shared fixture is independently cleaned up.
      const result =
        method === "product"
          ? evaluateContract(rows, observations, "succeeded")
          : ordinary(rows, observations, "succeeded");
      const elapsed = performance.now() - start;
      assert.equal(result.summary.status, "PASS");
      if (initial) assert.deepEqual(observations, initial);
      initial = observations;
      return { result, elapsed };
    }
    for (const first of ["product", "ordinary", "ordinary", "product", "product", "ordinary"]) {
      const second = first === "product" ? "ordinary" : "product";
      const a = await measure(first);
      const b = await measure(second);
      assert.deepEqual(a.result, b.result);
      samples.push({
        first,
        productMs: first === "product" ? a.elapsed : b.elapsed,
        ordinaryMs: first === "ordinary" ? a.elapsed : b.elapsed,
      });
    }
    injected(rows, initial);
    // Compare the previous per-case and new same-role transport protocol on
    // the very same target, with identical observations and worker limit.
    for (const first of [1, 16, 16, 1, 1, 16]) {
      const pair = { first };
      for (const batchSize of [first, first === 1 ? 16 : 1]) {
        let sessions = 0;
        const started = performance.now();
        const postgres = await collectPostgresObservations(
          rows,
          {
            ...config.postgres,
            batchSize,
            transport(request) {
              sessions += 1;
              return config.postgres.transport(request);
            },
          },
          { concurrency: 2 },
        );
        const http = await collectHttpObservations(rows, config.http, { concurrency: 2 });
        const elapsed = performance.now() - started;
        assert.deepEqual([...postgres, ...http], initial);
        assert.equal(sessions, batchSize === 1 ? rows.length : size);
        pair[batchSize === 1 ? "singleMs" : "batchMs"] = elapsed;
        pair[batchSize === 1 ? "singleSessions" : "batchSessions"] = sessions;
      }
      executionPairs.push(pair);
    }
    containerMetrics = await fixture.metrics();
  } finally {
    const start = performance.now();
    cleanup = await fixture.close();
    cleanupMs = performance.now() - start;
  }
  assert.equal(cleanup, true);
  assert.equal(compare(rows, initial, "succeeded"), "PASS");
  return {
    cases: rows.length,
    layerChecks: rows.length * 2,
    setupMs,
    cleanupMs,
    containerMetrics,
    firstPairs: samples.slice(0, 2),
    warmPairs: samples.slice(2),
    summary: summary(samples.slice(2)),
    declarationBytes: Buffer.byteLength(JSON.stringify(declaration)),
    ordinarySharedRowsBytes: Buffer.byteLength(JSON.stringify(rows)),
    explicitExpectationsPerMethod: rows.length,
    duplicatedExpectationsPerMethod: 0,
    equivalentFacts: true,
    equivalentDiagnostics: true,
    faultComparisons: 6,
    executionOptimization: {
      firstPairs: executionPairs.slice(0, 2),
      warmPairs: executionPairs.slice(2),
      single: stats(executionPairs.slice(2).map((pair) => pair.singleMs)),
      batch: stats(executionPairs.slice(2).map((pair) => pair.batchMs)),
      exactObservationParity: true,
    },
  };
}

function core(size) {
  const { rows } = workload(size);
  const observations = rows.flatMap((row) =>
    ["postgres", "http"].map((layer) => ({
      caseId: row.id,
      layer,
      evidence: {
        kind: "observed",
        access: row.expected,
        identityVerified: true,
        fixtureVerified: true,
        positiveControlPassed: true,
      },
    })),
  );
  injected(rows, observations);
  const samples = [];
  for (let index = 0; index < 32; index += 1) {
    const first = index % 2 ? "ordinary" : "product";
    const methods = first === "product" ? ["product", "ordinary"] : ["ordinary", "product"];
    const pair = { first };
    let previous;
    for (const method of methods) {
      const start = performance.now();
      const result =
        method === "product"
          ? evaluateContract(rows, observations, "succeeded")
          : ordinary(rows, observations, "succeeded");
      pair[method + "Ms"] = performance.now() - start;
      if (previous) assert.deepEqual(previous, result);
      previous = result;
    }
    samples.push(pair);
  }
  return {
    cases: rows.length,
    firstPairs: samples.slice(0, 2),
    warmPairs: samples.slice(2),
    summary: summary(samples.slice(2)),
    equivalentDiagnostics: true,
  };
}

const results = {
  schemaVersion: 1,
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  scope:
    "shared verified transport, independent evaluators; no competitor speed claim; RSS cumulative, p95 descriptive",
  core: [2, 8, 16].map(core),
  live: [],
};
for (const size of [2, 4, 8]) results.live.push(await live(size));
results.processPeakRssKiB = process.resourceUsage().maxRSS;
process.stdout.write("M3_BENCHMARK " + JSON.stringify(results) + "\n");
