export type CaseStatus = "PASS" | "FAIL" | "INCONCLUSIVE" | "ERROR";
export type CleanupStatus = "succeeded" | "failed" | "not-verified";

export interface RunSummary {
  readonly status: CaseStatus;
  readonly counts: Readonly<Record<CaseStatus, number>>;
  readonly cleanup: CleanupStatus;
}

/**
 * Aggregate already classified observations. This does not validate an adapter's
 * evidence, identity or fixtures; those are separate responsibilities.
 */
export function summarizeRun(
  results: readonly CaseStatus[],
  cleanup: CleanupStatus,
): RunSummary {
  const counts: Record<CaseStatus, number> = {
    PASS: 0,
    FAIL: 0,
    INCONCLUSIVE: 0,
    ERROR: 0,
  };

  for (const result of results) {
    switch (result) {
      case "PASS":
      case "FAIL":
      case "INCONCLUSIVE":
      case "ERROR":
        counts[result] += 1;
        break;
      default:
        throw new TypeError("Unrecognized case status.");
    }
  }

  let status: CaseStatus = "PASS";
  if (cleanup !== "succeeded" || counts.ERROR > 0) {
    status = "ERROR";
  } else if (counts.FAIL > 0) {
    status = "FAIL";
  } else if (results.length === 0 || counts.INCONCLUSIVE > 0) {
    status = "INCONCLUSIVE";
  }

  return { status, counts, cleanup };
}
