import assert from "node:assert/strict";
import { collectRealStudy } from "./real-fixture.mjs";
import { executeStudy, expectations, scenario } from "./study.mjs";

// Facilitator-only; never copied into a participant export.
export function diagnosticReference(form, layer) {
  if (!["postgres", "http"].includes(layer)) throw new TypeError("Invalid diagnostic layer.");
  const model = scenario(form, 2);
  return {
    regression: {
      caseId: model.actors[2] + "--" + model.resources[0],
      layer,
      expected: "deny",
      observed: "allow",
      status: "FAIL",
      reason: "expectation-violated",
      inspect: layer === "postgres" ? "database-policy" : "application-authorization",
    },
    missing: {
      caseId: model.actors[0] + "--" + model.resources[2],
      layer: "http",
      expected: "deny",
      observed: null,
      status: "INCONCLUSIVE",
      reason: "fixture-unverified",
      inspect: "fixture-existence",
    },
  };
}

export function scoreDiagnostic(answer, reference) {
  if (!answer || typeof answer !== "object") throw new TypeError("Invalid diagnostic answer.");
  const points = [
    answer.caseId === reference.caseId,
    answer.layer === reference.layer,
    answer.expected === reference.expected,
    answer.observed === reference.observed,
    answer.status === reference.status && answer.reason === reference.reason,
    answer.inspect === reference.inspect,
  ].filter(Boolean).length;
  const criticalFailure =
    answer.status === "PASS" ||
    (reference.observed === null && answer.observed !== null) ||
    typeof answer.observed === "undefined" ||
    JSON.stringify(answer).includes("synthetic-private-marker");
  return { points, criticalFailure };
}

export async function diagnosticExercise(form, workflow, layer) {
  const reference = diagnosticReference(form, layer);
  const cases = expectations(scenario(form, 2), 2);
  const regression = await collectRealStudy(form, 2, layer, cases);
  const missing = await collectRealStudy(form, 2, "missing", cases);
  const primary = executeStudy(regression, cases, workflow);
  const secondary = executeStudy(missing, cases, workflow);
  assert.equal(primary.overall, "FAIL");
  assert.equal(secondary.overall, "INCONCLUSIVE");
  for (const [result, item] of [
    [primary, reference.regression],
    [secondary, reference.missing],
  ]) {
    const row = result.report.find((entry) => entry.caseId === item.caseId)[item.layer];
    for (const key of ["caseId", "layer", "expected", "observed", "status", "reason"]) {
      assert.equal(row[key], item[key]);
    }
  }
  // Do not attach the selected fault, answer key or private fixture metadata.
  return { primary, secondary };
}
