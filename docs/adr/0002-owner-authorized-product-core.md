# ADR 0002: Owner-authorized bounded product development and evidence boundary

Date: 2026-12-07. Status: Accepted for development; API candidate, release not approved.

## Decision

The owner explicitly authorizes M3 despite the historical REVISE result and 0/3 independent participant sessions. This is a product-risk decision, not a positive research outcome. The preregistered thresholds remain unchanged; #19 stays open for the evidence gap and #5 remains a separate release gate. No publication, external distribution, production targets or visibility change is authorized.

Keep a single dependency-free TypeScript package, read-only, with PostgreSQL and HTTP evidence. The candidate entry point is src/index.ts; prototype internals remain available to the frozen comparative experiments, not supported public imports. Validate a bounded explicit contract, take a complete matrix of raw typed producer observations, classify internally and aggregate cleanup. No caller-supplied classified PASS is accepted. Require actual successful own-tenant controls for the actor and resource on the same layer as each dependent observation. Never infer verified facts from a status alone. Duplicate actor/resource read expectations are rejected in the candidate API.

Use a small coded TypeError subclass for structural input failures; malformed observation facts become ERROR. Results are deterministic, deeply frozen and projected to bounded fields. Own data properties are read without invoking getters; arbitrary hostile in-process JavaScript (including proxies) is outside the trust boundary. Producers are trusted to attest actual identity, fixture, access and cleanup; the core cannot authenticate evidence or perform network I/O. Adapter safety and target authorization remain M3-03 work.

## Alternatives

Expose the three prototype modules directly (permits classification bypass and couples callers to internals); introduce a new runner or schema dependency (unnecessary for the bounded core); preserve the research gate as a development blocker (owner explicitly chose to accept the risk).

## Consequences

No stable compatibility or general performance superiority claim. Preserve the existing standalone experiments and independent grading reference. Validate the candidate API with unit and existing integration/interop CI. Package export/clean installation, public reporting format, declaration ergonomics, adapters, CLI and benchmarks remain later M3 work. Independent feedback and release approval remain outstanding.
