export { ContractError, defineContract, evaluateContract } from "./product-core.js";
export type {
  CaseReport,
  ContractErrorCode,
  Evaluation,
  Evidence,
  Observation,
} from "./product-core.js";
export { compileContract, evaluateDeclaration } from "./declaration.js";
export type {
  ActorDeclaration,
  CompiledContract,
  ContractDeclaration,
  CoverageGap,
  DeclarationEvaluation,
  MatrixCoverage,
  ReadExpectation,
  ResourceDeclaration,
} from "./declaration.js";
export type { Access, CaseResult, Layer, ReadCase, Reason } from "./contract.js";
export type { CaseStatus, CleanupStatus, RunSummary } from "./run-summary.js";
export { collectHttpObservations } from "./http-adapter.js";
export type {
  HttpActor,
  HttpAdapterConfig,
  HttpEndpointMapping,
  HttpFixtureInventory,
  HttpFixtureResource,
} from "./http-adapter.js";
export { collectPostgresObservations } from "./postgres-adapter.js";
export type {
  PostgresActor,
  PostgresAdapterConfig,
  PostgresFixtureInventory,
  PostgresReadRequest,
  PostgresTransport,
} from "./postgres-adapter.js";
export type { ExecutionOptions } from "./adapter-runner.js";
export { runDeclaration } from "./run-declaration.js";
export type { FixtureProvider, LocalFixture } from "./run-declaration.js";
export { createReport, formatReport, exitCode } from "./report.js";
export type { ReportCase, ReportFormat, ReportV1 } from "./report.js";
