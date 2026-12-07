import type { CaseResult, Layer, ReadCase } from "./contract.js";

interface CaseEvidence {
  readonly caseId: string;
  readonly expected: ReadCase["expected"];
  readonly postgres: CaseResult;
  readonly http: CaseResult;
  readonly statusDisagreement: boolean;
  readonly accessDisagreement: boolean;
}

const layers: readonly Layer[] = ["postgres", "http"];

/** Internal prototype report; cleanup and overall status are separate gates. */
export function reportEvidence(
  contract: readonly ReadCase[],
  results: readonly CaseResult[],
): readonly CaseEvidence[] {
  if (contract.length === 0 || results.length !== contract.length * layers.length) {
    throw new TypeError("Incomplete evidence matrix.");
  }
  const expected = new Map(contract.map((item) => [item.id, item.expected]));
  if (expected.size !== contract.length) {
    throw new TypeError("Duplicate contract case.");
  }
  const byCase = new Map<string, Map<Layer, CaseResult>>();
  for (const item of results) {
    if (expected.get(item.caseId) !== item.expected || !layers.includes(item.layer)) {
      throw new TypeError("Unexpected evidence case, layer or expectation.");
    }
    const entries = byCase.get(item.caseId) ?? new Map<Layer, CaseResult>();
    if (entries.has(item.layer)) {
      throw new TypeError("Duplicate layer evidence.");
    }
    entries.set(item.layer, {
      caseId: item.caseId,
      layer: item.layer,
      expected: item.expected,
      observed: item.observed,
      status: item.status,
      reason: item.reason,
    });
    byCase.set(item.caseId, entries);
  }

  return [...expected.keys()].sort().map((caseId) => {
    const entries = byCase.get(caseId);
    const postgres = entries?.get("postgres");
    const http = entries?.get("http");
    if (!postgres || !http) {
      throw new TypeError("Incomplete evidence matrix.");
    }
    return {
      caseId,
      expected: postgres.expected,
      postgres,
      http,
      statusDisagreement: postgres.status !== http.status,
      accessDisagreement:
        postgres.observed !== null && http.observed !== null && postgres.observed !== http.observed,
    };
  });
}
