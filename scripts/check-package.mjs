import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import { performance } from "node:perf_hooks";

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
    /^(?:dist\/[a-z-]+\.(?:js|d\.ts)|bin\/tenant-contracts\.mjs|src\/local-psql\.mjs|examples\/(?:contract\.json|local-fixture\.mjs)|docs\/(?:api\.md|m3-adapters-cli\.md|http-adapter\.md|reporting\.md|report-v1\.schema\.json|ecosystem\.md|installation\.md|quality-gates\.md|benchmarks\.md)|(?:README\.md|CHANGELOG\.md|LICENSE|SECURITY\.md|CONTRIBUTING\.md|DISCLOSURE|package\.json))$/;
  assert.ok(
    files.every((file) => allowed.test(file)),
    "Unexpected tarball content.",
  );
  for (const required of [
    "dist/index.js",
    "dist/index.d.ts",
    "bin/tenant-contracts.mjs",
    "examples/local-fixture.mjs",
    "src/local-psql.mjs",
    "docs/api.md",
    "docs/installation.md",
    "docs/report-v1.schema.json",
    "LICENSE",
    "DISCLOSURE",
    "CHANGELOG.md",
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
  assert.equal(manifest.private, true);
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
  const hash = createHash("sha256")
    .update(await readFile(tarball))
    .digest("hex");
  process.stdout.write(
    JSON.stringify(
      {
        package: manifest.name,
        version: manifest.version,
        private: true,
        runtimeDependencies: 0,
        files,
        packedBytes: packed.size,
        unpackedBytes: packed.unpackedSize,
        sha256: hash,
        packageMs,
        installMs,
        cleanConsumer: "PASS",
        installedCli: "PASS",
        liveObservations: 8,
        cleanup: "succeeded",
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}
