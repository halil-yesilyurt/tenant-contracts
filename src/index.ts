export { ContractError, defineContract, evaluateContract } from "./product-core.js";
export type { CaseReport, ContractErrorCode, Evaluation, Observation } from "./product-core.js";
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
export type { Access, CaseResult, Evidence, Layer, ReadCase, Reason } from "./contract.js";
export type { CaseStatus, CleanupStatus, RunSummary } from "./run-summary.js";
