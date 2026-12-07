import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runDeclaration } from "../../dist/index.js";
import { createFixture } from "../../examples/local-fixture.mjs";

const declaration = JSON.parse(
  await readFile(new globalThis.URL("../../examples/contract.json", import.meta.url), "utf8"),
);

for (const [mode, status] of [
  ["secure", "PASS"],
  ["database-regression", "FAIL"],
  ["http-regression", "FAIL"],
]) {
  test("M3 live adapter lifecycle: " + mode, async () => {
    const result = await runDeclaration(declaration, createFixture(mode), { concurrency: 2 });
    assert.equal(result.summary.cleanup, "succeeded");
    assert.equal(result.summary.status, status);
    assert.equal(result.coverage.complete, true);
    assert.equal(result.cases.length, 4);
    if (mode !== "secure") {
      const layer = mode === "database-regression" ? "postgres" : "http";
      const cross = result.cases.find((item) => item.caseId === "cross-a-b");
      assert.equal(cross[layer].status, "FAIL");
      assert.equal(cross.accessDisagreement, true);
    }
  });
}
