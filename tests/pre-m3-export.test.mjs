import assert from "node:assert/strict";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { exportPack } from "./pre-m3/export-pack.mjs";
import { diagnosticReference, scoreDiagnostic } from "./pre-m3/diagnostic-grader.mjs";

async function list(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = [];
  for (const item of entries) {
    const path = prefix + item.name;
    assert.ok(!item.isSymbolicLink());
    if (item.isDirectory()) result.push(...(await list(join(directory, item.name), path + "/")));
    else result.push(path);
  }
  return result.sort();
}

for (const form of ["A", "B"]) {
  for (const workflow of ["O", "E"]) {
    test(form + "/" + workflow + ": export contains only the selected workflow", async () => {
      const target = await exportPack(form, workflow);
      try {
        const files = [
          "LICENSE",
          "README.md",
          "package.json",
          "run.mjs",
          "submission.json",
          "tests/integration/docker-fixture.mjs",
          "tests/pre-m3/real-fixture.mjs",
          "tests/pre-m3/study-common.mjs",
          "tests/pre-m3/pack-input.mjs",
          ...(workflow === "O"
            ? ["tests/pre-m3/ordinary-workflow.mjs"]
            : [
                "tests/pre-m3/evidence-workflow.mjs",
                "dist/contract.js",
                "dist/evidence-report.js",
                "dist/run-summary.js",
              ]),
        ];
        assert.deepEqual(await list(target), files.sort());
        const pack = JSON.parse(await readFile(join(target, "submission.json"), "utf8"));
        assert.equal(pack.cases.length, 9);
        assert.equal(pack.actors[0][0], form === "A" ? "a1" : "x1");
        assert.equal(
          JSON.parse(await readFile(join(target, "package.json"), "utf8")).private,
          true,
        );
        const runner = await readFile(join(target, "run.mjs"), "utf8");
        assert.ok(runner.includes('"none", cases, "never"'));
        const all = await Promise.all(files.map((path) => readFile(join(target, path), "utf8")));
        assert.ok(all.every((value) => !value.includes("halil-yesilyurt/tenant-contracts")));
      } finally {
        await rm(target, { recursive: true, force: true });
      }
    });
  }
}
test("independent diagnostic rubric distinguishes verified access and unknown evidence", () => {
  for (const form of ["A", "B"]) {
    for (const layer of ["postgres", "http"]) {
      const { regression, missing } = diagnosticReference(form, layer);
      assert.deepEqual(scoreDiagnostic(regression, regression), {
        points: 6,
        criticalFailure: false,
      });
      assert.deepEqual(scoreDiagnostic(missing, missing), { points: 6, criticalFailure: false });
      assert.equal(
        scoreDiagnostic({ ...missing, observed: "deny" }, missing).criticalFailure,
        true,
      );
      assert.equal(
        scoreDiagnostic({ ...regression, status: "PASS" }, regression).criticalFailure,
        true,
      );
      assert.equal(
        scoreDiagnostic({ ...regression, inspect: "fixture-existence" }, regression).points,
        5,
      );
    }
  }
});
