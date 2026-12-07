# Candidate core API (M3-01)

Private, pre-release, no stable API or target adapter yet. See [ADR 0002](adr/0002-owner-authorized-product-core.md).

After npm run build, use the candidate dist/index.js entry point. defineContract accepts unknown input and returns an immutable sorted read-case snapshot. Every actor and resource must have an explicit own-tenant allow case. Each actor/resource pair occurs once; identifiers are limited to 64 ASCII alphanumeric, underscore or hyphen characters with an alphanumeric first character. Contracts contain 1–256 cases. No implicit permissions or coverage claim.

evaluateContract accepts that contract, exactly one Observation per case and each of postgres and http, and a verified cleanup status. An observation has caseId, layer and evidence. For observed evidence, access is allow/deny and identityVerified, fixtureVerified and positiveControlPassed must be booleans. The other evidence kinds are error, unsupported and missing-fixture. The producer must verify real facts; this API does not connect to a target, authenticate producers or prove cleanup.

A dependent observation also requires a passing same-layer own-tenant allow case for its actor and for its resource. An own-tenant positive control is classified from its own verified observation. Failures are not turned into successful denials. Missing, duplicate or unknown matrix entries throw ContractError (INVALID_MATRIX); malformed evidence inside a known slot produces ERROR/invalid-evidence. Invalid contracts or cleanup values throw INVALID_CONTRACT or INVALID_CLEANUP. Errors do not echo input. Extra raw producer fields are ignored. Only data properties are used; this is not a sandbox for hostile JS proxies or untrusted producer code.

The evaluation contains sorted cases with both layer results, status/access disagreement flags, and summary counts, status and cleanup. ERROR takes precedence over FAIL, then INCONCLUSIVE, then PASS. No successful run without successful cleanup. Reports are immutable. Use opaque synthetic identifiers, not credentials or personal data. Report serialization/schema compatibility is planned for M3-06.

Run npm run check and the existing full CI. This entry point is a candidate programmatic API, not a released package. The original prototype modules and standalone experimental packs remain unchanged.
