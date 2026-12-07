import { array, ContractError, defineContract, evaluateContract, own } from "./product-core.js";
import type { Evaluation, Observation } from "./product-core.js";
import type { Access, ReadCase } from "./contract.js";
import type { CleanupStatus } from "./run-summary.js";

export interface ActorDeclaration {
  readonly id: string;
  readonly tenant: string;
  readonly role: string;
}

export interface ResourceDeclaration {
  readonly id: string;
  readonly tenant: string;
}

export interface ReadExpectation {
  readonly id: string;
  readonly actor: string;
  readonly resource: string;
  readonly expected: Access;
}

export interface ContractDeclaration {
  readonly tenants: readonly string[];
  readonly actors: readonly ActorDeclaration[];
  readonly resources: readonly ResourceDeclaration[];
  readonly expectations: readonly ReadExpectation[];
}

export interface CoverageGap {
  readonly actor: string;
  readonly resource: string;
}

export interface MatrixCoverage {
  readonly possiblePairs: number;
  readonly declaredPairs: number;
  readonly complete: boolean;
  readonly gaps: readonly CoverageGap[];
}

export interface CompiledContract {
  readonly tenants: readonly string[];
  readonly actors: readonly ActorDeclaration[];
  readonly resources: readonly ResourceDeclaration[];
  readonly cases: readonly ReadCase[];
  readonly coverage: MatrixCoverage;
}

export interface DeclarationEvaluation extends Evaluation {
  readonly coverage: MatrixCoverage;
}

// Only actual evaluations created from a validated immutable snapshot are reportable.
const provenance = new WeakMap<DeclarationEvaluation, CompiledContract>();

export function finishDeclaration(
  compiled: CompiledContract,
  evaluation: Evaluation,
): DeclarationEvaluation {
  const result = Object.freeze({ ...evaluation, coverage: compiled.coverage });
  provenance.set(result, compiled);
  return result;
}

export function reportSource(result: DeclarationEvaluation): CompiledContract {
  const source = provenance.get(result);
  if (!source) {
    throw new TypeError("Report requires an original declaration evaluation.");
  }
  return source;
}

const maxEntries = 256;
const maxPairs = 4096;

function invalid(): never {
  throw new ContractError("INVALID_DECLARATION");
}

function fields(input: unknown, keys: readonly string[]): void {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input) ||
    Reflect.ownKeys(input).length !== keys.length ||
    keys.some((key) => own(input, key) === undefined)
  ) {
    invalid();
  }
}

function identifier(value: unknown): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value)) {
    return invalid();
  }
  return value;
}

function entries(input: unknown): unknown[] {
  const values = array(input, maxEntries, "INVALID_DECLARATION");
  return values.length === 0 ? invalid() : values;
}

function byId<T extends { readonly id: string }>(a: T, b: T): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function index<T extends { readonly id: string }>(items: readonly T[]): Map<string, T> {
  const result = new Map<string, T>();
  for (const item of items) {
    if (result.has(item.id)) {
      invalid();
    }
    result.set(item.id, item);
  }
  return result;
}

/** Compile explicit read expectations; roles and omitted pairs never imply permissions. */
export function compileContract(input: ContractDeclaration): CompiledContract {
  try {
    fields(input, ["tenants", "actors", "resources", "expectations"]);
    const tenants = entries(own(input, "tenants")).map(identifier).sort();
    const tenantIds = new Set(tenants);
    if (tenantIds.size !== tenants.length) {
      invalid();
    }

    function tenant(value: unknown): string {
      const id = identifier(value);
      return tenantIds.has(id) ? id : invalid();
    }

    const actors = entries(own(input, "actors"))
      .map((item) => {
        fields(item, ["id", "tenant", "role"]);
        return Object.freeze({
          id: identifier(own(item, "id")),
          tenant: tenant(own(item, "tenant")),
          role: identifier(own(item, "role")),
        });
      })
      .sort(byId);
    const resources = entries(own(input, "resources"))
      .map((item) => {
        fields(item, ["id", "tenant"]);
        return Object.freeze({
          id: identifier(own(item, "id")),
          tenant: tenant(own(item, "tenant")),
        });
      })
      .sort(byId);
    const actorIndex = index(actors);
    const resourceIndex = index(resources);
    const possiblePairs = actors.length * resources.length;
    if (possiblePairs > maxPairs) {
      invalid();
    }

    const cases = defineContract(
      entries(own(input, "expectations")).map((item) => {
        fields(item, ["id", "actor", "resource", "expected"]);
        const actor = actorIndex.get(identifier(own(item, "actor")));
        const resource = resourceIndex.get(identifier(own(item, "resource")));
        if (!actor || !resource) {
          return invalid();
        }
        return {
          id: identifier(own(item, "id")),
          actor: actor.id,
          actorTenant: actor.tenant,
          resource: resource.id,
          resourceTenant: resource.tenant,
          action: "read",
          expected: own(item, "expected"),
        };
      }),
    );
    const usedActors = new Set(cases.map((item) => item.actor));
    const usedResources = new Set(cases.map((item) => item.resource));
    if (usedActors.size !== actors.length || usedResources.size !== resources.length) {
      invalid();
    }
    const declared = new Set(cases.map((item) => `${item.actor}:${item.resource}`));
    const gaps: CoverageGap[] = [];
    for (const actor of actors) {
      for (const resource of resources) {
        if (!declared.has(`${actor.id}:${resource.id}`)) {
          gaps.push(Object.freeze({ actor: actor.id, resource: resource.id }));
        }
      }
    }
    return Object.freeze({
      tenants: Object.freeze(tenants),
      actors: Object.freeze(actors),
      resources: Object.freeze(resources),
      cases,
      coverage: Object.freeze({
        possiblePairs,
        declaredPairs: cases.length,
        complete: gaps.length === 0,
        gaps: Object.freeze(gaps),
      }),
    });
  } catch {
    throw new ContractError("INVALID_DECLARATION");
  }
}

/** Retain coverage alongside the evidence result; PASS applies only to declared cases. */
export function evaluateDeclaration(
  input: ContractDeclaration,
  observations: readonly Observation[],
  cleanup: CleanupStatus,
): DeclarationEvaluation {
  const compiled = compileContract(input);
  return finishDeclaration(compiled, evaluateContract(compiled.cases, observations, cleanup));
}
