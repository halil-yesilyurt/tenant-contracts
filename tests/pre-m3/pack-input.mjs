import assert from "node:assert/strict";
import { studyModel, verifyInput } from "./study-common.mjs";

function exactRows(actual, expected, label) {
  assert.ok(Array.isArray(actual), "Missing " + label);
  assert.equal(actual.length, expected.length, "Incorrect " + label + " count");
  assert.deepEqual(
    [...actual].sort((a, b) => a[0].localeCompare(b[0])),
    [...expected].sort((a, b) => a[0].localeCompare(b[0])),
    "Incorrect " + label,
  );
}

export function parseSubmission(form, stage, workflow, submission) {
  if (!["O", "E"].includes(workflow)) throw new TypeError("Unknown workflow.");
  const model = studyModel(form, stage);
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

  return cases;
}
