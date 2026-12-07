import { executionOptions } from "./adapter-runner.js";
import type { ExecutionOptions } from "./adapter-runner.js";
import { compileContract, finishDeclaration } from "./declaration.js";
import type { ContractDeclaration, DeclarationEvaluation } from "./declaration.js";
import { prepareHttpCollector } from "./http-adapter.js";
import type { HttpAdapterConfig } from "./http-adapter.js";
import { preparePostgresCollector } from "./postgres-adapter.js";
import type { PostgresAdapterConfig } from "./postgres-adapter.js";
import { evaluateContract } from "./product-core.js";
import type { Observation } from "./product-core.js";
import type { CleanupStatus } from "./run-summary.js";

export interface LocalFixture {
  readonly postgres: PostgresAdapterConfig;
  readonly http: HttpAdapterConfig;
}

/**
 * Trusted lifecycle provider. close must be safe even after a failed or aborted open.
 * Both operations must settle and close must independently verify owned fixture teardown.
 */
export interface FixtureProvider {
  open(signal: AbortSignal): Promise<LocalFixture>;
  close(): Promise<boolean>;
}

/** Validate before setup, run bounded layers, and always settle verified teardown. */
export async function runDeclaration(
  input: ContractDeclaration,
  provider: FixtureProvider,
  options: ExecutionOptions = {},
): Promise<DeclarationEvaluation> {
  const compiled = compileContract(input);
  const { cases } = compiled;
  const { concurrency, signal } = executionOptions(options);
  const cancellation = signal ?? new AbortController().signal;
  const snapshot = { concurrency, signal: cancellation };
  const failed: readonly Observation[] = cases.flatMap((item) =>
    (["postgres", "http"] as const).map((layer) => ({
      caseId: item.id,
      layer,
      evidence: { kind: "error" as const },
    })),
  );
  let observations = failed;
  let cleanup: CleanupStatus = "not-verified";
  try {
    if (!cancellation.aborted) {
      const fixture = await provider.open(cancellation);
      if (
        !cancellation.aborted &&
        fixture.postgres.run === fixture.http.run &&
        fixture.postgres.authorization === "local-disposable-synthetic" &&
        fixture.http.authorization === "local-disposable-synthetic"
      ) {
        // Preflight and snapshot both layers before any observation I/O.
        const collectPostgres = preparePostgresCollector(cases, fixture.postgres);
        const collectHttp = prepareHttpCollector(cases, fixture.http);
        const postgres = await collectPostgres(snapshot);
        const http = await collectHttp(snapshot);
        if (!cancellation.aborted) {
          observations = [...postgres, ...http];
        }
      }
    }
  } catch {
    observations = failed;
  } finally {
    try {
      cleanup = (await provider.close()) === true ? "succeeded" : "not-verified";
    } catch {
      cleanup = "failed";
    }
  }
  // A cancellation during teardown must not produce a successful run either.
  return finishDeclaration(
    compiled,
    evaluateContract(cases, cancellation.aborted ? failed : observations, cleanup),
  );
}
