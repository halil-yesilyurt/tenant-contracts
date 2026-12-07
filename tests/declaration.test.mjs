import assert from "node:assert/strict";
import test from "node:test";
import { compileContract, evaluateDeclaration } from "../dist/index.js";

const declaration = {
  tenants: ["b", "a"],
  actors: [
    { id: "bob", tenant: "b", role: "member" },
    { id: "alice", tenant: "a", role: "owner" },
    { id: "amy", tenant: "a", role: "member" },
  ],
  resources: [
    { id: "private-b", tenant: "b" },
    { id: "shared-a", tenant: "a" },
    { id: "private-a", tenant: "a" },
  ],
  expectations: [
    { id: "bob-own", actor: "bob", resource: "private-b", expected: "allow" },
    { id: "alice-own", actor: "alice", resource: "private-a", expected: "allow" },
    { id: "amy-own", actor: "amy", resource: "shared-a", expected: "allow" },
    { id: "amy-denied", actor: "amy", resource: "private-a", expected: "deny" },
    { id: "alice-cross", actor: "alice", resource: "private-b", expected: "deny" },
    { id: "bob-exception", actor: "bob", resource: "shared-a", expected: "allow" },
  ],
};

test("compiles explicit role, owner-only, cross-tenant and exception expectations", () => {
  const compiled = compileContract(declaration);
  assert.equal(compiled.cases.length, 6);
  assert.deepEqual(
    compiled.cases.find((item) => item.id === "bob-exception"),
    {
      id: "bob-exception",
      actor: "bob",
      actorTenant: "b",
      resource: "shared-a",
      resourceTenant: "a",
      action: "read",
      expected: "allow",
    },
  );
  assert.equal(compiled.cases.find((item) => item.id === "amy-denied").expected, "deny");
  assert.deepEqual(compiled.coverage, {
    possiblePairs: 9,
    declaredPairs: 6,
    complete: false,
    gaps: [
      { actor: "alice", resource: "shared-a" },
      { actor: "amy", resource: "private-b" },
      { actor: "bob", resource: "private-a" },
    ],
  });
});

test("declarations are deterministic, immutable snapshots", () => {
  const first = compileContract(declaration);
  const reordered = Object.fromEntries(
    Object.entries(declaration).map(([key, items]) => [key, [...items].reverse()]),
  );
  assert.deepEqual(compileContract(reordered), first);
  assert.ok(Object.isFrozen(first));
  assert.ok(Object.isFrozen(first.tenants));
  assert.ok(Object.isFrozen(first.actors));
  assert.ok(first.actors.every(Object.isFrozen));
  assert.ok(first.resources.every(Object.isFrozen));
  assert.ok(first.cases.every(Object.isFrozen));
  assert.ok(Object.isFrozen(first.coverage));
  assert.ok(Object.isFrozen(first.coverage.gaps));
  assert.ok(first.coverage.gaps.every(Object.isFrozen));
});

test("evaluation carries gaps even when all declared cases pass", () => {
  const { cases } = compileContract(declaration);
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
  const report = evaluateDeclaration(declaration, observations, "succeeded");
  assert.equal(report.summary.status, "PASS");
  assert.equal(report.summary.counts.PASS, 12);
  assert.equal(report.coverage.complete, false);
  assert.equal(report.coverage.gaps.length, 3);
  assert.equal(evaluateDeclaration(declaration, observations, "failed").summary.status, "ERROR");
});

test("complete explicit matrix has no gaps", () => {
  const expectations = [
    ...declaration.expectations,
    { id: "alice-shared", actor: "alice", resource: "shared-a", expected: "allow" },
    { id: "amy-cross", actor: "amy", resource: "private-b", expected: "deny" },
    { id: "bob-cross", actor: "bob", resource: "private-a", expected: "deny" },
  ];
  const { coverage } = compileContract({ ...declaration, expectations });
  assert.deepEqual(coverage, { possiblePairs: 9, declaredPairs: 9, complete: true, gaps: [] });
});

test("rejects invalid references, duplicates and missing controls", () => {
  for (const patch of [
    { tenants: ["a", "a"] },
    { tenants: ["a"] },
    { actors: [...declaration.actors, declaration.actors[0]] },
    { resources: [...declaration.resources, declaration.resources[0]] },
    { actors: [...declaration.actors, { id: "unused", tenant: "a", role: "member" }] },
    { resources: [...declaration.resources, { id: "unused", tenant: "a" }] },
    { expectations: declaration.expectations.filter((item) => item.id !== "alice-own") },
    { expectations: [...declaration.expectations, { ...declaration.expectations[0], id: "dup" }] },
    { expectations: [...declaration.expectations, { ...declaration.expectations[0] }] },
    { expectations: [{ id: "unknown", actor: "ghost", resource: "private-a", expected: "deny" }] },
    { expectations: [{ id: "bad", actor: "alice", resource: "ghost", expected: "allow" }] },
  ]) {
    assert.throws(() => compileContract({ ...declaration, ...patch }), {
      code: "INVALID_DECLARATION",
    });
  }
});

test("rejects unknown keys, accessors, sparse arrays and oversized matrices", () => {
  const actor = { ...declaration.actors[0] };
  Object.defineProperty(actor, "role", {
    get() {
      assert.fail("getter must not execute");
    },
  });
  const actors = Array.from({ length: 65 }, (_, i) => ({
    id: `a-${i}`,
    tenant: "a",
    role: "member",
  }));
  const resources = Array.from({ length: 65 }, (_, i) => ({ id: `r-${i}`, tenant: "a" }));
  for (const input of [
    null,
    { ...declaration, unexpected: true },
    { ...declaration, actors: [actor, ...declaration.actors.slice(1)] },
    { ...declaration, actors: Array(3) },
    { ...declaration, tenants: Array(257).fill("a") },
    { ...declaration, actors, resources },
    { ...declaration, expectations: Array(257).fill(declaration.expectations[0]) },
  ]) {
    assert.throws(() => compileContract(input), { code: "INVALID_DECLARATION" });
  }
});
