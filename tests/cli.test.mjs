import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import test from "node:test";
import { compileContract } from "../dist/index.js";

const cli = new globalThis.URL("../bin/tenant-contracts.mjs", import.meta.url);

function invoke(...args) {
  return spawnSync(process.execPath, [cli.pathname, ...args], { encoding: "utf8", timeout: 10000 });
}

test("CLI help, version, init and invalid commands have stable exit behavior", () => {
  assert.equal(invoke("--help").status, 0);
  assert.match(invoke("--help").stdout, /^Tenant Contracts — experimental preview\\n/);
  assert.match(invoke("--help").stdout, /--trusted-fixture/);
  const manifest = JSON.parse(
    readFileSync(new globalThis.URL("../package.json", import.meta.url), "utf8"),
  );
  const version = invoke("--version");
  assert.equal(version.status, 0);
  assert.equal(version.stdout, manifest.version + "\n");
  const init = invoke("init");
  assert.equal(init.status, 0);
  assert.equal(compileContract(JSON.parse(init.stdout)).coverage.complete, true);
  assert.equal(invoke("unknown-secret-marker").status, 4);
  assert.ok(!invoke("unknown-secret-marker").stderr.includes("secret-marker"));
});

test("CLI validation and evaluation preserve API status and redact raw observations", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tenant-contracts-cli-"));
  try {
    const contract = join(dir, "contract.json");
    const evidence = join(dir, "evidence.json");
    const declaration = JSON.parse(invoke("init").stdout);
    const compiled = compileContract(declaration);
    await writeFile(contract, JSON.stringify(declaration));
    assert.equal(invoke("validate", contract).status, 0);
    const fixture = join(dir, "fixture.mjs");
    await writeFile(fixture, 'throw new Error("secret-marker");');
    for (const jobs of ["0", "9", "1.5", "secret-marker"]) {
      const result = invoke("run", contract, "--trusted-fixture", fixture, "--jobs", jobs);
      assert.equal(result.status, 4);
      assert.ok(!result.stderr.includes("secret-marker"));
    }
    const observations = compiled.cases.flatMap((item) =>
      ["postgres", "http"].map((layer) => ({
        caseId: item.id,
        layer,
        evidence: {
          kind: "observed",
          access: item.expected,
          identityVerified: true,
          fixtureVerified: true,
          positiveControlPassed: true,
          secret: "secret-marker",
        },
      })),
    );
    for (const [kind, expected, code] of [
      ["pass", "PASS", 0],
      ["fail", "FAIL", 1],
      ["missing", "INCONCLUSIVE", 2],
      ["cleanup", "ERROR", 3],
    ]) {
      const changed = globalThis.structuredClone(observations);
      const cross = changed.find((item) => item.caseId === "cross-a-b");
      if (kind === "fail") {
        cross.evidence.access = "allow";
      } else if (kind === "missing") {
        cross.evidence = { kind: "missing-fixture" };
      }
      await writeFile(
        evidence,
        JSON.stringify({
          observations: changed,
          cleanup: kind === "cleanup" ? "failed" : "succeeded",
        }),
      );
      const result = invoke("evaluate", contract, evidence, "--json");
      assert.equal(result.status, code);
      assert.equal(JSON.parse(result.stdout).summary.status, expected);
      assert.ok(!result.stdout.includes("secret-marker"));
      assert.ok(!result.stderr.includes("secret-marker"));
    }
    await writeFile(contract, "secret-marker");
    const bad = invoke("validate", contract);
    assert.equal(bad.status, 4);
    assert.ok(!bad.stderr.includes("secret-marker"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("CLI rejects nonregular and oversized files without leaking content", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tenant-contracts-cli-"));
  try {
    const file = join(dir, "large.json");
    await writeFile(file, "secret-marker".repeat(100000));
    const large = invoke("validate", file);
    assert.equal(large.status, 4);
    assert.ok(!large.stderr.includes("secret-marker"));
    if (process.platform === "linux") {
      const fifo = join(dir, "input.fifo");
      assert.equal(spawnSync("mkfifo", [fifo]).status, 0);
      const result = invoke("validate", fifo);
      assert.equal(result.status, 4);
      assert.equal(result.error, undefined);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
