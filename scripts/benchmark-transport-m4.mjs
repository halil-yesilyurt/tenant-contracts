import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { collectPostgresObservations, compileContract } from "../dist/index.js";
import { createFixture } from "../examples/local-fixture.mjs";
import { localDockerPsql as reference } from "./reference-local-psql.mjs";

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
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const mid = Math.floor(sorted.length / 2);
  return {
    n: values.length,
    medianMs: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
    varianceMs2: values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
  };
}

async function run(size, mode = "secure") {
  const rows = workload(size);
  const fixture = createFixture(mode, size);
  const samples = [];
  let setupMs, cleanupMs, previous;
  const start = performance.now();
  try {
    const config = (await fixture.open(new globalThis.AbortController().signal)).postgres;
    setupMs = performance.now() - start;
    const methods = { reference, candidate: config.transport };
    const repeats = mode === "secure" ? 8 : 2;
    for (let index = 0; index < repeats; index += 1) {
      const first = index % 2 === 0 ? "reference" : "candidate";
      const pair = { first };
      for (const method of [first, first === "reference" ? "candidate" : "reference"]) {
        let sessions = 0;
        const began = performance.now();
        const observations = await collectPostgresObservations(
          rows,
          {
            ...config,
            transport(request) {
              sessions += 1;
              return methods[method](request);
            },
          },
          { concurrency: 2 },
        );
        pair[method + "Ms"] = performance.now() - began;
        pair[method + "Sessions"] = sessions;
        if (previous) assert.deepEqual(observations, previous);
        previous = observations;
      }
      assert.equal(pair.referenceSessions, pair.candidateSessions);
      samples.push(pair);
    }
    if (mode === "secure") {
      assert.equal(previous.length, rows.length);
      for (const [index, item] of previous.entries()) {
        assert.equal(item.evidence.kind, "observed");
        assert.equal(item.evidence.identityVerified, true);
        assert.equal(item.evidence.fixtureVerified, true);
        assert.equal(item.evidence.access, rows[index].expected);
        assert.equal(item.evidence.positiveControlPassed, true);
      }
    } else if (mode === "database-regression") {
      assert.equal(previous.find((item) => item.caseId === "a-b").evidence.access, "allow");
    } else if (mode === "missing-resource") {
      assert.equal(previous.find((item) => item.caseId === "a-b").evidence.kind, "missing-fixture");
    } else {
      const target = previous.find((item) => item.caseId === "b-a").evidence;
      assert.equal(target.identityVerified, false);
      assert.equal(target.access, null);
    }
  } finally {
    const began = performance.now();
    assert.equal(await fixture.close(), true);
    cleanupMs = performance.now() - began;
  }
  return {
    cases: rows.length,
    mode,
    setupMs,
    cleanupMs,
    firstPairs: samples.slice(0, 2),
    warmPairs: samples.slice(2),
    summary:
      mode === "secure"
        ? {
            reference: stats(samples.slice(2).map((pair) => pair.referenceMs)),
            candidate: stats(samples.slice(2).map((pair) => pair.candidateMs)),
          }
        : null,
    exactObservationParity: true,
  };
}

const results = {
  schemaVersion: 1,
  node: process.version,
  scope: "Same owned DB, batch size 16, concurrency 2, identical SQL and per-session checks",
  workloads: [],
  faultModes: [],
};
for (const size of [2, 4, 8]) results.workloads.push(await run(size));
for (const mode of ["database-regression", "missing-resource", "privileged-role", "wrong-run"]) {
  results.faultModes.push(await run(2, mode));
}
process.stdout.write("M4_TRANSPORT " + JSON.stringify(results) + "\n");
