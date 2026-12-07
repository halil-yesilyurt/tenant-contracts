# Candidate core API (M3-01)

Private, pre-release, no stable API. The candidate core remains I/O-free; see [local adapter and CLI workflow](m3-adapters-cli.md) for the separate live runner. See [ADR 0002](adr/0002-owner-authorized-product-core.md).

After npm run build, use the candidate dist/index.js entry point. defineContract accepts unknown input and returns an immutable sorted read-case snapshot. Every actor and resource must have an explicit own-tenant allow case. Each actor/resource pair occurs once; identifiers are limited to 64 ASCII alphanumeric, underscore or hyphen characters with an alphanumeric first character. Contracts contain 1–256 cases. No implicit permissions or coverage claim.

evaluateContract accepts that contract, exactly one Observation per case and each of postgres and http, and a verified cleanup status. An observation has caseId, layer and evidence. For observed evidence, access is allow/deny and identityVerified, fixtureVerified and positiveControlPassed must be booleans. If identityVerified is false, access may instead be null; this preserves the identity-unverified diagnostic without pretending access was observed. The other evidence kinds are error, unsupported and missing-fixture. The producer must verify real facts; this API does not connect to a target, authenticate producers or prove cleanup.

A dependent observation also requires a passing same-layer own-tenant allow case for its actor and for its resource. An own-tenant positive control is classified from its own verified observation. Failures are not turned into successful denials. Missing, duplicate or unknown matrix entries throw ContractError (INVALID_MATRIX); malformed evidence inside a known slot produces ERROR/invalid-evidence. Invalid contracts or cleanup values throw INVALID_CONTRACT or INVALID_CLEANUP. Errors do not echo input. Extra raw producer fields are ignored. Only data properties are used; this is not a sandbox for hostile JS proxies or untrusted producer code.

The evaluation contains sorted cases with both layer results, status/access disagreement flags, and summary counts, status and cleanup. ERROR takes precedence over FAIL, then INCONCLUSIVE, then PASS. No successful run without successful cleanup. Reports are immutable. Use opaque synthetic identifiers, not credentials or personal data. Report serialization/schema compatibility is planned for M3-06.

Run npm run check and the existing full CI. This entry point is a candidate programmatic API, not a released package. The original prototype modules and standalone experimental packs remain unchanged.

## Declarative matrix (M3-02)

Use compileContract with explicit tenants, actors (id, tenant, role), resources (id, tenant), and expectations (id, actor, resource, expected). Tenant ownership is resolved from the declarations; neither role labels nor tenancy imply access. All actors and resources need own-tenant allow controls; a fully denied actor is not supported by this initial safety model. An exception, including cross-tenant allow, must be explicit.

```ts
import { compileContract, evaluateDeclaration } from "./dist/index.js";

const declaration = {
  tenants: ["a", "b"],
  actors: [
    { id: "alice", tenant: "a", role: "member" },
    { id: "bob", tenant: "b", role: "member" },
  ],
  resources: [
    { id: "doc-a", tenant: "a" },
    { id: "doc-b", tenant: "b" },
  ],
  expectations: [
    { id: "alice-own", actor: "alice", resource: "doc-a", expected: "allow" },
    { id: "bob-own", actor: "bob", resource: "doc-b", expected: "allow" },
    { id: "alice-cross", actor: "alice", resource: "doc-b", expected: "deny" },
  ],
} as const;

const { cases, coverage } = compileContract(declaration);
// Use cases to collect verified observations on each layer.
// evaluateDeclaration(declaration, observations, verifiedCleanup)
// returns the evaluation plus coverage.
```

Here coverage reports three declared pairs of four possible pairs; bob/doc-a is an explicit gap, not an implicit deny. evaluateDeclaration retains these gaps even when every declared case passes. Coverage is only the Cartesian set of declared actors and resources, not a claim about all application endpoints, roles or data.

The matrix is limited to 256 expectations, at most 256 items in each declaration list, and 4096 possible actor/resource pairs. Reject oversized matrices before enumerating gaps. Reject duplicates, unknown fields, invalid references, unused actors/resources, and missing controls. Errors use INVALID_DECLARATION without raw values. Cases, normalized declarations, and coverage are immutable and sorted deterministically. No target connection is made.
