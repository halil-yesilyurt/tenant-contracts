import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createReport, runDeclaration } from "tenant-contracts";
import { createFixture } from "./local-fixture.mjs";

const declaration = JSON.parse(
  await readFile(new globalThis.URL("./contract.json", import.meta.url), "utf8"),
);

test("owned synthetic tenant isolation across PostgreSQL and HTTP", async () => {
  // Only execute the bundled, reviewed fixture in an authorized local environment.
  const result = await runDeclaration(declaration, createFixture());
  const report = createReport(result);
  assert.equal(report.summary.status, "PASS");
  assert.equal(report.summary.cleanup, "succeeded");
  assert.equal(report.coverage.complete, true);
  assert.equal(report.coverage.declaredPairs, 4);
  assert.equal(report.summary.counts.PASS, 8);
  assert.ok(report.cases.every((row) => !row.accessDisagreement && !row.statusDisagreement));
});
