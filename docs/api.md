# Experimental preview API reference

ESM only, Node 24. This reference describes the `0.1.0-alpha.4` experimental preview; check registry availability and the installed version. Import from the package root `tenant-contracts` after installation; do not deep-import implementation files. No stable API promise. See [installation](installation.md) and [usage guidance](agent-usage.md).

| API | Input | Result / errors |
| --- | --- | --- |
| defineContract | unknown read-case array | Immutable validated cases or INVALID_CONTRACT |
| compileContract | ContractDeclaration | Immutable cases, actor/resource metadata and coverage or INVALID_DECLARATION |
| evaluateContract | ReadCase[], Observation[], CleanupStatus | Immutable Evaluation; INVALID_MATRIX or INVALID_CLEANUP |
| evaluateDeclaration | ContractDeclaration, Observation[], CleanupStatus | DeclarationEvaluation with coverage |
| collectPostgresObservations | ReadCase[], PostgresAdapterConfig, ExecutionOptions? | Immutable PostgreSQL observations, trusted local transport |
| collectHttpObservations | ReadCase[], HttpAdapterConfig, ExecutionOptions? | Immutable HTTP observations, literal loopback |
| runDeclaration | ContractDeclaration, FixtureProvider, ExecutionOptions? | DeclarationEvaluation after verified teardown |
| createReport | original DeclarationEvaluation | immutable ReportV1 |
| formatReport | original DeclarationEvaluation, terminal/json/junit | string |
| exitCode | original DeclarationEvaluation | 0/1/2/3 for PASS/FAIL/INCONCLUSIVE/ERROR |

ContractError is a TypeError with a fixed code. Invalid adapter configuration throws a generic TypeError; trusted transport failures become error observations. Invalid or incomplete evidence matrices throw rather than produce a passing report. runDeclaration converts fixture/collector failure to error observations and calls close in finally. Do not treat any exception as denial.

## Configuration reference

ContractDeclaration: tenants (opaque IDs), actors (id, tenant, role), resources (id, tenant), expectations (id, actor, resource, expected allow/deny). Explicit pairs only; roles are metadata, never inferred policy. Limits: 1–256 declared cases, 4096 possible pairs, IDs ASCII alphanumeric/underscore/hyphen, 1–64 chars. Every actor/resource needs a declared own-tenant allow control. See the example contract. Read-only only.

Observation: caseId, layer (postgres/http), evidence (observed with access, identityVerified, fixtureVerified, positiveControlPassed, or error/unsupported/missing-fixture). Null access is allowed only with unverified identity. Exactly one observation per case/layer. CleanupStatus: succeeded/failed/not-verified; only independently verified teardown can be succeeded.

ExecutionOptions: concurrency integer 1–8 (default 1), signal optional AbortSignal; cooperative cancellation. FixtureProvider: open(signal) returns postgres/http config with matching run markers; close() returns true only when teardown independently verified. See [adapter configuration and local example](m3-adapters-cli.md) and [HTTP endpoint mapping](http-adapter.md). No generic DSN or remote origin. Do not import untrusted fixture code.

## Architecture and migration

compile -> bounded verified observation producers -> evaluate -> report after teardown. The core performs no target I/O; the collectors do not claim PASS alone. Old prototype modules (contract, evidence-report, run-summary) remain for historic experiments but are not package exports. Migrate to explicit declarations, actual raw observations and verified cleanup, then createReport; never pass preclassified assertions as evidence. Report v1 is defined in [reporting](reporting.md). Re-evaluate raw evidence when migrating reports; copied report JSON is not an authenticated evaluation.

## Programmatic example

```ts
import { evaluateDeclaration, formatReport, exitCode } from "tenant-contracts";
import type { ContractDeclaration, Observation } from "tenant-contracts";

const contract: ContractDeclaration = {
  tenants: ["a"],
  actors: [{ id: "alice", tenant: "a", role: "member" }],
  resources: [{ id: "document-a", tenant: "a" }],
  expectations: [{ id: "own", actor: "alice", resource: "document-a", expected: "allow" }],
};
// Demonstration only: replace with independently verified producer facts.
const observations: Observation[] = (["postgres", "http"] as const).map(layer => ({
  caseId: "own", layer, evidence: {
    kind: "observed", access: "allow", identityVerified: true,
    fixtureVerified: true, positiveControlPassed: true,
  },
}));
const result = evaluateDeclaration(contract, observations, "succeeded");
console.log(formatReport(result, "terminal"));
process.exitCode = exitCode(result);
```

The example is synthetic offline evaluation, not proof of live access. Use the packaged local fixture for a real two-tenant first run.

PostgresAdapterConfig.batchSize: optional integer 1–16, default 1 for existing custom transport protocol. The owned example uses 16. See [batch response contract](m3-adapters-cli.md#same-role-postgresql-batches). Each batch is bounded to one actor/session and a total deadline, and any invalid batch invalidates every member. No public API shape changes to reports or evidence.
