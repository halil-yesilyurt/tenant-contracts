import assert from "node:assert/strict";
import { collectRealStudy } from "./real-fixture.mjs";
import { executeStudy, scenario } from "./study.mjs";
import { parseSubmission } from "./pack-input.mjs";

export function validateSubmission(form, stage, workflow, submission) {
  const cases = parseSubmission(form, stage, workflow, submission);
  const model = scenario(form, stage);
  // Independent answer key: do not derive expected access from a participant's
  // case declarations, and do not import starter packs into the grader.
  const reference = [
    ["allow", "allow", "deny", "allow"],
    [stage === 2 ? "deny" : "allow", "allow", "deny", "allow"],
    ["deny", "deny", "allow", "deny"],
  ];
  for (const item of cases) {
    const actor = model.actors.indexOf(item.actor);
    const resource = model.resources.indexOf(item.resource);
    assert.equal(item.expected, reference[actor][resource], "Incorrect expectation: " + item.id);
  }
  return cases;
}

export async function gradeSubmission(form, stage, workflow, submission) {
  const cases = validateSubmission(form, stage, workflow, submission);
  const snapshot = await collectRealStudy(form, stage, "none", cases);
  const result = executeStudy(snapshot, cases, workflow);
  assert.equal(result.overall, "PASS");
  assert.equal(result.report.length, cases.length);
  for (const item of result.report) {
    assert.equal(item.postgres.status, "PASS");
    assert.equal(item.http.status, "PASS");
  }
  return result.report.length;
}
