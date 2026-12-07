import { performance } from "node:perf_hooks";
import process from "node:process";
import { compileContract, evaluateContract } from "../dist/index.js";

const sizes = [2, 8, 16];
for (const size of sizes) {
  const tenants = Array.from({ length: size }, (_, index) => "t-" + index);
  const actors = tenants.map((tenant) => ({ id: "a-" + tenant, tenant, role: "member" }));
  const resources = tenants.map((tenant) => ({ id: "r-" + tenant, tenant }));
  const expectations = actors.flatMap((actor) =>
    resources.map((resource) => ({
      id: actor.id + "-" + resource.id,
      actor: actor.id,
      resource: resource.id,
      expected: actor.tenant === resource.tenant ? "allow" : "deny",
    })),
  );
  const declaration = { tenants, actors, resources, expectations };
  const times = [];
  for (let iteration = 0; iteration < 12; iteration += 1) {
    const start = performance.now();
    const { cases, coverage } = compileContract(declaration);
    const observations = cases.flatMap((item) =>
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
    const result = evaluateContract(cases, observations, "succeeded");
    if (result.summary.status !== "PASS" || !coverage.complete) {
      throw new Error("Profile evidence diverged.");
    }
    times.push(performance.now() - start);
  }
  const warm = times.slice(2).sort((a, b) => a - b);
  process.stdout.write(
    JSON.stringify({
      cases: expectations.length,
      firstMs: times[0],
      warmMedianMs: (warm[4] + warm[5]) / 2,
      warmMaxMs: warm[9],
      processPeakRssKiB: process.resourceUsage().maxRSS,
      heapUsedBytes: process.memoryUsage().heapUsed,
      scope: "in-process synthetic declaration, observation allocation and evaluation; no I/O",
    }) + "\n",
  );
}
