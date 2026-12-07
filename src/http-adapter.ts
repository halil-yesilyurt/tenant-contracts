import {
  collectBounded,
  deadline,
  executionOptions,
  unverifiedIdentity,
} from "./adapter-runner.js";
import type { ExecutionOptions } from "./adapter-runner.js";
import { defineContract, own } from "./product-core.js";
import type { Evidence, Observation } from "./product-core.js";
import type { ReadCase } from "./contract.js";

export interface HttpActor {
  readonly id: string;
  readonly tenant: string;
  readonly token: string;
}

export interface HttpFixtureResource {
  readonly id: string;
  readonly tenant: string;
}

/** Inventory independently verified by trusted disposable-fixture orchestration. */
export interface HttpFixtureInventory {
  readonly origin: string;
  readonly run: string;
  readonly resources: readonly HttpFixtureResource[];
}

export interface HttpEndpointMapping {
  readonly identityPath: string;
  readonly resources: readonly { readonly id: string; readonly path: string }[];
}

export interface HttpAdapterConfig {
  readonly authorization: "local-disposable-synthetic";
  readonly origin: string;
  readonly run: string;
  readonly actors: readonly HttpActor[];
  readonly fixture: HttpFixtureInventory;
  readonly endpoints: HttpEndpointMapping;
  readonly timeoutMs: number;
}

interface Prepared {
  readonly origin: string;
  readonly run: string;
  readonly actors: ReadonlyMap<string, HttpActor>;
  readonly resources: ReadonlyMap<string, string>;
  readonly identityPath: string;
  readonly paths: ReadonlyMap<string, string>;
  readonly timeoutMs: number;
}

const bodyLimit = 16_384;

function invalid(): never {
  throw new TypeError("Invalid or unauthorized HTTP adapter configuration.");
}

function identifier(value: unknown): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value)) {
    return invalid();
  }
  return value;
}

function endpointPath(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length > 256 ||
    !/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(value)
  ) {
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

function prepare(input: HttpAdapterConfig, cases: readonly ReadCase[]): Prepared {
  const origin = own(input, "origin");
  const run = identifier(own(input, "run"));
  const timeoutMs = own(input, "timeoutMs");
  if (
    own(input, "authorization") !== "local-disposable-synthetic" ||
    typeof origin !== "string" ||
    !/^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(origin) ||
    new URL(origin).origin !== origin ||
    typeof timeoutMs !== "number" ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 30_000
  ) {
    return invalid();
  }
  const fixture = own(input, "fixture");
  if (own(fixture, "origin") !== origin || own(fixture, "run") !== run) {
    return invalid();
  }
  const actors = new Map<string, HttpActor>();
  const tokens = new Set<string>();
  for (const entry of entries(own(input, "actors"))) {
    const id = identifier(own(entry, "id"));
    const tenant = identifier(own(entry, "tenant"));
    const token = own(entry, "token");
    if (
      actors.has(id) ||
      typeof token !== "string" ||
      !/^[A-Za-z0-9._~+\/-]{1,4096}={0,2}$/.test(token) ||
      tokens.has(token)
    ) {
      return invalid();
    }
    tokens.add(token);
    actors.set(id, { id, tenant, token });
  }
  const resources = new Map<string, string>();
  for (const entry of entries(own(fixture, "resources"))) {
    const id = identifier(own(entry, "id"));
    if (resources.has(id)) {
      return invalid();
    }
    resources.set(id, identifier(own(entry, "tenant")));
  }
  const endpoints = own(input, "endpoints");
  const identityPath = endpointPath(own(endpoints, "identityPath"));
  const paths = new Map<string, string>();
  const usedPaths = new Set<string>([identityPath]);
  for (const entry of entries(own(endpoints, "resources"))) {
    const id = identifier(own(entry, "id"));
    const path = endpointPath(own(entry, "path"));
    if (paths.has(id) || usedPaths.has(path)) {
      return invalid();
    }
    paths.set(id, path);
    usedPaths.add(path);
  }
  for (const item of cases) {
    if (actors.get(item.actor)?.tenant !== item.actorTenant || !paths.has(item.resource)) {
      return invalid();
    }
  }
  return { origin, run, actors, resources, identityPath, paths, timeoutMs };
}

async function discard(response: Response): Promise<void> {
  await response.body?.cancel();
}

async function readJson(response: Response): Promise<unknown> {
  if (
    response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
      "application/json" ||
    response.body === null
  ) {
    await discard(response);
    throw new Error("Invalid HTTP evidence body.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      size += value.byteLength;
      if (size > bodyLimit) {
        throw new Error("HTTP evidence body exceeds limit.");
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    return JSON.parse(body) as unknown;
  } finally {
    try {
      await reader.cancel();
    } finally {
      reader.releaseLock();
    }
  }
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
  const path = config.paths.get(item.resource);
  if (!actor || !path) {
    return { kind: "error" };
  }
  const signal = deadline(config.timeoutMs, cancellation);
  const request = (path: string) =>
    fetch(config.origin + path, {
      method: "GET",
      headers: { authorization: "Bearer " + actor.token },
      redirect: "error",
      cache: "no-store",
      signal,
    });
  const verified = (response: Response) =>
    response.headers.get("x-fixture-actor") === actor.id &&
    response.headers.get("x-fixture-run") === config.run;
  try {
    const identity = await request(config.identityPath);
    const identityVerified = identity.status === 200 && verified(identity);
    await discard(identity);
    if (!identityVerified) {
      return unverifiedIdentity();
    }
    const response = await request(path);
    if (response.status === 401 || !verified(response)) {
      await discard(response);
      return unverifiedIdentity();
    }
    if (response.status === 403) {
      await discard(response);
      return {
        kind: "observed",
        access: "deny",
        identityVerified: true,
        fixtureVerified: true,
        positiveControlPassed: false,
      };
    }
    if (response.status !== 200) {
      await discard(response);
      return { kind: "error" };
    }
    const row = await readJson(response);
    if (own(row, "id") !== item.resource || own(row, "tenant") !== item.resourceTenant) {
      return { kind: "error" };
    }
    return {
      kind: "observed",
      access: "allow",
      identityVerified: true,
      fixtureVerified: true,
      positiveControlPassed: false,
    };
  } catch {
    return { kind: "error" };
  }
}

/** Collect HTTP facts only; the caller owns fixture setup and verified teardown. */
export function prepareHttpCollector(
  cases: readonly ReadCase[],
  config: HttpAdapterConfig,
): (options: ExecutionOptions) => Promise<readonly Observation[]> {
  let prepared: Prepared;
  try {
    prepared = prepare(config, cases);
  } catch {
    return invalid();
  }
  return (options) =>
    collectBounded(cases, "http", options, (item, signal) => observe(prepared, item, signal));
}

export async function collectHttpObservations(
  input: readonly ReadCase[],
  config: HttpAdapterConfig,
  options: ExecutionOptions = {},
): Promise<readonly Observation[]> {
  const cases = defineContract(input);
  const { concurrency, signal } = executionOptions(options);
  const snapshot = signal ? { concurrency, signal } : { concurrency };
  return prepareHttpCollector(cases, config)(snapshot);
}
