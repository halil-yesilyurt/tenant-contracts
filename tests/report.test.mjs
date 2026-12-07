import assert from "node:assert/strict";
import test from "node:test";
import {
  compileContract,
  createReport,
  evaluateDeclaration,
  exitCode,
  formatReport,
} from "../dist/index.js";

const declaration = {
  tenants: ["b", "a"],
  actors: [
    { id: "bob", tenant: "b", role: "member" },
    { id: "alice", tenant: "a", role: "owner" },
  ],
  resources: [
    { id: "doc-b", tenant: "b" },
    { id: "doc-a", tenant: "a" },
  ],
  expectations: [
    { id: "own-b", actor: "bob", resource: "doc-b", expected: "allow" },
    { id: "own-a", actor: "alice", resource: "doc-a", expected: "allow" },
    { id: "cross", actor: "alice", resource: "doc-b", expected: "deny" },
  ],
};

function facts(input) {
  return compileContract(input).cases.flatMap((item) =>
    ["postgres", "http"].map((layer) => ({
      caseId: item.id,
      layer,
      evidence: {
        kind: "observed",
        access: item.expected,
        identityVerified: true,
        fixtureVerified: true,
        positiveControlPassed: true,
        token: "secret-marker",
        body: "<script>secret-marker</script>",
      },
    })),
  );
}

test("versioned report is deterministic, immutable and bound to original declaration", () => {
  const input = globalThis.structuredClone(declaration);
  const observations = facts(input);
  const evaluation = evaluateDeclaration(input, observations, "succeeded");
  input.actors[0].role = "changed";
  observations[0].evidence.access = "allow";
  const report = createReport(evaluation);
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.summary.status, "PASS");
  assert.equal(report.coverage.complete, false);
  assert.deepEqual(report.coverage.gaps, [{ actor: "bob", resource: "doc-a" }]);
  assert.equal(report.cases[0].actor, "alice");
  assert.equal(report.cases[0].role, "owner");
  assert.equal(report.cases[0].resourceTenant, "b");
  assert.ok(Object.isFrozen(report));
  assert.ok(Object.isFrozen(report.cases));
  assert.ok(Object.isFrozen(report.cases[0].http));
  const reverse = Object.fromEntries(
    Object.entries(declaration).map(([key, value]) => [key, [...value].reverse()]),
  );
  const same = evaluateDeclaration(reverse, facts(reverse).reverse(), "succeeded");
  for (const format of ["json", "terminal", "junit"]) {
    const content = formatReport(evaluation, format);
    assert.equal(content, formatReport(same, format));
    assert.ok(!content.includes("secret-marker"));
    assert.ok(!content.includes("<script>"));
  }
  assert.match(formatReport(evaluation, "terminal"), /untested actor=bob resource=doc-a/);
  assert.equal(exitCode(evaluation), 0);
});

test("all report formats preserve nonpassing states, diagnostics and cleanup", () => {
  for (const [kind, status, code] of [
    ["leak", "FAIL", 1],
    ["missing", "INCONCLUSIVE", 2],
    ["identity", "ERROR", 3],
    ["cleanup", "ERROR", 3],
    ["control", "FAIL", 1],
  ]) {
    const observed = facts(declaration);
    const cross = observed.find((item) => item.caseId === "cross" && item.layer === "http");
    if (kind === "leak") {
      cross.evidence.access = "allow";
    } else if (kind === "missing") {
      cross.evidence = { kind: "missing-fixture" };
    } else if (kind === "identity") {
      cross.evidence.identityVerified = false;
    } else if (kind === "control") {
      observed.find((item) => item.caseId === "own-b" && item.layer === "http").evidence.access =
        "deny";
    }
    const evaluation = evaluateDeclaration(
      declaration,
      observed,
      kind === "cleanup" ? "not-verified" : "succeeded",
    );
    const report = JSON.parse(formatReport(evaluation, "json"));
    const terminal = formatReport(evaluation, "terminal");
    const xml = formatReport(evaluation, "junit");
    assert.equal(report.summary.status, status);
    assert.equal(exitCode(evaluation), code);
    assert.ok(terminal.startsWith(status));
    assert.match(xml, /tests="7"/);
    assert.match(xml, /skipped="0"/);
    assert.doesNotMatch(xml, /<skipped/);
    if (kind === "leak") {
      assert.equal(report.cases[0].accessDisagreement, true);
      assert.match(terminal, /Review the access policy/);
      assert.match(xml, /failures="1" errors="0"/);
    } else if (kind === "missing") {
      assert.match(xml, /errors="1"/);
      assert.match(terminal, /Verify independent resource/);
    } else if (kind === "cleanup") {
      assert.match(xml, /cleanup-not-verified/);
      assert.match(terminal, /Verify fixture teardown/);
    } else if (kind === "control") {
      assert.match(terminal, /Restore verified own-tenant positive controls/);
    }
  }
});

test("report cannot serialize a forged evaluation or invoke its getters", () => {
  const real = evaluateDeclaration(declaration, facts(declaration), "succeeded");
  for (const value of [
    { ...real },
    JSON.parse(JSON.stringify(real)),
    Object.create(real),
    {
      get cases() {
        assert.fail("getter executed");
      },
    },
    null,
  ]) {
    assert.throws(() => createReport(value), /original declaration evaluation/);
    assert.throws(() => exitCode(value), /original declaration evaluation/);
  }
  assert.throws(() => formatReport(real, "html"), /Unsupported report format/);
});
