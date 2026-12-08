// Independent shared table-driven evaluator for the controlled benchmark.
// It consumes the same trusted facts, not candidate classifications.
export function ordinary(rows, observations, cleanup) {
  const matrix = new Map();
  for (const observation of observations) {
    const key = observation.caseId + ":" + observation.layer;
    if (matrix.has(key)) throw new Error("Duplicate evidence.");
    matrix.set(key, observation.evidence);
  }
  if (matrix.size !== rows.length * 2) throw new Error("Incomplete evidence.");
  const results = [];
  for (const layer of ["postgres", "http"]) {
    const actors = new Set();
    const resources = new Set();
    const positive = (row) => row.expected === "allow" && row.actorTenant === row.resourceTenant;
    for (const row of rows) {
      const fact = matrix.get(row.id + ":" + layer);
      if (
        positive(row) &&
        fact?.kind === "observed" &&
        fact.identityVerified === true &&
        fact.fixtureVerified === true &&
        fact.access === "allow"
      ) {
        actors.add(row.actor);
        resources.add(row.resource);
      }
    }
    for (const row of rows) {
      const fact = matrix.get(row.id + ":" + layer);
      if (!fact) throw new Error("Missing evidence.");
      let status,
        reason,
        observed = null;
      if (fact.kind === "error") {
        status = "ERROR";
        reason = "adapter-error";
      } else if (fact.kind === "missing-fixture") {
        status = "INCONCLUSIVE";
        reason = "fixture-unverified";
      } else if (fact.kind === "unsupported") {
        status = "INCONCLUSIVE";
        reason = "unsupported-observation";
      } else if (
        fact.kind !== "observed" ||
        typeof fact.identityVerified !== "boolean" ||
        typeof fact.fixtureVerified !== "boolean" ||
        typeof fact.positiveControlPassed !== "boolean" ||
        (!["allow", "deny"].includes(fact.access) &&
          !(fact.access === null && !fact.identityVerified))
      ) {
        status = "ERROR";
        reason = "invalid-evidence";
      } else if (!fact.identityVerified) {
        status = "ERROR";
        reason = "identity-unverified";
      } else if (!fact.fixtureVerified) {
        status = "INCONCLUSIVE";
        reason = "fixture-unverified";
      } else if (
        !positive(row) &&
        !(fact.positiveControlPassed && actors.has(row.actor) && resources.has(row.resource))
      ) {
        status = "INCONCLUSIVE";
        reason = "positive-control-failed";
      } else {
        observed = fact.access;
        status = observed === row.expected ? "PASS" : "FAIL";
        reason = status === "PASS" ? "expectation-matched" : "expectation-violated";
      }
      results.push({ caseId: row.id, layer, expected: row.expected, observed, status, reason });
    }
  }
  const counts = { PASS: 0, FAIL: 0, INCONCLUSIVE: 0, ERROR: 0 };
  for (const row of results) counts[row.status] += 1;
  const status =
    cleanup !== "succeeded" || counts.ERROR
      ? "ERROR"
      : counts.FAIL
        ? "FAIL"
        : counts.INCONCLUSIVE
          ? "INCONCLUSIVE"
          : "PASS";
  const byKey = new Map(results.map((item) => [item.caseId + ":" + item.layer, item]));
  const cases = rows.map((row) => {
    const postgres = byKey.get(row.id + ":postgres");
    const http = byKey.get(row.id + ":http");
    return {
      caseId: row.id,
      expected: row.expected,
      postgres,
      http,
      statusDisagreement: postgres.status !== http.status,
      accessDisagreement:
        postgres.observed !== null && http.observed !== null && postgres.observed !== http.observed,
    };
  });
  return { cases, summary: { status, counts, cleanup } };
}
