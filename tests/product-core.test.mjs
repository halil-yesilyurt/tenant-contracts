import assert from "node:assert/strict";
import test from "node:test";
import { ContractError, defineContract, evaluateContract } from "../dist/index.js";

const a = {
  id: "a",
  actor: "actor-a",
  actorTenant: "a",
  resource: "resource-a",
  resourceTenant: "a",
  action: "read",
  expected: "allow",
};
const b = {
  ...a,
  id: "b",
  actor: "actor-b",
  actorTenant: "b",
  resource: "resource-b",
  resourceTenant: "b",
};
const cross = { ...a, id: "cross", resource: b.resource, resourceTenant: "b", expected: "deny" };
const contract = defineContract([cross, b, a]);
const matrix = contract.flatMap((item) =>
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

function change(caseId, layer, patch) {
  return matrix.map((item) =>
    item.caseId === caseId && item.layer === layer
      ? { ...item, evidence: { ...item.evidence, ...patch } }
      : item,
  );
}

test("candidate API yields deterministic deeply frozen sanitized output", () => {
  const result = evaluateContract(contract, matrix, "succeeded");
  assert.equal(result.summary.status, "PASS");
  assert.equal(result.summary.counts.PASS, 6);
  assert.deepEqual(
    evaluateContract([...contract].reverse(), [...matrix].reverse(), "succeeded"),
    result,
  );
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.cases));
  assert.ok(Object.isFrozen(result.cases[0]));
  assert.ok(Object.isFrozen(result.cases[0].postgres));
  assert.ok(Object.isFrozen(result.summary));
  assert.ok(Object.isFrozen(result.summary.counts));
  const extra = change("cross", "http", { raw: "secret-marker", status: "FAIL" });
  assert.deepEqual(evaluateContract(contract, extra, "succeeded"), result);
});

test("failed actual controls invalidate dependent observations on their own layer", () => {
  for (const control of ["a", "b"]) {
    const report = evaluateContract(
      contract,
      change(control, "postgres", { access: "deny" }),
      "succeeded",
    );
    const target = report.cases.find((item) => item.caseId === "cross");
    assert.equal(report.summary.status, "FAIL");
    assert.equal(target.postgres.status, "INCONCLUSIVE");
    assert.equal(target.postgres.reason, "positive-control-failed");
    assert.equal(target.http.status, "PASS");
  }
});

test("unverified identity, fixture and producer controls cannot pass", () => {
  for (const patch of [
    { identityVerified: false },
    { fixtureVerified: false },
    { positiveControlPassed: false },
    { kind: "error" },
    { kind: "unsupported" },
    { kind: "missing-fixture" },
  ]) {
    assert.notEqual(
      evaluateContract(contract, change("cross", "http", patch), "succeeded").summary.status,
      "PASS",
    );
  }
});

test("malformed observation flags and forged statuses cannot become a pass", () => {
  for (const patch of [
    { positiveControlPassed: undefined },
    { identityVerified: "true" },
    { fixtureVerified: 1 },
    { access: "unknown" },
  ]) {
    const result = evaluateContract(contract, change("a", "http", patch), "succeeded");
    assert.equal(result.summary.status, "ERROR");
    assert.equal(result.cases[0].http.reason, "invalid-evidence");
  }
  const forged = change("cross", "http", { access: "allow", status: "PASS" });
  assert.equal(evaluateContract(contract, forged, "succeeded").summary.status, "FAIL");
});

test("matrix structure, cleanup and contract errors have safe stable codes", () => {
  for (const invalid of [
    matrix.slice(1),
    [...matrix.slice(1), matrix[1]],
    [{ ...matrix[0], caseId: "secret-marker" }, ...matrix.slice(1)],
    [{ ...matrix[0], layer: "unknown" }, ...matrix.slice(1)],
    null,
  ]) {
    assert.throws(
      () => evaluateContract(contract, invalid, "succeeded"),
      (error) =>
        error instanceof ContractError &&
        error.code === "INVALID_MATRIX" &&
        !error.message.includes("secret-marker"),
    );
  }
  assert.throws(() => evaluateContract(contract, matrix, "unknown"), {
    code: "INVALID_CLEANUP",
  });
  for (const cleanup of ["failed", "not-verified"]) {
    assert.equal(evaluateContract(contract, matrix, cleanup).summary.status, "ERROR");
  }
  for (const invalid of [[], [a, { ...a, id: "duplicate" }], [cross], [null]]) {
    assert.throws(() => defineContract(invalid), { code: "INVALID_CONTRACT" });
  }
});

test("inherited and accessor properties cannot provide verified facts", () => {
  const inherited = matrix.map((item) => ({ ...item, evidence: Object.create(item.evidence) }));
  assert.equal(evaluateContract(contract, inherited, "succeeded").summary.status, "ERROR");
  const evidence = { ...matrix[0].evidence };
  Object.defineProperty(evidence, "identityVerified", {
    get() {
      assert.fail("getter must not execute");
    },
  });
  assert.equal(
    evaluateContract(contract, [{ ...matrix[0], evidence }, ...matrix.slice(1)], "succeeded")
      .summary.status,
    "ERROR",
  );
});

test("unverified identity with no known access retains the identity diagnostic", () => {
  const failure = change("cross", "http", { identityVerified: false, access: null });
  const result = evaluateContract(contract, failure, "succeeded");
  const target = result.cases.find((item) => item.caseId === "cross");
  assert.equal(result.summary.status, "ERROR");
  assert.equal(target.http.reason, "identity-unverified");
  assert.equal(target.http.observed, null);
  const malformed = change("cross", "http", { identityVerified: true, access: null });
  assert.equal(
    evaluateContract(contract, malformed, "succeeded").cases.find((item) => item.caseId === "cross")
      .http.reason,
    "invalid-evidence",
  );
});
