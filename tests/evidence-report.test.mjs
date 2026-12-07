import assert from "node:assert/strict";
import test from "node:test";
import { classifyEvidence, validateContract } from "../dist/contract.js";
import { reportEvidence } from "../dist/evidence-report.js";

const own = {
  id: "own-a",
  actor: "actor-a",
  actorTenant: "a",
  resource: "resource-a",
  resourceTenant: "a",
  action: "read",
  expected: "allow",
};
const contract = validateContract([
  own,
  {
    ...own,
    id: "own-b",
    actor: "actor-b",
    actorTenant: "b",
    resource: "resource-b",
    resourceTenant: "b",
  },
]);

function result(item, layer, access) {
  return classifyEvidence(item, layer, {
    kind: "observed",
    identityVerified: true,
    fixtureVerified: true,
    positiveControlPassed: true,
    access,
  });
}

const matrix = contract.flatMap((item) => [
  result(item, "postgres", item.id === "own-a" ? "deny" : "allow"),
  result(item, "http", "allow"),
]);

test("reports cross-layer access and status disagreement in stable case order", () => {
  const report = reportEvidence(contract, matrix);
  assert.deepEqual(reportEvidence([...contract].reverse(), [...matrix].reverse()), report);
  assert.equal(
    JSON.stringify(reportEvidence(contract, [...matrix].reverse())),
    JSON.stringify(report),
  );
  assert.deepEqual(
    report.map(({ caseId, statusDisagreement, accessDisagreement }) => [
      caseId,
      statusDisagreement,
      accessDisagreement,
    ]),
    [
      ["own-a", true, true],
      ["own-b", false, false],
    ],
  );
});

test("does not treat missing access evidence as a proven access disagreement", () => {
  const incomplete = [...matrix];
  incomplete[0] = classifyEvidence(contract[0], "postgres", { kind: "error" });
  const [first] = reportEvidence(contract, incomplete);
  assert.equal(first.statusDisagreement, true);
  assert.equal(first.accessDisagreement, false);
  assert.equal(first.postgres.reason, "adapter-error");
});

test("rejects missing, duplicate, unknown and mismatched layer evidence", () => {
  for (const invalid of [
    [],
    matrix.slice(1),
    [matrix[0], matrix[0], ...matrix.slice(2)],
    [{ ...matrix[0], caseId: "unknown" }, ...matrix.slice(1)],
    [{ ...matrix[0], layer: "unknown" }, ...matrix.slice(1)],
    [{ ...matrix[0], expected: "deny" }, ...matrix.slice(1)],
  ]) {
    assert.throws(() => reportEvidence(contract, invalid), TypeError);
  }
  assert.throws(() => reportEvidence([], []), TypeError);
});

test("reports only classified fields, not extra raw adapter output", () => {
  const report = reportEvidence(contract, [
    { ...matrix[0], rawResponse: "synthetic-private-marker" },
    ...matrix.slice(1),
  ]);
  assert.ok(!JSON.stringify(report).includes("synthetic-private-marker"));
});
