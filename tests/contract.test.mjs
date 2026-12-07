import assert from "node:assert/strict";
import test from "node:test";
import { classifyEvidence, validateContract } from "../dist/contract.js";

const ownA = {
  id: "own-a",
  actor: "actor-a",
  actorTenant: "a",
  resource: "resource-a",
  resourceTenant: "a",
  action: "read",
  expected: "allow",
};
const ownB = {
  ...ownA,
  id: "own-b",
  actor: "actor-b",
  actorTenant: "b",
  resource: "resource-b",
  resourceTenant: "b",
};
const cross = {
  ...ownA,
  id: "cross-a-b",
  resource: "resource-b",
  resourceTenant: "b",
  expected: "deny",
};
const valid = [ownB, ownA, cross];
const observed = {
  kind: "observed",
  access: "deny",
  identityVerified: true,
  fixtureVerified: true,
  positiveControlPassed: true,
};

test("validates and sorts cases without mutating the source", () => {
  const result = validateContract(valid);
  assert.deepEqual(
    result.map((item) => item.id),
    ["cross-a-b", "own-a", "own-b"],
  );
  assert.equal(valid[0], ownB);
  assert.ok(Object.isFrozen(result));
  assert.ok(result.every(Object.isFrozen));
});

test("rejects empty, non-array and oversized contracts", () => {
  for (const value of [null, {}, [], Array(257).fill(ownA)]) {
    assert.throws(() => validateContract(value), TypeError);
  }
});

test("rejects malformed identifiers, actions and expectations", () => {
  for (const override of [
    { id: "" },
    { actor: "unsafe input" },
    { action: "write" },
    { expected: "maybe" },
  ]) {
    assert.throws(() => validateContract([{ ...ownA, ...override }]), TypeError);
  }
});

test("rejects duplicate identifiers", () => {
  assert.throws(() => validateContract([ownA, ownA]), /Duplicate/);
});

test("rejects contradictory actor or resource ownership", () => {
  assert.throws(
    () => validateContract([...valid, { ...cross, id: "bad", actorTenant: "b" }]),
    /Conflicting/,
  );
  assert.throws(
    () => validateContract([...valid, { ...cross, id: "bad", resourceTenant: "a" }]),
    /Conflicting/,
  );
});

test("requires an own-tenant positive control for every actor and resource", () => {
  assert.throws(() => validateContract([cross, ownA]), /positive control/);
  assert.throws(() => validateContract([cross, ownB]), /positive control/);
});

test("classifies verified denial and unexpected access", () => {
  assert.equal(classifyEvidence(cross, "http", observed).status, "PASS");
  assert.deepEqual(classifyEvidence(cross, "postgres", { ...observed, access: "allow" }), {
    caseId: "cross-a-b",
    layer: "postgres",
    expected: "deny",
    observed: "allow",
    status: "FAIL",
    reason: "expectation-violated",
  });
});

test("does not convert incomplete evidence into a successful denial", () => {
  assert.equal(
    classifyEvidence(cross, "http", { ...observed, identityVerified: false }).status,
    "ERROR",
  );
  assert.equal(
    classifyEvidence(cross, "http", { ...observed, fixtureVerified: false }).status,
    "INCONCLUSIVE",
  );
  assert.equal(
    classifyEvidence(cross, "http", { ...observed, positiveControlPassed: false }).status,
    "INCONCLUSIVE",
  );
  assert.equal(classifyEvidence(cross, "http", { kind: "error" }).status, "ERROR");
  assert.equal(classifyEvidence(cross, "http", { kind: "unsupported" }).status, "INCONCLUSIVE");
});

test("rejects unknown observation categories", () => {
  assert.equal(classifyEvidence(cross, "http", { ...observed, access: "unknown" }).status, "ERROR");
});

test("a verified denial of an own-tenant positive control is a failure", () => {
  assert.equal(
    classifyEvidence(ownA, "http", { ...observed, positiveControlPassed: false }).status,
    "FAIL",
  );
});

test("malformed evidence is a non-passing error", () => {
  for (const evidence of [null, [], {}, "deny"]) {
    assert.equal(classifyEvidence(cross, "postgres", evidence).status, "ERROR");
  }
});
