import assert from "node:assert/strict";
import { collectRealStudy } from "./real-fixture.mjs";
import { executeStudy, scenario, verifyInput } from "./study.mjs";

function exactRows(actual, expected, label) {
  assert.ok(Array.isArray(actual), "Missing " + label);
  assert.equal(actual.length, expected.length, "Incorrect " + label + " count");
  assert.deepEqual(
    [...actual].sort((a, b) => a[0].localeCompare(b[0])),
    [...expected].sort((a, b) => a[0].localeCompare(b[0])),
    "Incorrect " + label,
  );
}

export function validateSubmission(form, stage, workflow, submission) {
  if (!["O", "E"].includes(workflow)) throw new TypeError("Unknown workflow.");
  const model = scenario(form, stage);
  exactRows(
    submission.actors,
    model.actors.map((id) => [
      id,
      model.actorTenant.get(id),
      model.mappings.postgresActors.get(id),
      model.mappings.httpActors.get(id),
    ]),
    "actor mappings",
  );
  exactRows(
    submission.resources,
    model.resources.map((id) => [
      id,
      model.resourceTenant.get(id),
      model.owner.get(id),
      id.endsWith("-added") ? "study_added_items" : "study_base_items",
      model.mappings.postgresResources.get(id),
      model.mappings.httpResources.get(id),
    ]),
    "resource mappings",
  );
  assert.ok(Array.isArray(submission.cases), "Missing cases");
  const cases =
    workflow === "E"
      ? submission.cases
      : submission.cases.map((row) => {
          assert.ok(Array.isArray(row) && row.length === 6, "Invalid ordinary case");
          const [id, actor, actorTenant, resource, resourceTenant, expected] = row;
          return { id, actor, actorTenant, resource, resourceTenant, action: "read", expected };
        });
  verifyInput(model, cases);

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
