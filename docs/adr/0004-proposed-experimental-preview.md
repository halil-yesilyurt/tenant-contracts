# ADR 0004 — Proposed bounded experimental preview gate

Date: 2026-12-08. Status: **Proposed; not accepted**. Refs #53, #5, #19.

## Context

M2 concluded REVISE and independent participants remain 0/3. Owner-authorized M3/M4 engineering establishes a bounded local synthetic read-only candidate and repeatable technical evidence, not independent product benefit or demand. The existing release gate requires independent evidence; it has not been satisfied.

## Proposal

The owner may explicitly approve a revised, narrow experimental-preview gate in a separate decision, rather than treating independent market validation as already achieved. Preconditions: final immutable package/source evidence; maintainer acceptance and recorded unresolved friction; completed security/visibility and license review with no unresolved blockers; verified package identity, naming/legal/policy and account controls; accurate documentation and disclosure of experimental scope, 0/3 independent participants and no independent security audit. No production adapters, remote target support, mutations or claims beyond tested scope.

An approved preview would be a reversible decision to seek authorized feedback, not a stable release, proof of superiority, legal clearance, or closure of #19. Independent research, study thresholds and historical REVISE remain unchanged. The owner must explicitly select a distribution channel and approve public visibility and any npm release separately; no publishing or outreach is authorized by this ADR or its merge.

## Alternatives

- Keep the repository and package private until independent research is complete (current default).
- Stop or revise product scope based on pilot findings.
- Approve an experimental preview only after all technical, maintainer and public-readiness gates are dispositioned and risks accepted.

## Decision

Pending owner decision. Until explicitly accepted, retain the current release criteria and private 0.0.0 manifest. No public visibility or distribution change. Do not mark GO or close #5/#19.

## Subsequent event — 2026-12-09

The maintainer separately authorized public visibility and completed npm staged approval for the experimental alpha. The actual release is recorded in [publication evidence](../m4-preview-release-plan.md#published-preview-record--2026-12-09). The proposal and its original decision above are retained as historical records. Formal disposition of the revised gate remains outstanding; publication does not establish that every proposed precondition was satisfied. Independent validation and residual naming limitations remain open.
