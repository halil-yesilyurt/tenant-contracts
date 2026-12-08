import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import {
  compileContract,
  collectPostgresObservations,
  defineContract,
  evaluateContract,
} from "../dist/index.js";

function setup(size = 2) {
  const tenants = Array.from({ length: size }, (_, i) => "t" + i);
  const actors = tenants.map((tenant) => ({ id: "a-" + tenant, tenant, role: "member" }));
  const resources = tenants.map((tenant) => ({ id: "r-" + tenant, tenant }));
  const expectations = actors.flatMap((actor) =>
    resources.map((resource) => ({
      id: actor.id + "-" + resource.id,
      actor: actor.id,
      resource: resource.id,
      expected: actor.tenant === resource.tenant ? "allow" : "deny",
    })),
  );
  const cases = compileContract({ tenants, actors, resources, expectations }).cases;
  const container = "a".repeat(64);
  const run = "test-run";
  return {
    cases,
    config: {
      authorization: "local-disposable-synthetic",
      container,
      run,
      database: "postgres",
      actors: actors.map(({ id, tenant }) => ({ id, tenant, role: "actor_" + tenant })),
      fixture: { container, run, database: "postgres", resources },
      timeoutMs: 1000,
      batchSize: 16,
      transport: async () => {
        throw new Error("no transport");
      },
    },
  };
}
function rows(request) {
  return [...request.script.matchAll(/'caseId', '([^']+)'[^;]+WHERE id = '([^']+)'/g)].map(
    (match) => {
      const [, caseId, id] = match;
      const tenant = id.slice(2);
      return {
        verified: true,
        caseId,
        rows: request.role === "actor_" + tenant ? [{ id, tenant }] : [],
      };
    },
  );
}
function reply(request) {
  return {
    output: rows(request)
      .map((row) => JSON.stringify(row))
      .join("\n"),
    cleanupVerified: true,
  };
}
test("batched transport preserves all cases, actor isolation, order and independent control facts", async () => {
  const { cases, config } = setup(8);
  let calls = 0;
  let active = 0;
  let peak = 0;
  config.transport = async (request) => {
    calls++;
    active++;
    peak = Math.max(peak, active);
    try {
      assert.equal(rows(request).length, 8);
      assert.ok(
        rows(request).every((row) => row.caseId.startsWith("a-" + request.role.slice(6) + "-")),
      );
      assert.equal(request.script.match(/BEGIN ISOLATION/g).length, 1);
      assert.equal(request.script.match(/ROLLBACK;/g).length, 1);
      assert.ok(
        request.script.includes("session_user") && request.script.includes("row_security_active"),
      );
      await delay(3, undefined, { signal: request.signal });
      return reply(request);
    } finally {
      active--;
    }
  };
  const observed = await collectPostgresObservations(cases, config, { concurrency: 2 });
  assert.equal(calls, 8);
  assert.equal(active, 0);
  assert.equal(peak, 2);
  assert.deepEqual(
    observed.map((row) => row.caseId),
    cases.map((row) => row.id),
  );
  for (const [index, row] of observed.entries()) {
    assert.equal(row.evidence.access, cases[index].expected);
    assert.equal(row.evidence.positiveControlPassed, true);
  }
});
test("invalid, missing, duplicate, reordered or partial batch output fails closed", async () => {
  const { cases, config } = setup();
  for (const mode of [
    "missing",
    "duplicate",
    "reordered",
    "wrong-row",
    "malformed",
    "oversized",
    "cleanup",
    "identity",
  ]) {
    const result = await collectPostgresObservations(cases, {
      ...config,
      transport: async (request) => {
        const expected = rows(request);
        if (mode === "identity") return { output: '{"verified":false}', cleanupVerified: true };
        if (mode === "missing") expected.pop();
        if (mode === "duplicate") expected[1] = expected[0];
        if (mode === "reordered") expected.reverse();
        if (mode === "wrong-row") expected[0].rows = [{ id: "wrong", tenant: "t0" }];
        return {
          output:
            mode === "malformed"
              ? "secret-marker"
              : mode === "oversized"
                ? "x".repeat(16385)
                : expected.map((row) => JSON.stringify(row)).join("\n"),
          cleanupVerified: mode !== "cleanup",
        };
      },
    });
    assert.ok(
      result.every((row) =>
        mode === "identity"
          ? row.evidence.identityVerified === false
          : row.evidence.kind === "error",
      ),
      mode,
    );
    assert.ok(!JSON.stringify(result).includes("secret-marker"));
  }
});
test("batch bound and missing fixture avoid excess or unsafe reads", async () => {
  const { cases, config } = setup(4);
  let calls = 0;
  const actual = {
    ...config,
    batchSize: 2,
    transport: async (request) => {
      calls++;
      assert.ok(rows(request).length <= 2);
      return reply(request);
    },
  };
  await collectPostgresObservations(cases, actual);
  assert.equal(calls, 8);
  for (const batchSize of [0, -1, 17, 1.5, null, "2"]) {
    await assert.rejects(collectPostgresObservations(cases, { ...actual, batchSize }));
  }
  assert.equal(calls, 8);
  actual.fixture = { ...actual.fixture, resources: actual.fixture.resources.slice(1) };
  const result = await collectPostgresObservations(cases, actual);
  assert.equal(result.filter((row) => row.evidence.kind === "missing-fixture").length, 4);
});
test("batch cancellation settles workers and produces no successful evidence", async () => {
  const { cases, config } = setup();
  const controller = new globalThis.AbortController();
  let active = 0;
  let calls = 0;
  const result = await collectPostgresObservations(
    cases,
    {
      ...config,
      transport: async (request) => {
        active++;
        calls++;
        try {
          controller.abort();
          await delay(100, undefined, { signal: request.signal });
          return reply(request);
        } finally {
          active--;
        }
      },
    },
    { concurrency: 2, signal: controller.signal },
  );
  assert.equal(active, 0);
  assert.equal(calls, 1);
  assert.ok(result.every((row) => row.evidence.kind === "error"));
});
test("only internally validated frozen arrays reuse contract validation; raw evidence is always checked", () => {
  const { cases } = setup();
  assert.equal(defineContract(cases), cases);
  const forged = Object.freeze([{ ...cases[0], expected: "injected" }, ...cases.slice(1)]);
  assert.throws(() => defineContract(forged));
  const observations = cases.flatMap((item) =>
    ["postgres", "http"].map((layer) => ({
      caseId: item.id,
      layer,
      evidence: {
        kind: "observed",
        access: item.expected,
        identityVerified: true,
        fixtureVerified: true,
        positiveControlPassed: true,
      },
    })),
  );
  assert.equal(evaluateContract(cases, observations, "succeeded").summary.status, "PASS");
  observations[0].evidence.identityVerified = false;
  assert.equal(evaluateContract(cases, observations, "succeeded").summary.status, "ERROR");
  assert.throws(() =>
    evaluateContract(cases, [...observations.slice(1), observations[1]], "succeeded"),
  );
});
