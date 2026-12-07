import assert from "node:assert/strict";
import test from "node:test";
import { executeStudy, expectations, scenario } from "./pre-m3/study.mjs";

const workflows = ["O", "E"];
const forms = ["A", "B"];

function rows(run) {
  return run.report.flatMap((item) => [item.postgres, item.http]);
}

// Independent scoring oracle: explicit expected result for each case/layer,
// not a comparison of two implementations alone.
function score(run, cases, overrides, overall) {
  const expected = cases
    .flatMap((item) =>
      ["postgres", "http"].map((layer) => {
        const override = overrides.get(item.id + ":" + layer);
        return {
          caseId: item.id,
          layer,
          expected: item.expected,
          observed: item.expected,
          status: "PASS",
          reason: "expectation-matched",
          ...override,
        };
      }),
    )
    .sort((a, b) =>
      a.caseId < b.caseId ? -1 : a.caseId > b.caseId ? 1 : a.layer === "postgres" ? -1 : 1,
    );
  assert.deepEqual(rows(run), expected);
  assert.equal(run.overall, overall);
  assert.ok(!JSON.stringify(run).includes("synthetic-private-marker"));
  for (const item of run.report) {
    assert.equal(item.statusDisagreement, item.postgres.status !== item.http.status);
    assert.equal(
      item.accessDisagreement,
      item.postgres.observed !== null &&
        item.http.observed !== null &&
        item.postgres.observed !== item.http.observed,
    );
  }
}

function faultKey(item, layer) {
  return item.id + ":" + layer;
}

for (const form of forms) {
  test(form + ": both workflows retain equal coverage through both maintenance tasks", () => {
    for (const stage of [0, 1, 2]) {
      const first = scenario(form, stage);
      const cases = expectations(first, stage);
      assert.equal(cases.length, stage === 0 ? 9 : 12);
      assert.equal(first.mappings.postgresActors.size + first.mappings.httpActors.size, 6);
      assert.equal(
        first.mappings.postgresResources.size + first.mappings.httpResources.size,
        stage === 0 ? 6 : 8,
      );
      const runs = workflows.map((workflow) => {
        const fixture = scenario(form, stage);
        const run = executeStudy(fixture, cases, workflow);
        assert.equal(fixture.readCount(), cases.length * 2);
        score(run, cases, new Map(), "PASS");
        return run;
      });
      assert.deepEqual(runs[0], runs[1]);
    }
    const before = expectations(scenario(form, 1), 1);
    const after = expectations(scenario(form, 2), 2);
    const changed = after.filter((item, index) => item.expected !== before[index].expected);
    assert.equal(changed.length, 1);
    assert.equal(changed[0].actor, scenario(form).actors[1]);
    assert.equal(changed[0].resource, scenario(form).resources[0]);
  });

  test(form + ": stale permission expectation fails independently on both layers", () => {
    for (const workflow of workflows) {
      const fixture = scenario(form, 2);
      const stale = expectations(fixture, 1);
      const target = stale.find(
        (item) => item.actor === fixture.actors[1] && item.resource === fixture.resources[0],
      );
      const overrides = new Map(
        ["postgres", "http"].map((layer) => [
          faultKey(target, layer),
          { status: "FAIL", observed: "deny", reason: "expectation-violated" },
        ]),
      );
      score(executeStudy(fixture, stale, workflow), stale, overrides, "FAIL");
    }
  });

  test(form + ": independent oracle identifies exactly one affected layer", () => {
    for (const fault of ["postgres", "http"]) {
      for (const workflow of workflows) {
        const fixture = scenario(form, 2, fault);
        const cases = expectations(fixture, 2);
        const overrides = new Map([
          [
            fixture.target + ":" + fault,
            { status: "FAIL", observed: "allow", reason: "expectation-violated" },
          ],
        ]);
        const run = executeStudy(fixture, cases, workflow);
        score(run, cases, overrides, "FAIL");
        assert.equal(run.report.filter((item) => item.accessDisagreement).length, 1);
      }
    }
  });

  test(
    form + ": missing fixture, identity, transport and positive control cannot false-pass",
    () => {
      for (const fault of ["missing", "identity", "transport", "control", "cleanup"]) {
        for (const workflow of workflows) {
          const fixture = scenario(form, 2, fault);
          const cases = expectations(fixture, 2);
          const otherActor = fixture.actors[2];
          const otherResource = fixture.resources[2];
          const overrides = new Map();
          for (const item of cases) {
            for (const layer of ["postgres", "http"]) {
              let override;
              const actor = item.actor === otherActor;
              const resource = item.resource === otherResource;
              if (fault === "transport" && layer === "http") {
                override = { status: "ERROR", reason: "adapter-error", observed: null };
              } else if (fault === "missing" && resource) {
                override = { status: "INCONCLUSIVE", reason: "fixture-unverified", observed: null };
              } else if (fault === "identity" && actor) {
                override = { status: "ERROR", reason: "identity-unverified", observed: null };
              } else if (fault === "control" && actor && resource) {
                override = { status: "FAIL", reason: "expectation-violated", observed: "deny" };
              } else if (
                (fault === "missing" && actor) ||
                (fault === "identity" && resource) ||
                (fault === "control" && (actor || resource))
              ) {
                override = {
                  status: "INCONCLUSIVE",
                  reason: "positive-control-failed",
                  observed: null,
                };
              }
              if (override) overrides.set(faultKey(item, layer), override);
            }
          }
          const overall =
            fault === "missing" ? "INCONCLUSIVE" : fault === "control" ? "FAIL" : "ERROR";
          score(executeStudy(fixture, cases, workflow), cases, overrides, overall);
        }
      }
    },
  );

  test(form + ": invalid inputs are rejected before observation in either workflow", () => {
    for (const workflow of workflows) {
      const fixture = scenario(form, 2);
      const cases = expectations(fixture, 2);
      const owner = cases.findIndex(
        (item) => item.actor === fixture.actors[0] && item.resource === fixture.resources[0],
      );
      const invalid = [
        cases.slice(1),
        [cases[0], ...cases.slice(0, -1)],
        cases.map((item, index) => (index === owner ? { ...item, expected: "deny" } : item)),
        [{ ...cases[0], actorTenant: "wrong" }, ...cases.slice(1)],
      ];
      for (const input of invalid) {
        assert.throws(() => executeStudy(fixture, input, workflow), TypeError);
      }
      fixture.mappings.httpResources.delete(fixture.resources[0]);
      assert.throws(() => executeStudy(fixture, cases, workflow), TypeError);
      assert.equal(fixture.readCount(), 0);
    }
  });
}
