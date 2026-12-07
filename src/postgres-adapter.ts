import {
  collectBounded,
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
    actors,
    resources,
  };
}

type Prepared = ReturnType<typeof prepare>;

// All interpolated values have already passed restrictive ASCII validation.
// No user-defined SQL, relation names, identifiers, or connection strings.
function script(config: Prepared, role: string, resource: string): string {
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
    collectBounded(cases, "postgres", options, (item, signal) => observe(prepared, item, signal));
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
