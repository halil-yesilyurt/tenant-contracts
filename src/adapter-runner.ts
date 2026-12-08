import type { Layer, ReadCase } from "./contract.js";
import type { Evidence, Observation } from "./product-core.js";

export interface ExecutionOptions {
  readonly concurrency?: number;
  readonly signal?: AbortSignal;
}

export function executionOptions(options: ExecutionOptions): {
  concurrency: number;
  signal: AbortSignal | undefined;
} {
  const concurrency = options.concurrency ?? 1;
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
    throw new TypeError("Invalid execution concurrency.");
  }
  const signal = options.signal;
  if (signal !== undefined && !(signal instanceof AbortSignal)) {
    throw new TypeError("Invalid execution signal.");
  }
  return { concurrency, signal };
}

export function deadline(timeoutMs: number, signal: AbortSignal | undefined): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

/** Workers settle before returning; trusted transports must honor cancellation. */
export async function boundedMap<T, R>(
  items: readonly T[],
  options: ExecutionOptions,
  work: (item: T, signal: AbortSignal | undefined) => Promise<R>,
  failed: (item: T) => R,
): Promise<R[]> {
  const { concurrency, signal } = executionOptions(options);
  const raw: R[] = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    for (;;) {
      const index = next++;
      const item = items[index];
      if (item === undefined) {
        return;
      }
      if (signal?.aborted) {
        raw[index] = failed(item);
      } else {
        try {
          const fact = await work(item, signal);
          raw[index] = signal?.aborted ? failed(item) : fact;
        } catch {
          raw[index] = failed(item);
        }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return raw;
}

export async function collectBounded(
  cases: readonly ReadCase[],
  layer: Layer,
  options: ExecutionOptions,
  observe: (item: ReadCase, signal: AbortSignal | undefined) => Promise<Evidence>,
): Promise<readonly Observation[]> {
  const raw = await boundedMap(cases, options, observe, () => ({ kind: "error" as const }));
  return finishObservations(cases, layer, raw);
}

export function finishObservations(
  cases: readonly ReadCase[],
  layer: Layer,
  raw: readonly Evidence[],
): readonly Observation[] {
  const actors = new Set<string>();
  const resources = new Set<string>();
  for (const [index, item] of cases.entries()) {
    const fact = raw[index];
    if (
      item.expected === "allow" &&
      item.actorTenant === item.resourceTenant &&
      fact?.kind === "observed" &&
      fact.identityVerified &&
      fact.fixtureVerified &&
      fact.access === "allow"
    ) {
      actors.add(item.actor);
      resources.add(item.resource);
    }
  }
  return Object.freeze(
    cases.map((item, index) => {
      const fact = raw[index] ?? { kind: "error" as const };
      const evidence: Evidence =
        fact.kind === "observed"
          ? {
              ...fact,
              positiveControlPassed: actors.has(item.actor) && resources.has(item.resource),
            }
          : fact;
      return Object.freeze({
        caseId: item.id,
        layer,
        evidence: Object.freeze(evidence),
      });
    }),
  );
}

export function unverifiedIdentity(): Evidence {
  return {
    kind: "observed",
    access: null,
    identityVerified: false,
    fixtureVerified: true,
    positiveControlPassed: false,
  };
}
