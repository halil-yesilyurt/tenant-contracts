import assert from "node:assert/strict";
import { compileContract, evaluateDeclaration, createReport, exitCode } from "../../dist/index.js";

export const declaration = {
  tenants: ["a", "b"],
  actors: [
    { id: "a", tenant: "a", role: "member" },
    { id: "b", tenant: "b", role: "member" },
  ],
  resources: [
    { id: "ra", tenant: "a" },
    { id: "rb", tenant: "b" },
  ],
  expectations: [
    { id: "a-own", actor: "a", resource: "ra", expected: "allow" },
    { id: "a-cross", actor: "a", resource: "rb", expected: "deny" },
    { id: "b-own", actor: "b", resource: "rb", expected: "allow" },
    { id: "b-cross", actor: "b", resource: "ra", expected: "deny" },
  ],
};

export const cases = compileContract(declaration).cases;

// Explicit bridge for the existing trusted raw-fact producers. No TAP or runner
// pass/fail conversion. The candidate core independently checks these controls.
function observations(layer, facts) {
  assert.equal(facts.size, cases.length);
  const positives = cases.filter((item) => {
    const fact = facts.get(item.id);
    return (
      item.expected === "allow" &&
      item.actorTenant === item.resourceTenant &&
      fact?.kind === "observed" &&
      fact.identityVerified === true &&
      fact.fixtureVerified === true &&
      fact.access === "allow"
    );
  });
  return cases.map((item) => {
    const fact = facts.get(item.id);
    assert.ok(fact);
    return {
      caseId: item.id,
      layer,
      evidence:
        fact.kind === "observed"
          ? {
              ...fact,
              positiveControlPassed:
                positives.some((control) => control.actor === item.actor) &&
                positives.some((control) => control.resource === item.resource),
            }
          : fact,
    };
  });
}

export function checkProduct(sql, http, expected, cleanup = "succeeded") {
  const evidence = [...observations("postgres", sql), ...observations("http", http)];
  const evaluated = evaluateDeclaration(declaration, evidence, cleanup);
  const report = createReport(evaluated);
  assert.equal(report.summary.status, expected);
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.coverage.complete, true);
  assert.equal(report.cases.length, 4);
  assert.equal(exitCode(evaluated), { PASS: 0, FAIL: 1, INCONCLUSIVE: 2, ERROR: 3 }[expected]);
  assert.throws(() => evaluateDeclaration(declaration, evidence.slice(1), cleanup));
  assert.throws(() =>
    evaluateDeclaration(declaration, [...evidence.slice(1), evidence[1]], cleanup),
  );
  assert.equal(evaluateDeclaration(declaration, evidence, "not-verified").summary.status, "ERROR");
  return report;
}
