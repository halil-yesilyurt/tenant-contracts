import { performance } from "node:perf_hooks";
import process from "node:process";
import { readFile } from "node:fs/promises";
import {
  compileContract,
  collectHttpObservations,
  collectPostgresObservations,
  evaluateContract,
} from "../dist/index.js";
import { createFixture } from "../examples/local-fixture.mjs";

const declaration = JSON.parse(
  await readFile(new globalThis.URL("../examples/contract.json", import.meta.url), "utf8"),
);
const cases = compileContract(declaration).cases;
const start = performance.now();
const fixture = createFixture();
const samples = [];
let setupMs;
let cleanupMs;
let cleanup = false;
let observations;
let containerMetrics;
try {
  const config = await fixture.open(new globalThis.AbortController().signal);
  setupMs = performance.now() - start;
  for (const concurrency of [1, 2, 1, 2, 2, 1, 1, 2]) {
    const options = { concurrency };
    const started = performance.now();
    const pg = await collectPostgresObservations(cases, config.postgres, options);
    const pgMs = performance.now() - started;
    const http = await collectHttpObservations(cases, config.http, options);
    const httpMs = performance.now() - started - pgMs;
    const current = [...pg, ...http];
    if (observations && JSON.stringify(current) !== JSON.stringify(observations)) {
      throw new Error("Profile observations diverged.");
    }
    observations = current;
    samples.push({ concurrency, postgresMs: pgMs, httpMs, totalMs: pgMs + httpMs });
  }
  containerMetrics = await fixture.metrics();
} finally {
  const started = performance.now();
  cleanup = await fixture.close();
  cleanupMs = performance.now() - started;
}
if (
  !observations ||
  evaluateContract(cases, observations, cleanup ? "succeeded" : "failed").summary.status !== "PASS"
) {
  throw new Error("Profile fixture did not pass.");
}
const summary = [1, 2].map((concurrency) => {
  const selected = samples.filter((item) => item.concurrency === concurrency);
  const warm = selected
    .slice(1)
    .map((item) => item.totalMs)
    .sort((a, b) => a - b);
  return {
    concurrency,
    firstMs: selected[0].totalMs,
    warmMedianMs: warm[1],
    warmMinMs: warm[0],
    warmMaxMs: warm[2],
  };
});
process.stdout.write(
  JSON.stringify(
    {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      cases: cases.length,
      setupMs,
      cleanupMs,
      samples,
      summary,
      processPeakRssKiB: process.resourceUsage().maxRSS,
      containerMetrics,
      totalMs: performance.now() - start,
      scope:
        "synthetic fixture; cgroup metrics include setup and all samples; process RSS excludes Docker",
    },
    null,
    2,
  ) + "\n",
);
