import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { createFixture } from "../examples/local-fixture.mjs";
import {
  compileContract,
  collectPostgresObservations,
  collectHttpObservations,
} from "../dist/index.js";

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

async function sample(size, policy, mode = "secure") {
  const cases = workload(size);
  const fixture = createFixture(mode, size, policy);
  const start = performance.now();
  const signal = new globalThis.AbortController().signal;
  let setupMs, observationMs, observations, cleanupMs;
  try {
    const config = await fixture.open(signal);
    setupMs = performance.now() - start;
    const began = performance.now();
    observations = [
      ...(await collectPostgresObservations(cases, config.postgres, { concurrency: 2 })),
      ...(await collectHttpObservations(cases, config.http, { concurrency: 2 })),
    ];
    observationMs = performance.now() - began;
    assert.equal(observations.length, cases.length * 2);
    if (mode === "secure") {
      for (const fact of observations) {
        assert.equal(fact.evidence.kind, "observed");
        assert.equal(fact.evidence.access, cases.find((item) => item.id === fact.caseId).expected);
        assert.equal(fact.evidence.identityVerified, true);
        assert.equal(fact.evidence.fixtureVerified, true);
        assert.equal(fact.evidence.positiveControlPassed, true);
      }
    }
  } finally {
    const began = performance.now();
    assert.equal(await fixture.close(), true);
    cleanupMs = performance.now() - began;
  }
  return { setupMs, observationMs, cleanupMs, totalMs: performance.now() - start, observations };
}

function stats(values) {
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return {
    n: ordered.length,
    medianMs: ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2,
    p95Ms: ordered[Math.ceil(ordered.length * 0.95) - 1],
  };
}

const workloads = [];
// Prime only the pinned image through the ordinary owned lifecycle. Never prune
// shared Docker state. The comparison is intentionally warm-image, not cold pull.
await sample(2, "always");
for (const size of [2, 4]) {
  const pairs = [];
  for (let i = 0; i < 6; i += 1) {
    const order = i % 2 ? ["missing", "always"] : ["always", "missing"];
    const first = await sample(size, order[0]);
    const second = await sample(size, order[1]);
    assert.deepEqual(first.observations, second.observations);
    const timings = ({ setupMs, observationMs, cleanupMs, totalMs }) => ({
      setupMs,
      observationMs,
      cleanupMs,
      totalMs,
    });
    pairs.push({
      order,
      [order[0]]: timings(first),
      [order[1]]: timings(second),
    });
  }
  workloads.push({
    size,
    cases: size * size,
    pairs,
    summary: Object.fromEntries(
      ["always", "missing"].map((policy) => [
        policy,
        {
          setup: stats(pairs.map((pair) => pair[policy].setupMs)),
          total: stats(pairs.map((pair) => pair[policy].totalMs)),
        },
      ]),
    ),
  });
}
const faultModes = [];
for (const mode of ["database-regression", "http-regression", "missing-resource", "wrong-run"]) {
  const reference = await sample(2, "always", mode);
  const candidate = await sample(2, "missing", mode);
  assert.deepEqual(reference.observations, candidate.observations);
  faultModes.push({ mode, parity: true, cleanup: "succeeded" });
}
assert.throws(() => createFixture("secure", 2, "never"));
process.stdout.write(
  "M4_FIXTURE_STARTUP " +
    JSON.stringify({
      node: process.version,
      scope: "warm pinned image, fresh owned container each run; same full pre-setup verification",
      workloads,
      faultModes,
    }) +
    "\n",
);
