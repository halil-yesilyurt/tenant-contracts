import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import process from "node:process";
import {
  collectHttpObservations,
  collectPostgresObservations,
  compileContract,
  evaluateContract,
} from "../dist/index.js";
import { createFixture } from "../examples/local-fixture.mjs";
import { ordinary } from "./ordinary-baseline.mjs";

const orders = [
  [1, 2, 8, 4],
  [2, 4, 1, 8],
  [4, 8, 2, 1],
  [8, 1, 4, 2],
];

function workload(size) {
  const tenants = "abcdefgh".slice(0, size).split("");
  const actors = tenants.map((tenant) => ({ id: "actor-" + tenant, tenant, role: "member" }));
  const resources = tenants.map((tenant) => ({ id: "resource-" + tenant, tenant }));
  return compileContract({
    tenants,
    actors,
    resources,
    expectations: actors.flatMap((actor) =>
      resources.map((resource) => ({
        id: actor.tenant + "-" + resource.tenant,
        actor: actor.id,
        resource: resource.id,
        expected: actor.tenant === resource.tenant ? "allow" : "deny",
      })),
    ),
  }).cases;
}

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    n: values.length,
    median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
    min: sorted[0],
    max: sorted.at(-1),
    variance: values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
  };
}

async function measure(collect) {
  const rssBefore = process.memoryUsage().rss;
  const cpuBefore = process.cpuUsage();
  const start = performance.now();
  const observations = await collect();
  const ms = performance.now() - start;
  const cpu = process.cpuUsage(cpuBefore);
  return {
    observations,
    ms,
    nodeCpuUs: cpu.user + cpu.system,
    rssBefore,
    rssAfter: process.memoryUsage().rss,
  };
}

async function run(size) {
  const rows = workload(size);
  const fixture = createFixture("secure", size);
  const start = performance.now();
  const samples = [];
  let setupMs, cleanupMs, containerMetrics, reference;
  try {
    const config = await fixture.open(new globalThis.AbortController().signal);
    setupMs = performance.now() - start;
    // Two balanced blocks: the first is initial, the second is warm.
    for (const [round, order] of [...orders, ...orders].entries()) {
      for (const jobs of order) {
        const options = { concurrency: jobs };
        const postgres = () => collectPostgresObservations(rows, config.postgres, options);
        const http = () => collectHttpObservations(rows, config.http, options);
        const first = (round + jobs) % 2 === 0 ? "postgres" : "http";
        const a = await measure(first === "postgres" ? postgres : http);
        const b = await measure(first === "postgres" ? http : postgres);
        const { observations: dbFacts, ...dbMetrics } = first === "postgres" ? a : b;
        const { observations: httpFacts, ...httpMetrics } = first === "http" ? a : b;
        assert.equal(dbFacts.length, rows.length);
        assert.equal(httpFacts.length, rows.length);
        const observations = [...dbFacts, ...httpFacts];
        if (reference) assert.deepEqual(observations, reference);
        reference = observations;
        // Time only the actual candidate cross-layer evaluation separately.
        const evaluated = performance.now();
        const result = evaluateContract(rows, observations, "succeeded");
        const evaluationMs = performance.now() - evaluated;
        assert.equal(result.summary.status, "PASS");
        assert.deepEqual(result, ordinary(rows, observations, "succeeded"));
        samples.push({
          round,
          jobs,
          first,
          db: dbMetrics,
          http: httpMetrics,
          evaluationMs,
          combinedPhaseMs: dbMetrics.ms + httpMetrics.ms + evaluationMs,
        });
      }
    }
    containerMetrics = await fixture.metrics();
  } finally {
    const started = performance.now();
    assert.equal(await fixture.close(), true);
    cleanupMs = performance.now() - started;
  }
  assert.equal(evaluateContract(rows, reference, "succeeded").summary.status, "PASS");
  const warm = samples.filter((sample) => sample.round >= orders.length);
  const summary = [1, 2, 4, 8].map((jobs) => {
    const group = warm.filter((sample) => sample.jobs === jobs);
    return {
      jobs,
      dbMs: stats(group.map((sample) => sample.db.ms)),
      httpMs: stats(group.map((sample) => sample.http.ms)),
      evaluationMs: stats(group.map((sample) => sample.evaluationMs)),
      combinedPhaseMs: stats(group.map((sample) => sample.combinedPhaseMs)),
      nodeCpuUs: stats(group.map((sample) => sample.db.nodeCpuUs + sample.http.nodeCpuUs)),
    };
  });
  return {
    cases: rows.length,
    layerChecks: rows.length * 2,
    setupMs,
    cleanupMs,
    samples,
    summary,
    containerMetrics,
    exactObservationParity: true,
    equivalentDiagnostics: true,
  };
}

const result = {
  schemaVersion: 1,
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  scope:
    "Owned fixture; collector phase timing only for individual layers; combined phase sum excludes setup and cleanup; no standalone competitor comparison.",
  workloads: [],
};
for (const size of [2, 4, 8]) result.workloads.push(await run(size));
result.nodePeakRssKiB = process.resourceUsage().maxRSS;
process.stdout.write("M4_CONCURRENCY " + JSON.stringify(result) + "\n");
