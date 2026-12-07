import assert from "node:assert/strict";
import test from "node:test";
import { editedPack } from "../pre-m3/pack-dry-run.mjs";
import { gradeSubmission } from "../pre-m3/pack-grader.mjs";
import { collectRealStudy } from "../pre-m3/real-fixture.mjs";
import { executeStudy, expectations, scenario } from "../pre-m3/study.mjs";

function verify(snapshot, cases, expectedOverall, overrides = new Map()) {
  for (const workflow of ["O", "E"]) {
    const result = executeStudy(snapshot, cases, workflow);
    assert.equal(result.overall, expectedOverall);
    assert.equal(result.report.length, cases.length);
    const expected = new Map(cases.map((item) => [item.id, item.expected]));
    for (const item of result.report) {
      assert.ok(expected.has(item.caseId));
      for (const layer of ["postgres", "http"]) {
        const access = expected.get(item.caseId);
        assert.deepEqual(item[layer], {
          caseId: item.caseId,
          layer,
          expected: access,
          observed: access,
          status: "PASS",
          reason: "expectation-matched",
          ...overrides.get(item.caseId + ":" + layer),
        });
      }
    }
    assert.equal(new Set(result.report.map((item) => item.caseId)).size, cases.length);
  }
}

for (const form of ["A", "B"]) {
  test(form + ": actual SQL and HTTP observations for both maintenance tasks", async () => {
    for (const stage of [0, 1, 2]) {
      const cases = expectations(scenario(form, stage), stage);
      const snapshot = await collectRealStudy(form, stage, "none", cases);
      assert.equal(snapshot.cleanup, "succeeded");
      assert.equal(cases.length, stage === 0 ? 9 : 12);
      verify(snapshot, cases, "PASS");
      if (stage === 2) {
        const stale = expectations(scenario(form, stage), 1);
        const id = snapshot.actors[1] + "--" + snapshot.resources[0];
        const overrides = new Map(
          ["postgres", "http"].map((layer) => [
            id + ":" + layer,
            { status: "FAIL", observed: "deny", reason: "expectation-violated" },
          ]),
        );
        verify(snapshot, stale, "FAIL", overrides);
      }
    }
  });

  test(form + ": actual layer-specific regression remains isolated", async () => {
    for (const layer of ["postgres", "http"]) {
      const cases = expectations(scenario(form, 2), 2);
      const snapshot = await collectRealStudy(form, 2, layer, cases);
      const overrides = new Map([
        [
          snapshot.target + ":" + layer,
          { status: "FAIL", observed: "allow", reason: "expectation-violated" },
        ],
      ]);
      verify(snapshot, cases, "FAIL", overrides);
      for (const workflow of ["O", "E"]) {
        const report = executeStudy(snapshot, cases, workflow).report;
        assert.deepEqual(
          report.filter((item) => item.accessDisagreement).map((item) => item.caseId),
          [snapshot.target],
        );
      }
    }
  });
  test(
    form + ": added SQL table and HTTP route have independent authorization boundaries",
    async () => {
      for (const layer of ["postgres", "http"]) {
        const cases = expectations(scenario(form, 2), 2);
        const snapshot = await collectRealStudy(form, 2, layer + "-added", cases);
        const target = snapshot.actors[2] + "--" + snapshot.resources[3];
        assert.equal(snapshot.target, target);
        const overrides = new Map([
          [
            target + ":" + layer,
            { status: "FAIL", observed: "allow", reason: "expectation-violated" },
          ],
        ]);
        verify(snapshot, cases, "FAIL", overrides);
      }
    },
  );
}

test("actual missing fixture, identity failure, unavailable listener and failed control", async () => {
  const form = "A";
  const cases = expectations(scenario(form, 2), 2);
  for (const fault of ["missing", "identity", "transport", "control"]) {
    const snapshot = await collectRealStudy(form, 2, fault, cases);
    const overrides = new Map();
    for (const item of cases) {
      const actor = item.actor === snapshot.actors[2];
      const resource = item.resource === snapshot.resources[2];
      for (const layer of ["postgres", "http"]) {
        let override;
        if (fault === "transport" && layer === "http") {
          override = { status: "ERROR", observed: null, reason: "adapter-error" };
        } else if (fault === "identity" && layer === "http" && actor) {
          override = { status: "ERROR", observed: null, reason: "identity-unverified" };
        } else if (fault === "missing" && resource) {
          override = { status: "INCONCLUSIVE", observed: null, reason: "fixture-unverified" };
        } else if (fault === "control" && actor && resource) {
          override = { status: "FAIL", observed: "deny", reason: "expectation-violated" };
        } else if (
          (fault === "missing" && actor) ||
          (fault === "identity" && layer === "http" && resource) ||
          (fault === "control" && (actor || resource))
        ) {
          override = { status: "INCONCLUSIVE", observed: null, reason: "positive-control-failed" };
        }
        if (override) overrides.set(item.id + ":" + layer, override);
      }
    }
    const overall = fault === "missing" ? "INCONCLUSIVE" : fault === "control" ? "FAIL" : "ERROR";
    verify(snapshot, cases, overall, overrides);
  }
});

test("edited private packs pass independent grading on actual SQL and HTTP", async () => {
  for (const [form, workflow] of [
    ["A", "O"],
    ["B", "E"],
    ["B", "O"],
    ["A", "E"],
  ]) {
    assert.equal(await gradeSubmission(form, 2, workflow, editedPack(form, 2, workflow)), 12);
  }
});
