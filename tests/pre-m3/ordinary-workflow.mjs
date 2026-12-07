import assert from "node:assert/strict";
import { layers, own, observations, controlPassed, verifyInput } from "./study-common.mjs";

function ordinaryClassify(item, layer, value, passed) {
  let status;
  let reason;
  let observed = null;
  if (value.kind === "error") {
    [status, reason] = ["ERROR", "adapter-error"];
  } else if (value.kind === "missing-fixture") {
    [status, reason] = ["INCONCLUSIVE", "fixture-unverified"];
  } else if (value.kind === "unsupported") {
    [status, reason] = ["INCONCLUSIVE", "unsupported-observation"];
  } else if (value.kind !== "observed") {
    [status, reason] = ["ERROR", "invalid-evidence"];
  } else if (value.identityVerified !== true) {
    [status, reason] = ["ERROR", "identity-unverified"];
  } else if (!["allow", "deny"].includes(value.access)) {
    [status, reason] = ["ERROR", "invalid-evidence"];
  } else if (value.fixtureVerified !== true) {
    [status, reason] = ["INCONCLUSIVE", "fixture-unverified"];
  } else if (!passed && !own(item)) {
    [status, reason] = ["INCONCLUSIVE", "positive-control-failed"];
  } else {
    observed = value.access;
    try {
      assert.equal(observed, item.expected);
      [status, reason] = ["PASS", "expectation-matched"];
    } catch {
      [status, reason] = ["FAIL", "expectation-violated"];
    }
  }
  return { caseId: item.id, layer, expected: item.expected, observed, status, reason };
}

function ordinaryReport(cases, results) {
  if (results.length !== cases.length * layers.length) {
    throw new TypeError("Incomplete ordinary report.");
  }
  return [...cases]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((item) => {
      const pair = layers.map((layer) => {
        const entries = results.filter((row) => row.caseId === item.id && row.layer === layer);
        if (entries.length !== 1 || entries[0].expected !== item.expected) {
          throw new TypeError("Invalid ordinary report.");
        }
        return entries[0];
      });
      const [postgres, http] = pair;
      return {
        caseId: item.id,
        expected: item.expected,
        postgres,
        http,
        statusDisagreement: postgres.status !== http.status,
        accessDisagreement:
          postgres.observed !== null &&
          http.observed !== null &&
          postgres.observed !== http.observed,
      };
    });
}

export function executeOrdinary(fixture, cases) {
  verifyInput(fixture, cases);
  const results = layers.flatMap((layer) => {
    const observed = observations(fixture, cases, layer);
    return cases.map((item) =>
      ordinaryClassify(item, layer, observed.get(item.id), controlPassed(cases, observed, item)),
    );
  });
  const report = ordinaryReport(cases, results);
  const statuses = results.map((item) => item.status);
  const overall =
    fixture.cleanup !== "succeeded" || statuses.includes("ERROR")
      ? "ERROR"
      : statuses.includes("FAIL")
        ? "FAIL"
        : statuses.includes("INCONCLUSIVE")
          ? "INCONCLUSIVE"
          : "PASS";
  return { report, overall };
}
