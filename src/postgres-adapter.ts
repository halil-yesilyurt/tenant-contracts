import {
  boundedMap,
  collectBounded,
  finishObservations,
  deadline,
  executionOptions,
  unverifiedIdentity,
} from "./adapter-runner.js";
import type { ExecutionOptions } from "./adapter-runner.js";
import type { ReadCase } from "./contract.js";
import { defineContract, own } from "./product-core.js";
import type { Evidence, Observation } from "./product-core.js";

export interface PostgresActor {
  readonly id: string;
  readonly tenant: string;
  readonly role: string;
}

export interface PostgresFixtureInventory {
  readonly container: string;
  readonly run: string;
  readonly database: string;
  readonly resources: readonly { readonly id: string; readonly tenant: string }[];
}

export interface PostgresReadRequest {
  readonly container: string;
  readonly run: string;
  readonly database: string;
  readonly role: string;
  readonly script: string;
  readonly signal: AbortSignal;
}

/**
 * Trusted local transport: verify the disposable container before executing the
 * fixed psql script in one fresh session, then confirm process/session exit.
 * Never log raw stdout/stderr or accept arbitrary caller SQL.
 */
export type PostgresTransport = (
  request: PostgresReadRequest,
) => Promise<{ readonly output: string; readonly cleanupVerified: boolean }>;

export interface PostgresAdapterConfig {
  readonly authorization: "local-disposable-synthetic";
  readonly container: string;
  readonly run: string;
  readonly database: string;
  readonly actors: readonly PostgresActor[];
  readonly fixture: PostgresFixtureInventory;
  readonly timeoutMs: number;
  readonly transport: PostgresTransport;
  /** Opt in to the bounded same-role batch response protocol; 1 preserves single-read transport compatibility. */
  readonly batchSize?: number;
}

function invalid(): never {
  throw new TypeError("Invalid or unauthorized PostgreSQL adapter configuration.");
}

function identifier(value: unknown): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value)) {
    return invalid();
  }
  return value;
}

function pgName(value: unknown): string {
  if (typeof value !== "string" || !/^[a-z][a-z0-9_]{0,62}$/.test(value)) {
    return invalid();
  }
  return value;
}

function entries(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length > 256) {
    return invalid();
  }
  return Array.from({ length: value.length }, (_, index) => own(value, String(index)));
}

function prepare(input: PostgresAdapterConfig, cases: readonly ReadCase[]) {
  const container = own(input, "container");
  const run = identifier(own(input, "run"));
  const database = pgName(own(input, "database"));
  const timeoutMs = own(input, "timeoutMs");
  const transport = own(input, "transport");
  const requestedBatchSize = own(input, "batchSize");
  const batchSize = requestedBatchSize === undefined ? 1 : requestedBatchSize;
  const fixture = own(input, "fixture");
  if (
    own(input, "authorization") !== "local-disposable-synthetic" ||
    typeof container !== "string" ||
    !/^[a-f0-9]{64}$/.test(container) ||
    typeof timeoutMs !== "number" ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 30_000 ||
    typeof transport !== "function" ||
    typeof batchSize !== "number" ||
    !Number.isInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 16 ||
    own(fixture, "container") !== container ||
    own(fixture, "run") !== run ||
    own(fixture, "database") !== database
  ) {
    return invalid();
  }
  const actors = new Map<string, PostgresActor>();
  const roles = new Set<string>();
  for (const entry of entries(own(input, "actors"))) {
    const id = identifier(own(entry, "id"));
    const tenant = identifier(own(entry, "tenant"));
    const role = pgName(own(entry, "role"));
    if (actors.has(id) || roles.has(role) || role === "postgres" || role.startsWith("pg_")) {
      return invalid();
    }
    roles.add(role);
    actors.set(id, { id, tenant, role });
  }
  const resources = new Map<string, string>();
  for (const entry of entries(own(fixture, "resources"))) {
    const id = identifier(own(entry, "id"));
    if (resources.has(id)) {
      return invalid();
    }
    resources.set(id, identifier(own(entry, "tenant")));
  }
  for (const item of cases) {
    if (actors.get(item.actor)?.tenant !== item.actorTenant) {
      return invalid();
    }
  }
  return {
    container,
    run,
    database,
    timeoutMs,
    transport: transport as PostgresTransport,
    batchSize,
    actors,
    resources,
  };
}

type Prepared = ReturnType<typeof prepare>;

// All interpolated values have already passed restrictive ASCII validation.
// No user-defined SQL, relation names, identifiers, or connection strings.
function gate(config: Prepared, role: string): string[] {
  return [
    "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;",
    "SET LOCAL search_path = pg_catalog, public;",
    "SET LOCAL row_security = on;",
    "SET LOCAL statement_timeout = " + config.timeoutMs + ";",
    "SET LOCAL lock_timeout = " + Math.min(config.timeoutMs, 1000) + ";",
    "SET LOCAL idle_in_transaction_session_timeout = " + config.timeoutMs + ";",
    "SELECT COALESCE((",
    "  SELECT current_user = '" + role + "' AND session_user = '" + role + "'",
    "    AND current_database() = '" + config.database + "'",
    "    AND current_setting('transaction_read_only') = 'on'",
    "    AND current_setting('row_security') = 'on'",
    "    AND NOT (r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication)",
    "    AND NOT EXISTS (SELECT 1 FROM pg_roles p WHERE",
    "      (p.rolsuper OR p.rolbypassrls OR p.rolcreaterole OR p.rolcreatedb OR p.rolreplication)",
    "      AND pg_has_role(current_user, p.oid, 'MEMBER'))",
    "    AND c.relkind = 'r' AND c.relrowsecurity AND c.relforcerowsecurity",
    "    AND NOT pg_has_role(current_user, c.relowner, 'MEMBER')",
    "    AND row_security_active(c.oid)",
    "    AND (SELECT count(*) = 1 AND min(run) = '" + config.run + "' FROM public.fixture_marker)",
    "  FROM pg_roles r CROSS JOIN pg_class c",
    "  WHERE r.rolname = current_user AND c.oid = 'public.documents'::regclass",
    "), false) AS verified",
    "\\gset",
    "\\if :verified",
  ];
}

function script(config: Prepared, role: string, resource: string): string {
  return [
    ...gate(config, role),
    "SELECT json_build_object('verified', true, 'rows', COALESCE(json_agg(",
    "  json_build_object('id', id, 'tenant', tenant)), '[]'::json))",
    "FROM (SELECT id, tenant FROM public.documents WHERE id = '" +
      resource +
      "' LIMIT 2) AS visible;",
    "\\else",
    "SELECT json_build_object('verified', false);",
    "\\endif",
    "ROLLBACK;",
    "",
  ].join("\n");
}

async function observe(
  config: Prepared,
  item: ReadCase,
  cancellation: AbortSignal | undefined,
): Promise<Evidence> {
  if (config.resources.get(item.resource) !== item.resourceTenant) {
    return { kind: "missing-fixture" };
  }
  const actor = config.actors.get(item.actor);
  if (!actor) {
    return { kind: "error" };
  }
  const signal = deadline(config.timeoutMs, cancellation);
  try {
    const response = await config.transport({
      container: config.container,
      run: config.run,
      database: config.database,
      role: actor.role,
      script: script(config, actor.role, item.resource),
      signal,
    });
    const output = own(response, "output");
    if (
      signal.aborted ||
      own(response, "cleanupVerified") !== true ||
      typeof output !== "string" ||
      output.length > 16_384
    ) {
      return { kind: "error" };
    }
    const result: unknown = JSON.parse(output);
    if (own(result, "verified") === false) {
      return unverifiedIdentity();
    }
    const rows = own(result, "rows");
    if (own(result, "verified") !== true || !Array.isArray(rows) || rows.length > 1) {
      return { kind: "error" };
    }
    if (
      rows.length === 1 &&
      (own(rows[0], "id") !== item.resource || own(rows[0], "tenant") !== item.resourceTenant)
    ) {
      return { kind: "error" };
    }
    return {
      kind: "observed",
      access: rows.length === 0 ? "deny" : "allow",
      identityVerified: true,
      fixtureVerified: true,
      positiveControlPassed: false,
    };
  } catch {
    return { kind: "error" };
  }
}

// A batch never crosses identities or transaction boundaries. Each resource has
// its own bounded SELECT, and each output is bound to its declared case ID.
function batchScript(config: Prepared, role: string, items: readonly ReadCase[]): string {
  return [
    ...gate(config, role),
    ...items.map(
      (item) =>
        "SELECT json_build_object('verified', true, 'caseId', '" +
        item.id +
        "', 'rows', COALESCE(json_agg(json_build_object('id', id, 'tenant', tenant)), '[]'::json)) " +
        "FROM (SELECT id, tenant FROM public.documents WHERE id = '" +
        item.resource +
        "' LIMIT 2) AS visible;",
    ),
    "\\else",
    "SELECT json_build_object('verified', false);",
    "\\endif",
    "ROLLBACK;",
    "",
  ].join("\n");
}

function batchFailure(items: readonly ReadCase[]): Evidence[] {
  return items.map(() => ({ kind: "error" }));
}

async function observeBatch(
  config: Prepared,
  items: readonly ReadCase[],
  cancellation: AbortSignal | undefined,
): Promise<Evidence[]> {
  const first = items[0];
  if (!first) {
    return [];
  }
  const actor = config.actors.get(first.actor);
  if (!actor || items.some((item) => item.actor !== first.actor)) {
    return batchFailure(items);
  }
  const signal = deadline(config.timeoutMs, cancellation);
  try {
    const response = await config.transport({
      container: config.container,
      run: config.run,
      database: config.database,
      role: actor.role,
      script: batchScript(config, actor.role, items),
      signal,
    });
    const output = own(response, "output");
    if (
      signal.aborted ||
      own(response, "cleanupVerified") !== true ||
      typeof output !== "string" ||
      output.length > 16_384
    ) {
      return batchFailure(items);
    }
    const lines = output.split("\n");
    if (lines.length > items.length) {
      return batchFailure(items);
    }
    const results: unknown[] = lines.map((line) => JSON.parse(line) as unknown);
    if (results.length === 1 && own(results[0], "verified") === false) {
      return items.map(() => unverifiedIdentity());
    }
    if (results.length !== items.length) {
      return batchFailure(items);
    }
    const facts: Evidence[] = [];
    for (const [index, item] of items.entries()) {
      const result = results[index];
      const rows = own(result, "rows");
      if (
        own(result, "verified") !== true ||
        own(result, "caseId") !== item.id ||
        !Array.isArray(rows) ||
        rows.length > 1 ||
        (rows.length === 1 &&
          (own(rows[0], "id") !== item.resource || own(rows[0], "tenant") !== item.resourceTenant))
      ) {
        return batchFailure(items);
      }
      facts.push({
        kind: "observed",
        access: rows.length === 0 ? "deny" : "allow",
        identityVerified: true,
        fixtureVerified: true,
        positiveControlPassed: false,
      });
    }
    return facts;
  } catch {
    return batchFailure(items);
  }
}

async function collectBatches(
  cases: readonly ReadCase[],
  config: Prepared,
  options: ExecutionOptions,
): Promise<readonly Observation[]> {
  const { signal } = executionOptions(options);
  if (signal?.aborted) {
    return finishObservations(cases, "postgres", batchFailure(cases));
  }
  const raw: Evidence[] = cases.map(() => ({ kind: "missing-fixture" }));
  const groups = new Map<string, { item: ReadCase; index: number }[]>();
  for (const [index, item] of cases.entries()) {
    if (config.resources.get(item.resource) !== item.resourceTenant) {
      continue;
    }
    const group = groups.get(item.actor) ?? [];
    group.push({ item, index });
    groups.set(item.actor, group);
  }
  const batches = [...groups.values()].flatMap((group) => {
    const chunks: (typeof group)[] = [];
    for (let index = 0; index < group.length; index += config.batchSize) {
      chunks.push(group.slice(index, index + config.batchSize));
    }
    return chunks;
  });
  const facts = await boundedMap(
    batches,
    options,
    (batch, signal) =>
      observeBatch(
        config,
        batch.map(({ item }) => item),
        signal,
      ),
    (batch) => batchFailure(batch.map(({ item }) => item)),
  );
  for (const [index, batch] of batches.entries()) {
    for (const [offset, entry] of batch.entries()) {
      raw[entry.index] = facts[index]?.[offset] ?? { kind: "error" };
    }
  }
  return finishObservations(cases, "postgres", raw);
}

/** Fixed-protocol PostgreSQL collector; fixture teardown is separately verified. */
export function preparePostgresCollector(
  cases: readonly ReadCase[],
  config: PostgresAdapterConfig,
): (options: ExecutionOptions) => Promise<readonly Observation[]> {
  let prepared: Prepared;
  try {
    prepared = prepare(config, cases);
  } catch {
    return invalid();
  }
  return (options) =>
    prepared.batchSize === 1
      ? collectBounded(cases, "postgres", options, (item, signal) =>
          observe(prepared, item, signal),
        )
      : collectBatches(cases, prepared, options);
}

export async function collectPostgresObservations(
  input: readonly ReadCase[],
  config: PostgresAdapterConfig,
  options: ExecutionOptions = {},
): Promise<readonly Observation[]> {
  const cases = defineContract(input);
  const { concurrency, signal } = executionOptions(options);
  const snapshot = signal ? { concurrency, signal } : { concurrency };
  return preparePostgresCollector(cases, config)(snapshot);
}
