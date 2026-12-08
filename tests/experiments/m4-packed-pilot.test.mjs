import assert from "node:assert/strict";
import test from "node:test";
import { compileContract, evaluateDeclaration, createReport, exitCode } from "tenant-contracts";

const declaration = {
  tenants: ["a", "b"],
  actors: [
    { id: "a-member", tenant: "a", role: "member" },
    { id: "a-admin", tenant: "a", role: "admin" },
    { id: "b-member", tenant: "b", role: "member" },
  ],
  resources: [
    { id: "ra", tenant: "a" },
    { id: "rb", tenant: "b" },
  ],
  expectations: [
    { id: "a-own", actor: "a-member", resource: "ra", expected: "allow" },
    { id: "a-cross", actor: "a-member", resource: "rb", expected: "deny" },
    { id: "admin-own", actor: "a-admin", resource: "ra", expected: "allow" },
    { id: "admin-cross", actor: "a-admin", resource: "rb", expected: "deny" },
    { id: "b-own", actor: "b-member", resource: "rb", expected: "allow" },
    { id: "b-cross", actor: "b-member", resource: "ra", expected: "deny" },
  ],
};

// Fixed synthetic producer facts, deliberately separate from declared expectations.
// This is an offline integration example, not live target verification.
const facts = new Map([
  ["a-own", "allow"],
  ["a-cross", "deny"],
  ["admin-own", "allow"],
  ["admin-cross", "deny"],
  ["b-own", "allow"],
  ["b-cross", "deny"],
]);
function evidence() {
  return [...facts].flatMap(([caseId, access]) =>
    ["postgres", "http"].map((layer) => ({
      caseId,
      layer,
      evidence: {
        kind: "observed",
        access,
        identityVerified: true,
        fixtureVerified: true,
        positiveControlPassed: true,
      },
    })),
  );
}

test("P03: installed API supports explicit second actor and role without implied privileges", () => {
  assert.equal(compileContract(declaration).cases.length, 6);
  const result = evaluateDeclaration(declaration, evidence(), "succeeded");
  const report = createReport(result);
  assert.equal(report.coverage.complete, true);
  assert.equal(report.summary.counts.PASS, 12);
  assert.equal(exitCode(result), 0);
  const admin = report.cases.find((row) => row.caseId === "admin-cross");
  assert.equal(admin.postgres.observed, "deny");
  assert.equal(admin.http.observed, "deny");
});

test("P10: node:test consumes explicit producer evidence and preserves faults and cleanup", () => {
  const raw = evidence();
  const target = raw.find((row) => row.caseId === "admin-cross" && row.layer === "http");
  target.evidence.access = "allow";
  const result = evaluateDeclaration(declaration, raw, "succeeded");
  const report = createReport(result);
  assert.equal(report.summary.counts.FAIL, 1);
  assert.equal(report.cases.find((row) => row.caseId === "admin-cross").accessDisagreement, true);
  assert.equal(exitCode(result), 1);
  assert.equal(exitCode(evaluateDeclaration(declaration, raw, "not-verified")), 3);
  assert.throws(() => evaluateDeclaration(declaration, raw.slice(1), "succeeded"));
});
