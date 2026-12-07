import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { compileContract } from "../dist/index.js";

const declaration = JSON.parse(
  await readFile(new globalThis.URL("../examples/contract.json", import.meta.url), "utf8"),
);
const dir = await mkdtemp(join(tmpdir(), "tenant-contracts-junit-"));
try {
  const contract = join(dir, "contract.json");
  const input = join(dir, "evidence.json");
  await writeFile(contract, JSON.stringify(declaration));
  for (const [mode, code] of [
    ["secure", 0],
    ["leak", 1],
    ["missing", 2],
    ["cleanup", 3],
  ]) {
    const observations = compileContract(declaration).cases.flatMap((item) =>
      ["postgres", "http"].map((layer) => ({
        caseId: item.id,
        layer,
        evidence: {
          kind: "observed",
          access: item.expected,
          identityVerified: true,
          fixtureVerified: true,
          positiveControlPassed: true,
          raw: "secret-marker",
        },
      })),
    );
    const cross = observations.find((item) => item.caseId === "cross-a-b");
    if (mode === "leak") cross.evidence.access = "allow";
    if (mode === "missing") cross.evidence = { kind: "missing-fixture" };
    await writeFile(
      input,
      JSON.stringify({ observations, cleanup: mode === "cleanup" ? "failed" : "succeeded" }),
    );
    const result = spawnSync(
      process.execPath,
      ["bin/tenant-contracts.mjs", "evaluate", contract, input, "--junit"],
      { encoding: "utf8", timeout: 10000 },
    );
    assert.equal(result.status, code);
    assert.ok(!result.stdout.includes("secret-marker"));
    const parsed = spawnSync(
      "python3",
      [
        "-c",
        `
import sys, xml.etree.ElementTree as ET
root = ET.fromstring(sys.stdin.read())
code = int(sys.argv[1])
assert root.tag == 'testsuite'
assert int(root.attrib['tests']) == len(root.findall('testcase')) == 9
assert int(root.attrib['failures']) == len(root.findall('.//failure')) == (1 if code == 1 else 0)
assert int(root.attrib['errors']) == len(root.findall('.//error')) == (1 if code in (2, 3) else 0)
assert root.attrib['skipped'] == '0' and not root.findall('.//skipped')
assert root.find("testcase[@name='cleanup']") is not None
`,
        String(code),
      ],
      { input: result.stdout, encoding: "utf8", timeout: 10000 },
    );
    assert.equal(parsed.status, 0, parsed.stderr);
    process.stdout.write("JUnit XML and CLI exit verified: " + mode + "\n");
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
