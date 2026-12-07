import assert from "node:assert/strict";
import test from "node:test";
import { editedPack } from "./pre-m3/pack-dry-run.mjs";
import { validateSubmission } from "./pre-m3/pack-grader.mjs";

for (const form of ["A", "B"]) {
  for (const workflow of ["O", "E"]) {
    test(
      form + "/" + workflow + ": starter and maintenance edits satisfy independent grader",
      () => {
        for (const stage of [0, 1, 2]) {
          const pack = editedPack(form, stage, workflow);
          assert.equal(
            validateSubmission(form, stage, workflow, pack).length,
            stage === 0 ? 9 : 12,
          );
        }
        assert.throws(() => validateSubmission(form, 1, workflow, editedPack(form, 0, workflow)));
        assert.throws(() => validateSubmission(form, 2, workflow, editedPack(form, 1, workflow)));
      },
    );

    test(form + "/" + workflow + ": grader rejects omitted cases and incorrect mappings", () => {
      const pack = editedPack(form, 2, workflow);
      const missing = globalThis.structuredClone(pack);
      missing.cases.pop();
      assert.throws(() => validateSubmission(form, 2, workflow, missing));
      const duplicate = globalThis.structuredClone(pack);
      duplicate.cases[1] = duplicate.cases[0];
      assert.throws(() => validateSubmission(form, 2, workflow, duplicate));
      const wrongTable = globalThis.structuredClone(pack);
      wrongTable.resources[3][3] = "study_base_items";
      assert.throws(() => validateSubmission(form, 2, workflow, wrongTable));
      const wrongActor = globalThis.structuredClone(pack);
      wrongActor.actors[1][2] = wrongActor.actors[0][2];
      assert.throws(() => validateSubmission(form, 2, workflow, wrongActor));
      const wrongRoute = globalThis.structuredClone(pack);
      wrongRoute.resources[3][5] = wrongRoute.resources[0][5];
      assert.throws(() => validateSubmission(form, 2, workflow, wrongRoute));
    });
  }
}
