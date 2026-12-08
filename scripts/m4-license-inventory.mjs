import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import process from "node:process";

const root = process.argv[2] ?? ".";
const lock = JSON.parse(await readFile(resolve(root, "package-lock.json"), "utf8"));
const results = [];
const entries = Object.values(lock.packages);

function optionalPeerOnly(path) {
  // Only classify a root-level peer as optional when no locked package needs it
  // as an ordinary or required peer dependency. Never suppress missing required packages.
  const name = path.slice("node_modules/".length);
  return (
    !name.includes("/node_modules/") &&
    entries.some((item) => item.peerDependenciesMeta?.[name]?.optional === true) &&
    entries.every(
      (item) =>
        !item.dependencies?.[name] &&
        !item.devDependencies?.[name] &&
        (!item.peerDependencies?.[name] || item.peerDependenciesMeta?.[name]?.optional === true),
    )
  );
}

async function registryLicense(path, version) {
  const name = path.split("node_modules/").at(-1);
  assert.match(name, /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/);
  const url =
    "https://registry.npmjs.org/" +
    globalThis.encodeURIComponent(name) +
    "/" +
    globalThis.encodeURIComponent(version);
  const response = await globalThis.fetch(url, {
    redirect: "error",
    signal: globalThis.AbortSignal.timeout(10000),
  });
  assert.equal(response.status, 200);
  const manifest = await response.json();
  assert.equal(manifest.name, name);
  assert.equal(manifest.version, version);
  return manifest.license ?? null;
}
for (const [path, entry] of Object.entries(lock.packages)) {
  if (!path) continue;
  assert.match(path, /^node_modules\//);
  assert.ok(!path.split("/").includes(".."));
  assert.match(entry.resolved, /^https:\/\/registry\.npmjs\.org\//);
  assert.match(entry.integrity, /^sha(512|1)-/);
  let manifest;
  try {
    manifest = JSON.parse(await readFile(resolve(root, path, "package.json"), "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT" || (!entry.optional && !optionalPeerOnly(path))) throw error;
    results.push({
      path,
      version: entry.version,
      status: entry.optional ? "optional-not-installed" : "optional-peer-not-installed",
      lockLicense: entry.license ?? null,
      registryLicense: entry.license ?? (await registryLicense(path, entry.version)),
    });
    continue;
  }
  assert.equal(manifest.version, entry.version);
  const files = await readdir(resolve(root, path));
  const licenseFiles = files.filter((name) =>
    /^(licen[cs]e|copying|notice)([._-].*)?$/i.test(name),
  );
  results.push({
    path,
    version: entry.version,
    status: "installed",
    license: manifest.license ?? null,
    licenseFiles,
    lockLicense: entry.license ?? null,
  });
}
process.stdout.write("M4_LICENSE_INVENTORY " + JSON.stringify({ entries: results }) + "\n");
