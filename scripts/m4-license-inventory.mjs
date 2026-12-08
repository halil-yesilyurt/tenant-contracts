import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import process from "node:process";

const root = process.argv[2] ?? ".";
const lock = JSON.parse(await readFile(resolve(root, "package-lock.json"), "utf8"));
const results = [];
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
    if (error.code !== "ENOENT" || !entry.optional) throw error;
    results.push({
      path,
      version: entry.version,
      status: "optional-not-installed",
      lockLicense: entry.license ?? null,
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
