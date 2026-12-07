import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createReport, runDeclaration } from "../../dist/index.js";
import { createFixture } from "../../examples/local-fixture.mjs";

const declaration = JSON.parse(
  await readFile(new globalThis.URL("../../examples/contract.json", import.meta.url), "utf8"),
);

for (const mode of [
  "privileged-role",
  "owner-role",
  "rls-disabled",
  "wrong-run",
  "http-authentication",
]) {
  test("M3 actual product rejects " + mode, async () => {
    const result = createReport(
      await runDeclaration(declaration, createFixture(mode), { concurrency: 2 }),
    );
    assert.equal(result.summary.cleanup, "succeeded");
    assert.equal(result.summary.status, "ERROR");
    const layer = mode === "http-authentication" ? "http" : "postgres";
    const target = result.cases.find((item) => item.caseId === "cross-b-a");
    assert.equal(target[layer].status, "ERROR");
    assert.equal(target[layer].observed, null);
    assert.equal(target[layer].reason, "identity-unverified");
  });
}

test("M3 actual Docker cleanup command failure cannot pass, even after recovery", async () => {
  const result = await runDeclaration(declaration, createFixture("cleanup-failure"));
  assert.equal(result.summary.status, "ERROR");
  assert.equal(result.summary.cleanup, "failed");
  assert.equal(result.summary.counts.PASS, 8);
});

test("M3 actual missing fixture is inconclusive rather than denial", async () => {
  const result = await runDeclaration(declaration, createFixture("missing-resource"));
  assert.equal(result.summary.status, "INCONCLUSIVE");
  assert.equal(result.summary.cleanup, "succeeded");
  const cross = result.cases.find((item) => item.caseId === "cross-a-b");
  assert.equal(cross.postgres.reason, "fixture-unverified");
  assert.equal(cross.http.reason, "fixture-unverified");
  assert.equal(cross.postgres.observed, null);
  assert.equal(cross.http.observed, null);
});
