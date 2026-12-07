import assert from "node:assert/strict";
import test from "node:test";
import { compileContract, evaluateDeclaration } from "../../dist/index.js";
import { withFixture } from "./fixture.mjs";

const declaration = {
  tenants: ["a", "b"],
  actors: [
    { id: "actor-a", tenant: "a", role: "member" },
    { id: "actor-b", tenant: "b", role: "member" },
  ],
  resources: [
    { id: "resource-a", tenant: "a" },
    { id: "resource-b", tenant: "b" },
  ],
  expectations: [
    { id: "own-a", actor: "actor-a", resource: "resource-a", expected: "allow" },
    { id: "own-b", actor: "actor-b", resource: "resource-b", expected: "allow" },
    { id: "cross-a-b", actor: "actor-a", resource: "resource-b", expected: "deny" },
    { id: "cross-b-a", actor: "actor-b", resource: "resource-a", expected: "deny" },
  ],
};

async function collect(fixture) {
  const { cases } = compileContract(declaration);
  const observations = [];
  for (const layer of ["postgres", "http"]) {
    const raw = new Map();
    for (const item of cases) {
      if (!fixture.actorVerified(item.actor, item.actorTenant)) {
        raw.set(item.id, {
          kind: "observed",
          access: null,
          identityVerified: false,
          fixtureVerified: false,
        });
      } else if (!fixture.fixtureVerified(item.resource, item.resourceTenant)) {
        raw.set(item.id, { kind: "missing-fixture" });
      } else {
        try {
          raw.set(item.id, {
            kind: "observed",
            ...(await fixture[layer](item.actor, item.resource)),
            fixtureVerified: true,
          });
        } catch {
          raw.set(item.id, { kind: "error" });
        }
      }
    }
    const controls = cases.filter((item) => {
      const evidence = raw.get(item.id);
      return (
        item.expected === "allow" &&
        item.actorTenant === item.resourceTenant &&
        evidence.kind === "observed" &&
        evidence.access === "allow" &&
        evidence.identityVerified &&
        evidence.fixtureVerified
      );
    });
    for (const item of cases) {
      const evidence = raw.get(item.id);
      observations.push({
        caseId: item.id,
        layer,
        evidence:
          evidence.kind === "observed"
            ? {
                ...evidence,
                positiveControlPassed:
                  controls.some((control) => control.actor === item.actor) &&
                  controls.some((control) => control.resource === item.resource),
              }
            : evidence,
      });
    }
  }
  return observations;
}

for (const [mode, status] of [
  ["secure", "PASS"],
  ["database-regression", "FAIL"],
  ["http-authentication-regression", "ERROR"],
]) {
  test("product declaration and evidence API against real fixture: " + mode, async () => {
    const observations = await withFixture(mode, collect);
    // A successful return from withFixture includes verified teardown.
    const result = evaluateDeclaration(declaration, observations, "succeeded");
    assert.equal(result.summary.status, status);
    assert.equal(result.coverage.complete, true);
    assert.equal(result.cases.length, 4);
    const cross = result.cases.find((item) => item.caseId === "cross-b-a");
    if (mode === "database-regression") {
      assert.equal(cross.postgres.status, "FAIL");
      assert.equal(cross.http.status, "PASS");
      assert.equal(cross.accessDisagreement, true);
    } else if (mode === "http-authentication-regression") {
      assert.equal(cross.http.reason, "identity-unverified");
      assert.equal(cross.http.observed, null);
      assert.equal(cross.postgres.status, "PASS");
    } else {
      assert.equal(result.summary.counts.PASS, 8);
    }
  });
}
