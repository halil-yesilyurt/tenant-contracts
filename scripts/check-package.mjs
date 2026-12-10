import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import { performance } from "node:perf_hooks";
import { compileContract } from "../dist/index.js";

const root = process.cwd();
const dir = await mkdtemp(join(tmpdir(), "tenant-contracts-pack-"));
const env = { ...process.env, npm_config_cache: join(dir, "cache"), npm_config_offline: "true" };
function command(executable, args, cwd, expected = 0) {
  const result = spawnSync(executable, args, { cwd, env, encoding: "utf8", timeout: 180000 });
  if (result.status !== expected) {
    // All arguments and output here are generated local synthetic inputs.
    throw new Error("Package check command failed: " + executable + "\n" + result.stderr);
  }
  return result.stdout;
}
try {
  const start = performance.now();
  const [packed] = JSON.parse(
    command("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", dir], root),
  );
  const files = packed.files.map((file) => file.path).sort();
  const allowed =
    /^(?:dist\/[a-z-]+\.(?:js|d\.ts)|bin\/tenant-contracts\.mjs|src\/local-psql\.mjs|examples\/(?:contract\.json|local-fixture\.mjs|node-isolation\.test\.mjs)|docs\/(?:api\.md|agent-usage\.md|m3-adapters-cli\.md|http-adapter\.md|reporting\.md|report-v1\.schema\.json|ecosystem\.md|integration-examples\.md|installation\.md|quality-gates\.md|benchmarks\.md)|(?:README\.md|CHANGELOG\.md|LICENSE|SECURITY\.md|CONTRIBUTING\.md|DISCLOSURE|package\.json))$/;
  assert.ok(
    files.every((file) => allowed.test(file)),
    "Unexpected tarball content.",
  );
  for (const required of [
    "dist/index.js",
    "dist/index.d.ts",
    "bin/tenant-contracts.mjs",
    "examples/local-fixture.mjs",
    "examples/node-isolation.test.mjs",
    "src/local-psql.mjs",
    "docs/api.md",
    "docs/agent-usage.md",
    "docs/integration-examples.md",
    "docs/installation.md",
    "docs/report-v1.schema.json",
    "LICENSE",
    "DISCLOSURE",
    "CHANGELOG.md",
    "README.md",
  ]) {
    assert.ok(files.includes(required), "Missing package member: " + required);
  }
  const tarball = join(dir, packed.filename);
  const packageMs = performance.now() - start;
  await writeFile(join(dir, "package.json"), JSON.stringify({ private: true, type: "module" }));
  const installStart = performance.now();
  command(
    "npm",
    ["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", tarball],
    dir,
  );
  const installMs = performance.now() - installStart;
  const modules = await readdir(join(dir, "node_modules"));
  assert.deepEqual(modules.filter((name) => !name.startsWith(".")).sort(), ["tenant-contracts"]);
  const installed = join(dir, "node_modules", "tenant-contracts");
  const manifest = JSON.parse(await readFile(join(installed, "package.json"), "utf8"));
  assert.equal(manifest.private, false);
  assert.equal(manifest.name, "tenant-contracts");
  const sourceManifest = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  assert.equal(manifest.version, sourceManifest.version);
  const readme = await readFile(join(installed, "README.md"), "utf8");
  assert.ok(readme.includes(`Documentation version: ${manifest.version}.`));
  assert.ok(readme.includes(`npm install tenant-contracts@${manifest.version} --ignore-scripts`));
  assert.ok(
    readme
      .split("\n")
      .some(
        (line) =>
          line ===
          "[Documentation website](https://halil-yesilyurt.github.io/tenant-contracts/) — overview, quickstart, evidence and security scope.",
      ),
  );
  assert.ok(!readme.includes("(unreleased)"));
  assert.equal(manifest.contentPolicy.class, "dual-use");
  assert.equal(manifest.publishConfig.registry, "https://registry.npmjs.org/");
  assert.equal(manifest.publishConfig.tag, "next");
  assert.equal(manifest.publishConfig.access, "public");
  for (const hook of [
    "preinstall",
    "install",
    "postinstall",
    "prepare",
    "prepack",
    "postpack",
    "prepublish",
    "prepublishOnly",
    "publish",
    "postpublish",
  ]) {
    assert.equal(manifest.scripts?.[hook], undefined);
  }
  for (const field of [
    "dependencies",
    "optionalDependencies",
    "peerDependencies",
    "bundledDependencies",
    "bundleDependencies",
  ]) {
    assert.equal(Object.keys(manifest[field] ?? {}).length, 0);
  }
  assert.equal(Object.keys(manifest.dependencies ?? {}).length, 0);
  const consumer = `import { compileContract, evaluateDeclaration, createReport, formatReport, exitCode } from "tenant-contracts";
import type { ContractDeclaration, Observation, ReportV1 } from "tenant-contracts";
const declaration: ContractDeclaration = {tenants:["a"],actors:[{id:"a",tenant:"a",role:"member"}],resources:[{id:"r",tenant:"a"}],expectations:[{id:"own",actor:"a",resource:"r",expected:"allow"}]};
const observations: Observation[] = compileContract(declaration).cases.flatMap(item => (["postgres","http"] as const).map(layer => ({caseId:item.id,layer,evidence:{kind:"observed",access:"allow",identityVerified:true,fixtureVerified:true,positiveControlPassed:true}})));
const evaluation = evaluateDeclaration(declaration,observations,"succeeded");
const report: ReportV1 = createReport(evaluation);
if (report.schemaVersion !== 1 || exitCode(evaluation) !== 0 || !formatReport(evaluation,"junit").includes('errors="0"')) throw new Error("Consumer failed.");
`;
  await writeFile(join(dir, "consumer.ts"), consumer);
  command(
    process.execPath,
    [
      resolve(root, "node_modules/typescript/bin/tsc"),
      "--strict",
      "--module",
      "NodeNext",
      "--target",
      "ES2023",
      "--outDir",
      "out",
      "consumer.ts",
    ],
    dir,
  );
  command(process.execPath, ["out/consumer.js"], dir);
  const cli = join(dir, "node_modules", ".bin", "tenant-contracts");
  assert.equal(command(cli, ["--version"], dir).trim(), manifest.version);
  const declaration = command(cli, ["init"], dir);
  await writeFile(join(dir, "contract.json"), declaration);
  assert.equal(JSON.parse(command(cli, ["validate", "contract.json"], dir)).complete, true);
  const result = JSON.parse(
    command(
      cli,
      [
        "run",
        "contract.json",
        "--trusted-fixture",
        join(installed, "examples/local-fixture.mjs"),
        "--json",
      ],
      dir,
    ),
  );
  assert.equal(result.schemaVersion, 1);
  assert.equal(result.summary.status, "PASS");
  assert.equal(result.summary.counts.PASS, 8);
  assert.equal(result.summary.cleanup, "succeeded");
  // Run the distributed Node test against the clean installed artifact.
  command(process.execPath, ["--test", join(installed, "examples/node-isolation.test.mjs")], dir);
  // Exercise the installed CLI, not the source-tree executable, against owned faults.
  const liveModes = [];
  for (const [mode, code, status, cleanup] of [
    ["database-regression", 1, "FAIL", "succeeded"],
    ["http-regression", 1, "FAIL", "succeeded"],
    ["missing-resource", 2, "INCONCLUSIVE", "succeeded"],
    ["http-authentication", 3, "ERROR", "succeeded"],
    ["cleanup-failure", 3, "ERROR", "failed"],
  ]) {
    const fixture = join(dir, "fault-fixture.mjs");
    await writeFile(
      fixture,
      'import { createFixture as owned } from "./node_modules/tenant-contracts/examples/local-fixture.mjs";\n' +
        "export const createFixture = () => owned(" +
        JSON.stringify(mode) +
        ");\n",
    );
    const faultStart = performance.now();
    const report = JSON.parse(
      command(cli, ["run", "contract.json", "--trusted-fixture", fixture, "--json"], dir, code),
    );
    assert.equal(report.summary.status, status);
    assert.equal(report.summary.cleanup, cleanup);
    const cross = report.cases.find((item) => item.caseId === "cross-a-b");
    if (mode === "database-regression" || mode === "http-regression") {
      const layer = mode === "database-regression" ? "postgres" : "http";
      assert.equal(cross[layer].status, "FAIL");
      assert.equal(cross.accessDisagreement, true);
    }
    if (mode === "missing-resource") {
      assert.equal(cross.postgres.reason, "fixture-unverified");
      assert.equal(cross.http.reason, "fixture-unverified");
      assert.equal(cross.postgres.observed, null);
      assert.equal(cross.http.observed, null);
    }
    if (mode === "http-authentication") {
      const target = report.cases.find((item) => item.caseId === "cross-b-a");
      assert.equal(target.http.reason, "identity-unverified");
      assert.equal(target.http.observed, null);
    }
    if (mode === "cleanup-failure") {
      assert.equal(report.summary.counts.PASS, 8);
    }
    liveModes.push({ mode, code, status, cleanup, elapsedMs: performance.now() - faultStart });
  }
  assert.match(command(cli, ["--help"], dir), /^Tenant Contracts — experimental preview\n/);
  assert.match(command(cli, ["--help"], dir), /--trusted-fixture/);
  await writeFile(join(dir, "invalid.json"), "{}");
  command(cli, ["validate", "invalid.json"], dir, 4);
  // Offline evidence explicitly exercises formatting; it is not live adapter evidence.
  const observations = compileContract(JSON.parse(declaration)).cases.flatMap((item) =>
    ["postgres", "http"].map((layer) => ({
      caseId: item.id,
      layer,
      evidence: {
        kind: "observed",
        access: item.expected,
        identityVerified: true,
        fixtureVerified: true,
        positiveControlPassed: true,
      },
    })),
  );
  await writeFile(
    join(dir, "evidence.json"),
    JSON.stringify({ observations, cleanup: "succeeded" }),
  );
  const terminal = command(cli, ["evaluate", "contract.json", "evidence.json"], dir);
  assert.match(terminal, /^PASS \| declared coverage 4\/4/);
  assert.match(terminal, /Cleanup: succeeded/);
  const junit = command(cli, ["evaluate", "contract.json", "evidence.json", "--junit"], dir);
  assert.match(junit, /tests="9" failures="0" errors="0" skipped="0"/);
  const hash = createHash("sha256")
    .update(await readFile(tarball))
    .digest("hex");
  process.stdout.write(
    JSON.stringify(
      {
        package: manifest.name,
        version: manifest.version,
        private: manifest.private,
        runtimeDependencies: 0,
        files,
        packedBytes: packed.size,
        unpackedBytes: packed.unpackedSize,
        sha256: hash,
        packageMs,
        installMs,
        cleanConsumer: "PASS",
        installedCli: "PASS",
        installedNodeExample: "PASS",
        liveObservations: 8,
        installedFaultModes: liveModes,
        installedOfflineFormats: "PASS",
        installedInvalidInput: "PASS",
        cleanup: "succeeded",
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}
