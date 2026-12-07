import type { CaseStatus } from "./run-summary.js";

export type Access = "allow" | "deny";
export type Layer = "postgres" | "http";

export interface ReadCase {
  readonly id: string;
  readonly actor: string;
  readonly actorTenant: string;
  readonly resource: string;
  readonly resourceTenant: string;
  readonly action: "read";
  readonly expected: Access;
}

function isPositive(item: ReadCase): boolean {
  return item.expected === "allow" && item.actorTenant === item.resourceTenant;
}

function isAccess(value: unknown): value is Access {
  return value === "allow" || value === "deny";
}

const fields = ["id", "actor", "actorTenant", "resource", "resourceTenant"] as const;

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validate synthetic case definitions before adapters can access a target. */
export function validateContract(input: unknown): readonly ReadCase[] {
  if (!Array.isArray(input) || input.length === 0 || input.length > 256) {
    throw new TypeError("A contract must contain between 1 and 256 cases.");
  }

  const ids = new Set<string>();
  const actors = new Map<string, string>();
  const resources = new Map<string, string>();
  const cases: ReadCase[] = [];

  function remember(map: Map<string, string>, id: string, tenant: string): void {
    const existing = map.get(id);
    if (existing !== undefined && existing !== tenant) {
      throw new TypeError("Conflicting tenant ownership in contract.");
    }
    map.set(id, tenant);
  }

  for (const entry of input as unknown[]) {
    if (!isRecord(entry) || !fields.every((field) => isIdentifier(entry[field]))) {
      throw new TypeError("Invalid contract identifiers.");
    }
    if (entry.action !== "read" || (entry.expected !== "allow" && entry.expected !== "deny")) {
      throw new TypeError("Unsupported contract action or expectation.");
    }

    const item: ReadCase = {
      id: entry.id as string,
      actor: entry.actor as string,
      actorTenant: entry.actorTenant as string,
      resource: entry.resource as string,
      resourceTenant: entry.resourceTenant as string,
      action: "read",
      expected: entry.expected,
    };

    if (ids.has(item.id)) {
      throw new TypeError("Duplicate contract case identifier.");
    }
    ids.add(item.id);
    remember(actors, item.actor, item.actorTenant);
    remember(resources, item.resource, item.resourceTenant);
    cases.push(Object.freeze(item));
  }

  // An own-tenant positive case must exist for every actor and resource.
  // The adapters must independently verify that these controls actually pass.
  const positives = cases.filter(isPositive);
  const positiveActors = new Set(positives.map((item) => item.actor));
  const positiveResources = new Set(positives.map((item) => item.resource));
  for (const item of cases) {
    if (!positiveActors.has(item.actor) || !positiveResources.has(item.resource)) {
      throw new TypeError("Missing own-tenant positive control.");
    }
  }

  return Object.freeze(cases.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
}

export type Evidence =
  | {
      readonly kind: "observed";
      readonly access: Access;
      readonly identityVerified: boolean;
      readonly fixtureVerified: boolean;
      readonly positiveControlPassed: boolean;
    }
  | { readonly kind: "error" }
  | { readonly kind: "unsupported" }
  | { readonly kind: "missing-fixture" };

export type Reason =
  | "expectation-matched"
  | "expectation-violated"
  | "identity-unverified"
  | "fixture-unverified"
  | "positive-control-failed"
  | "adapter-error"
  | "unsupported-observation"
  | "invalid-evidence";

export interface CaseResult {
  readonly caseId: string;
  readonly layer: Layer;
  readonly expected: Access;
  readonly observed: Access | null;
  readonly status: CaseStatus;
  readonly reason: Reason;
}

/** Classify bounded observations without exposing raw adapter output. */
export function classifyEvidence(item: ReadCase, layer: Layer, evidence: unknown): CaseResult {
  function result(status: CaseStatus, reason: Reason, observed: Access | null = null): CaseResult {
    return { caseId: item.id, layer, expected: item.expected, observed, status, reason };
  }

  if (!isRecord(evidence)) {
    return result("ERROR", "invalid-evidence");
  }
  if (evidence.kind === "error") {
    return result("ERROR", "adapter-error");
  }
  if (evidence.kind === "unsupported") {
    return result("INCONCLUSIVE", "unsupported-observation");
  }
  if (evidence.kind === "missing-fixture") {
    return result("INCONCLUSIVE", "fixture-unverified");
  }
  if (evidence.kind !== "observed") {
    return result("ERROR", "invalid-evidence");
  }
  if (evidence.identityVerified !== true) {
    return result("ERROR", "identity-unverified");
  }
  if (!isAccess(evidence.access)) {
    return result("ERROR", "invalid-evidence");
  }
  if (evidence.fixtureVerified !== true) {
    return result("INCONCLUSIVE", "fixture-unverified");
  }
  // An own-tenant allow case is itself a positive control; a verified denial
  // of that case is a failure, not inconclusive evidence.
  if (evidence.positiveControlPassed !== true && !isPositive(item)) {
    return result("INCONCLUSIVE", "positive-control-failed");
  }
  return evidence.access === item.expected
    ? result("PASS", "expectation-matched", evidence.access)
    : result("FAIL", "expectation-violated", evidence.access);
}
