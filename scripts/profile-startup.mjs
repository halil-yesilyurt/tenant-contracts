import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new globalThis.URL("../bin/tenant-contracts.mjs", import.meta.url));
const contract = fileURLToPath(new globalThis.URL("../examples/contract.json", import.meta.url));
const samples = [];
for (let index = 0; index < 7; index += 1) {
  const start = performance.now();
  const result = spawnSync(process.execPath, [cli, "validate", contract], {
    encoding: "utf8",
    timeout: 10000,
  });
  if (result.status !== 0 || JSON.parse(result.stdout).complete !== true) {
    throw new Error("CLI startup profile failed.");
  }
  samples.push(performance.now() - start);
}
const sorted = [...samples].sort((a, b) => a - b);
process.stdout.write(
  JSON.stringify({
    freshProcessValidateMs: samples,
    medianMs: sorted[3],
    minMs: sorted[0],
    maxMs: sorted[6],
    scope:
      "fresh Node process per sample; includes module load, JSON validation and exit; OS caches not flushed",
  }) + "\n",
);
