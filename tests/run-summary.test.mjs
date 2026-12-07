import assert from "node:assert/strict";
import test from "node:test";
import { summarizeRun } from "../dist/run-summary.js";

test("passes only a nonempty set of passing cases with successful cleanup", () => {
  assert.deepEqual(summarizeRun(["PASS", "PASS"], "succeeded"), {
    status: "PASS",
    counts: { PASS: 2, FAIL: 0, INCONCLUSIVE: 0, ERROR: 0 },
    cleanup: "succeeded",
  });
});

test("an empty run cannot pass", () => {
  assert.equal(summarizeRun([], "succeeded").status, "INCONCLUSIVE");
});

test("inconclusive evidence cannot pass", () => {
  assert.equal(summarizeRun(["PASS", "INCONCLUSIVE"], "succeeded").status, "INCONCLUSIVE");
});

test("a failed observation takes precedence over inconclusive evidence", () => {
  assert.equal(summarizeRun(["INCONCLUSIVE", "FAIL"], "succeeded").status, "FAIL");
});

test("runtime errors take precedence over failed observations", () => {
  assert.equal(summarizeRun(["FAIL", "ERROR"], "succeeded").status, "ERROR");
});

test("failed or unverified cleanup blocks a successful result", () => {
  for (const cleanup of ["failed", "not-verified"]) {
    assert.equal(summarizeRun(["PASS"], cleanup).status, "ERROR");
  }
});

test("invalid runtime status is rejected rather than counted as a pass", () => {
  assert.throws(() => summarizeRun(["UNKNOWN"], "succeeded"), TypeError);
});
