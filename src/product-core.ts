import { classifyEvidence, validateContract } from "./contract.js";
import type { CaseResult, Evidence as PrototypeEvidence, Layer, ReadCase } from "./contract.js";
import { reportEvidence } from "./evidence-report.js";
import { summarizeRun } from "./run-summary.js";
import type { CleanupStatus, RunSummary } from "./run-summary.js";

export type ContractErrorCode =
  "INVALID_CONTRACT" | "INVALID_MATRIX" | "INVALID_CLEANUP" | "INVALID_DECLARATION";

const messages: Record<ContractErrorCode, string> = {
  INVALID_CONTRACT: "Invalid read contract.",
  INVALID_DECLARATION: "Invalid contract declaration.",
  INVALID_MATRIX: "Invalid or incomplete evidence matrix.",
  INVALID_CLEANUP: "Invalid cleanup status.",
};

export class ContractError extends TypeError {
  readonly code: ContractErrorCode;

  constructor(code: ContractErrorCode) {
    super(messages[code]);
    this.name = "ContractError";
    this.code = code;
  }
}

// A producer that cannot verify identity may have no meaningful access value.
export type Evidence =
  | PrototypeEvidence
  | {
      readonly kind: "observed";
      readonly access: null;
      readonly identityVerified: false;
      readonly fixtureVerified: boolean;
      readonly positiveControlPassed: boolean;
    };

export interface Observation {
  readonly caseId: string;
  readonly layer: Layer;
  readonly evidence: Evidence;
}

export interface CaseReport {
  readonly caseId: string;
  readonly expected: ReadCase["expected"];
  readonly postgres: CaseResult;
  readonly http: CaseResult;
  readonly statusDisagreement: boolean;
  readonly accessDisagreement: boolean;
}

export interface Evaluation {
  readonly cases: readonly CaseReport[];
  readonly summary: RunSummary;
}

// Snapshot only own data properties; inherited values and accessors are not evidence.
export function own(input: unknown, key: string): unknown {
  if (typeof input !== "object" || input === null) {
    return undefined;
  }
  const descriptor = Object.getOwnPropertyDescriptor(input, key);
  return descriptor && "value" in descriptor ? descriptor.value : undefined;
}

export function array(input: unknown, max: number, code: ContractErrorCode): unknown[] {
  if (!Array.isArray(input) || input.length > max) {
    throw new ContractError(code);
  }
  const entries: unknown[] = [];
  const length = input.length;
  for (let index = 0; index < length; index += 1) {
    entries.push(own(input, String(index)));
  }
  return entries;
}

/** Validate and snapshot a read-only contract without performing target I/O. */
export function defineContract(input: unknown): readonly ReadCase[] {
  try {
    const entries = array(input, 256, "INVALID_CONTRACT").map((entry) => {
      if (Array.isArray(entry)) {
        throw new ContractError("INVALID_CONTRACT");
      }
      return {
        id: own(entry, "id"),
        actor: own(entry, "actor"),
        actorTenant: own(entry, "actorTenant"),
        resource: own(entry, "resource"),
        resourceTenant: own(entry, "resourceTenant"),
        action: own(entry, "action"),
        expected: own(entry, "expected"),
      };
    });
    const contract = validateContract(entries);
    const pairs = new Set<string>();
    for (const item of contract) {
      const pair = `${item.actor}:${item.resource}`;
      if (pairs.has(pair)) {
        throw new ContractError("INVALID_CONTRACT");
      }
      pairs.add(pair);
    }
    return contract;
  } catch {
    throw new ContractError("INVALID_CONTRACT");
  }
}

function normalize(input: unknown): Evidence | null {
  if (Array.isArray(input)) {
    return null;
  }
  const kind = own(input, "kind");
  if (kind === "error" || kind === "unsupported" || kind === "missing-fixture") {
    return { kind };
  }
  const access = own(input, "access");
  const identityVerified = own(input, "identityVerified");
  const fixtureVerified = own(input, "fixtureVerified");
  const positiveControlPassed = own(input, "positiveControlPassed");
  if (
    kind !== "observed" ||
    typeof identityVerified !== "boolean" ||
    typeof fixtureVerified !== "boolean" ||
    typeof positiveControlPassed !== "boolean"
  ) {
    return null;
  }
  if (access === "allow" || access === "deny") {
    return { kind, access, identityVerified, fixtureVerified, positiveControlPassed };
  }
  if (access === null && !identityVerified) {
    return { kind, access, identityVerified, fixtureVerified, positiveControlPassed };
  }
  return null;
}

function positive(item: ReadCase): boolean {
  return item.expected === "allow" && item.actorTenant === item.resourceTenant;
}

/**
 * Evaluate explicit observations from trusted producers, not preclassified statuses.
 * This does not authenticate a producer or perform I/O; cleanup must be verified by the caller.
 */
export function evaluateContract(
  input: readonly ReadCase[],
  observations: readonly Observation[],
  cleanup: CleanupStatus,
): Evaluation {
  const contract = defineContract(input);
  if (cleanup !== "succeeded" && cleanup !== "failed" && cleanup !== "not-verified") {
    throw new ContractError("INVALID_CLEANUP");
  }

  const ids = new Set(contract.map((item) => item.id));
  const matrix = new Map<string, Evidence | null>();
  try {
    const entries = array(observations, contract.length * 2, "INVALID_MATRIX");
    for (const entry of entries) {
      if (Array.isArray(entry)) {
        throw new ContractError("INVALID_MATRIX");
      }
      const id = own(entry, "caseId");
      const layer = own(entry, "layer");
      if (typeof id !== "string" || !ids.has(id) || (layer !== "postgres" && layer !== "http")) {
        throw new ContractError("INVALID_MATRIX");
      }
      const key = `${id}:${layer}`;
      if (matrix.has(key)) {
        throw new ContractError("INVALID_MATRIX");
      }
      matrix.set(key, normalize(own(entry, "evidence")));
    }
    if (matrix.size !== contract.length * 2) {
      throw new ContractError("INVALID_MATRIX");
    }
  } catch {
    throw new ContractError("INVALID_MATRIX");
  }

  const results: CaseResult[] = [];
  const layers = ["postgres", "http"] as const;
  for (const layer of layers) {
    const actors = new Set<string>();
    const resources = new Set<string>();
    for (const item of contract) {
      if (positive(item)) {
        const evidence = matrix.get(`${item.id}:${layer}`);
        if (classifyEvidence(item, layer, evidence).status === "PASS") {
          actors.add(item.actor);
          resources.add(item.resource);
        }
      }
    }
    for (const item of contract) {
      const evidence = matrix.get(`${item.id}:${layer}`);
      const checked =
        evidence?.kind === "observed" && !positive(item)
          ? {
              ...evidence,
              positiveControlPassed:
                evidence.positiveControlPassed &&
                actors.has(item.actor) &&
                resources.has(item.resource),
            }
          : evidence;
      results.push(Object.freeze(classifyEvidence(item, layer, checked)));
    }
  }

  const cases = reportEvidence(contract, results).map((item) =>
    Object.freeze({
      ...item,
      postgres: Object.freeze(item.postgres),
      http: Object.freeze(item.http),
    }),
  );
  const summary = summarizeRun(
    results.map((item) => item.status),
    cleanup,
  );
  return Object.freeze({
    cases: Object.freeze(cases),
    summary: Object.freeze({ ...summary, counts: Object.freeze(summary.counts) }),
  });
}
