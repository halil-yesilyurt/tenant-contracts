import assert from "node:assert/strict";
import test from "node:test";
import {
  compileContract,
  defineContract,
  evaluateDeclaration,
  runDeclaration,
} from "../dist/index.js";

function matrix(size) {
  const tenants = Array.from({ length: size }, (_, index) => "t" + index);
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
  const declaration = { tenants, actors, resources, expectations };
  const cases = compileContract(declaration).cases;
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
  return { declaration, cases, observations };
}

test("generated full matrices remain fail-closed for corrupted evidence and cleanup", () => {
  let state = 123456789;
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  }
  for (const size of [2, 4, 8, 16]) {
    const { declaration, observations } = matrix(size);
    assert.equal(
      evaluateDeclaration(declaration, observations, "succeeded").summary.status,
      "PASS",
    );
    for (let iteration = 0; iteration < 24; iteration += 1) {
      const changed = globalThis.structuredClone(observations);
      const target = changed[next() % changed.length];
      switch (iteration % 6) {
        case 0:
          target.evidence.identityVerified = false;
          break;
        case 1:
          target.evidence.fixtureVerified = false;
          break;
        case 2:
          target.evidence.access = target.evidence.access === "allow" ? "deny" : "allow";
          break;
        case 3:
          target.evidence.identityVerified = "true";
          break;
        case 4:
          target.evidence = { kind: "error" };
          break;
        default:
          target.evidence = { kind: "missing-fixture" };
      }
      const result = evaluateDeclaration(declaration, changed, "succeeded");
      assert.notEqual(result.summary.status, "PASS");
      assert.equal(evaluateDeclaration(declaration, changed, "failed").summary.status, "ERROR");
    }
    assert.throws(() => evaluateDeclaration(declaration, observations.slice(1), "succeeded"));
    assert.throws(() =>
      evaluateDeclaration(declaration, [...observations.slice(1), observations[1]], "succeeded"),
    );
  }
});

test("arrays disguised as records and injected identifiers do not enter trusted matrix", () => {
  const { declaration, cases, observations } = matrix(2);
  assert.throws(() => defineContract([Object.assign([], cases[0]), ...cases.slice(1)]));
  assert.throws(() =>
    evaluateDeclaration(
      declaration,
      [Object.assign([], observations[0]), ...observations.slice(1)],
      "succeeded",
    ),
  );
  for (const id of ["<xml>", "x\n", "x\r", "a/b", "x y", "x;drop", "x".repeat(65)]) {
    const bad = globalThis.structuredClone(declaration);
    bad.expectations[0].id = id;
    assert.throws(() => compileContract(bad));
  }
});

test("both layer configurations preflight before any observation or network work", async () => {
  const { declaration } = matrix(2);
  let calls = 0;
  let closes = 0;
  const container = "a".repeat(64);
  const run = "test-run";
  const postgres = {
    authorization: "local-disposable-synthetic",
    container,
    run,
    database: "postgres",
    actors: declaration.actors.map((item, i) => ({ ...item, role: "actor_" + i })),
    fixture: { container, run, database: "postgres", resources: declaration.resources },
    timeoutMs: 1000,
    async transport() {
      calls += 1;
      throw new Error("Must not execute.");
    },
  };
  const result = await runDeclaration(declaration, {
    async open() {
      return {
        postgres,
        http: {
          authorization: "local-disposable-synthetic",
          run,
          origin: "https://example.invalid",
        },
      };
    },
    async close() {
      closes += 1;
      return true;
    },
  });
  assert.equal(calls, 0);
  assert.equal(closes, 1);
  assert.equal(result.summary.status, "ERROR");
});
