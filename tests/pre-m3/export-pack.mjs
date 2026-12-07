import { mkdir, mkdtemp, copyFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { image } from "../integration/docker-fixture.mjs";
import { packs as ordinary } from "./packs/ordinary.mjs";
import { packs as evidence } from "./packs/evidence.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const common = [
  "LICENSE",
  "tests/integration/docker-fixture.mjs",
  "tests/pre-m3/real-fixture.mjs",
  "tests/pre-m3/study-common.mjs",
  "tests/pre-m3/pack-input.mjs",
];

// Private local experiment export only: no Git metadata, dependencies, answer
// keys, CI files or repository URLs. Never overwrite a caller-supplied path.
export async function exportPack(form, workflow) {
  if (!["A", "B"].includes(form) || !["O", "E"].includes(workflow)) {
    throw new TypeError("Unknown study form or workflow.");
  }
  const target = await mkdtemp(join(tmpdir(), "tenant-study-"));
  try {
    const files = [
      ...common,
      ...(workflow === "O"
        ? ["tests/pre-m3/ordinary-workflow.mjs"]
        : [
            "tests/pre-m3/evidence-workflow.mjs",
            "dist/contract.js",
            "dist/evidence-report.js",
            "dist/run-summary.js",
          ]),
    ];
    for (const path of files) {
      const destination = join(target, path);
      await mkdir(dirname(destination), { recursive: true });
      await copyFile(join(root, path), destination);
    }
    const starter = (workflow === "O" ? ordinary : evidence)[form];
    await writeFile(join(target, "submission.json"), JSON.stringify(starter, null, 2) + "\n");
    await writeFile(join(target, "package.json"), '{"private":true,"type":"module"}\n');
    const moduleName = workflow === "O" ? "ordinary-workflow" : "evidence-workflow";
    const execute = workflow === "O" ? "executeOrdinary" : "executeEvidence";
    await writeFile(
      join(target, "run.mjs"),
      [
        'import { readFile } from "node:fs/promises";',
        'import process from "node:process";',
        'import { parseSubmission } from "./tests/pre-m3/pack-input.mjs";',
        'import { collectRealStudy } from "./tests/pre-m3/real-fixture.mjs";',
        "import { " + execute + ' } from "./tests/pre-m3/' + moduleName + '.mjs";',
        "const stage = process.argv[2];",
        'if (!["0", "1", "2"].includes(stage) || process.argv.length !== 3) throw new TypeError("Choose stage 0, 1 or 2.");',
        'const submission = JSON.parse(await readFile(new URL("./submission.json", import.meta.url), "utf8"));',
        'const cases = parseSubmission("' +
          form +
          '", Number(stage), "' +
          workflow +
          '", submission);',
        'const fixture = await collectRealStudy("' +
          form +
          '", Number(stage), "none", cases, "never");',
        "const result = " + execute + "(fixture, cases);",
        'process.stdout.write(JSON.stringify(result, null, 2) + "\\n");',
        'if (result.overall !== "PASS") process.exitCode = 1;',
        "",
      ].join("\n"),
    );
    const [a, b, base, added] =
      form === "A" ? ["a", "b", "documents", "attachments"] : ["x", "y", "reports", "exports"];
    await writeFile(
      join(target, "README.md"),
      [
        "# Private synthetic study pack",
        "",
        "Requires Linux, Node.js 24 and local Docker access. No npm install is needed.",
        "Before timing, the facilitator must run:",
        "docker --host unix:///var/run/docker.sock pull " + image,
        "Timed runs use only this cached digest (--pull=never). No registry access is required.",
        "Do not point at real applications or change fixture safety settings.",
        "Edit only submission.json for maintenance tasks; keep your work locally.",
        "",
        "Start: run node run.mjs 0. Initial expectation: 9 cases / 18 observations.",
        "",
        "Task 1: add a protected " + added + " resource owned by " + a + "1.",
        "Logical ID: " + a + "1-added; SQL table: study_added_items; SQL row: row_4;",
        "HTTP route: /" + added + "/" + a + "1-added. Add the resource mapping and",
        "all three actors' read expectations: same tenant can read, other tenant cannot.",
        "Run node run.mjs 1. Target: 12 cases / 24 observations.",
        "",
        "Task 2: the " + base + " resource " + a + "1-item becomes owner-only.",
        "The " + a + "2 actor loses access; " + b + "1 remains denied.",
        "Update the expectation without changing mappings. Run node run.mjs 2.",
        "Target: 12 cases / 24 observations.",
        "",
        "Task 3: the facilitator supplies a blinded, sanitized diagnostic result.",
        "Record case ID, layer, expected/observed access, status/reason and next",
        "inspection step; distinguish non-passing unknown access from a verified denial.",
        "",
        "The facilitator retains the grading reference. No external sharing is authorized.",
        "",
      ].join("\n"),
    );
    return target;
  } catch (error) {
    await rm(target, { recursive: true, force: true });
    throw error;
  }
}
