import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { collectPostgresObservations, compileContract, runDeclaration } from "../dist/index.js";

const declaration = JSON.parse(
  await readFile(new globalThis.URL("../examples/contract.json", import.meta.url), "utf8"),
);
const cases = compileContract(declaration).cases;
const container = "a".repeat(64);
function config(transport) {
  return {
    authorization: "local-disposable-synthetic",
    container,
    run: "run-test",
    database: "postgres",
    actors: [
      { id: "actor-a", tenant: "a", role: "actor_a" },
      { id: "actor-b", tenant: "b", role: "actor_b" },
    ],
    fixture: { container, run: "run-test", database: "postgres", resources: declaration.resources },
    timeoutMs: 1000,
    transport,
  };
}

function reply(request) {
  const resource = /public\.documents WHERE id = '([^']+)'/.exec(request.script)[1];
  const tenant = resource.slice(-1);
  const rows = request.role === "actor_" + tenant ? [{ id: resource, tenant }] : [];
  return { output: JSON.stringify({ verified: true, rows }), cleanupVerified: true };
}

test("PostgreSQL fixed protocol is read-only, gated, and same-session", async () => {
  const observations = await collectPostgresObservations(
    cases,
    config(async (request) => {
      assert.ok(request.script.startsWith("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;"));
      assert.ok(request.script.includes("session_user"));
      assert.ok(request.script.includes("rolbypassrls"));
      assert.ok(request.script.includes("pg_has_role"));
      assert.ok(request.script.includes("row_security_active"));
      assert.ok(request.script.includes("public.fixture_marker"));
      assert.ok(request.script.indexOf("\\if :verified") < request.script.indexOf("WHERE id ="));
      assert.ok(request.script.endsWith("ROLLBACK;\n"));
      return reply(request);
    }),
  );
  assert.equal(observations.length, 4);
  for (const item of observations) {
    assert.equal(item.evidence.access, item.caseId.startsWith("own") ? "allow" : "deny");
    assert.equal(item.evidence.positiveControlPassed, true);
  }
});

test("PostgreSQL rejects unsafe mappings before transport", async () => {
  let calls = 0;
  const valid = config(async () => {
    calls += 1;
    return { output: "{}", cleanupVerified: true };
  });
  for (const patch of [
    { authorization: false },
    { container: "different" },
    { database: "postgres;delete" },
    { timeoutMs: 30001 },
    { actors: [{ ...valid.actors[0], role: "postgres" }, valid.actors[1]] },
    { actors: [valid.actors[0], { ...valid.actors[1], role: "actor_a" }] },
  ]) {
    await assert.rejects(collectPostgresObservations(cases, { ...valid, ...patch }), {
      message: "Invalid or unauthorized PostgreSQL adapter configuration.",
    });
  }
  assert.equal(calls, 0);
});

test("PostgreSQL malformed facts, identity failure and cleanup never imply denial", async () => {
  for (const response of [
    { output: "secret-marker", cleanupVerified: true },
    { output: '{"verified":true,"rows":[]}', cleanupVerified: false },
    { output: '{"verified":true,"rows":[{"id":"wrong","tenant":"a"}]}', cleanupVerified: true },
    { output: '{"verified":true,"rows":[{},{}]}', cleanupVerified: true },
    { output: "x".repeat(16385), cleanupVerified: true },
  ]) {
    const observed = await collectPostgresObservations(
      cases,
      config(async () => response),
    );
    assert.ok(observed.every((item) => item.evidence.kind === "error"));
    assert.ok(!JSON.stringify(observed).includes("secret-marker"));
  }
  const identity = await collectPostgresObservations(
    cases,
    config(async () => ({ output: '{"verified":false}', cleanupVerified: true })),
  );
  assert.ok(identity.every((item) => item.evidence.identityVerified === false));
  assert.ok(identity.every((item) => item.evidence.access === null));
});

test("bounded concurrency preserves exact observations and limits outstanding work", async () => {
  let active = 0;
  let high = 0;
  let calls = 0;
  const valid = config(async (request) => {
    active += 1;
    calls += 1;
    high = Math.max(high, active);
    try {
      await delay(5, undefined, { signal: request.signal });
      return reply(request);
    } finally {
      active -= 1;
    }
  });
  const sequential = await collectPostgresObservations(cases, valid);
  assert.equal(high, 1);
  high = 0;
  const parallel = await collectPostgresObservations(cases, valid, { concurrency: 2 });
  assert.equal(high, 2);
  assert.equal(active, 0);
  assert.equal(calls, 8);
  assert.deepEqual(sequential, parallel);
  await assert.rejects(collectPostgresObservations(cases, valid, { concurrency: 9 }));
  assert.equal(calls, 8);
});

test("cancellation stops new work and waits for active transport to settle", async () => {
  const controller = new globalThis.AbortController();
  let calls = 0;
  let active = 0;
  const observed = await collectPostgresObservations(
    cases,
    config(async (request) => {
      calls += 1;
      active += 1;
      controller.abort();
      try {
        await delay(100, undefined, { signal: request.signal });
        return reply(request);
      } finally {
        active -= 1;
      }
    }),
    { signal: controller.signal, concurrency: 2 },
  );
  assert.equal(calls, 1);
  assert.equal(active, 0);
  assert.equal(observed.length, 4);
  assert.ok(observed.every((item) => item.evidence.kind === "error"));
});

test("failed or cancelled fixture setup always settles cleanup; invalid input never opens", async () => {
  let opens = 0;
  let closes = 0;
  const provider = {
    async open() {
      opens += 1;
      throw new Error("secret-marker");
    },
    async close() {
      closes += 1;
      return false;
    },
  };
  await assert.rejects(runDeclaration({}, provider));
  assert.equal(opens, 0);
  assert.equal(closes, 0);
  const result = await runDeclaration(declaration, provider);
  assert.equal(result.summary.status, "ERROR");
  assert.equal(result.summary.cleanup, "not-verified");
  assert.equal(opens, 1);
  assert.equal(closes, 1);
  assert.ok(!JSON.stringify(result).includes("secret-marker"));
  const controller = new globalThis.AbortController();
  controller.abort();
  const cancelled = await runDeclaration(declaration, provider, { signal: controller.signal });
  assert.equal(cancelled.summary.status, "ERROR");
  assert.equal(opens, 1);
  assert.equal(closes, 2);
  const failure = await runDeclaration(declaration, {
    ...provider,
    async close() {
      throw new Error("secret-marker");
    },
  });
  assert.equal(failure.summary.cleanup, "failed");
});
