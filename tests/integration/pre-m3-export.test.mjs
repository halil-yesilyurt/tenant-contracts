import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import test from "node:test";
import { promisify } from "node:util";
import {
  diagnosticExercise,
  diagnosticReference,
  scoreDiagnostic,
} from "../pre-m3/diagnostic-grader.mjs";
import { docker, image } from "./docker-fixture.mjs";
import { exportPack } from "../pre-m3/export-pack.mjs";
import { editedPack } from "../pre-m3/pack-dry-run.mjs";

const execute = promisify(execFile);

test("both standalone workflows run from clean exported directories through all maintenance tasks", async () => {
  await docker(["pull", image], 120000);
  for (const [form, workflow] of [
    ["A", "O"],
    ["B", "E"],
  ]) {
    const target = await exportPack(form, workflow);
    try {
      for (const stage of [0, 1, 2]) {
        if (stage !== 0) {
          await writeFile(
            join(target, "submission.json"),
            JSON.stringify(editedPack(form, stage, workflow)),
          );
        }
        const { stdout } = await execute(process.execPath, ["run.mjs", String(stage)], {
          cwd: target,
          timeout: 120000,
          maxBuffer: 1024 * 1024,
        });
        const result = JSON.parse(stdout);
        assert.equal(result.overall, "PASS");
        assert.equal(result.report.length, stage === 0 ? 9 : 12);
        assert.ok(
          result.report.every(
            (item) => item.postgres.status === "PASS" && item.http.status === "PASS",
          ),
        );
      }
    } finally {
      await rm(target, { recursive: true, force: true });
    }
  }
});

test("blinded diagnosis uses actual isolated regression and missing fixture", async () => {
  for (const [form, workflow, layer] of [
    ["A", "O", "postgres"],
    ["B", "E", "http"],
  ]) {
    const exercise = await diagnosticExercise(form, workflow, layer);
    const reference = diagnosticReference(form, layer);
    assert.deepEqual(Object.keys(exercise).sort(), ["primary", "secondary"]);
    for (const [result, item] of [
      [exercise.primary, reference.regression],
      [exercise.secondary, reference.missing],
    ]) {
      const row = result.report.find((entry) => entry.caseId === item.caseId)[item.layer];
      assert.deepEqual(scoreDiagnostic({ ...row, inspect: item.inspect }, item), {
        points: 6,
        criticalFailure: false,
      });
    }
  }
});
