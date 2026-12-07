# Pre-M3 real fixture experiment (P3-02B, first increment)

This private experiment extends the [scoring scaffold](pre-m3-scoring.md), not the product API. See [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19).

Run `npm ci --ignore-scripts` and `npm run test:integration` on the same supported Linux Docker host as M2. The existing pinned image, socket selection, resource limits and container verification are reused. SQL runs in the disposable container with no published ports; HTTP is loopback-only with generated credentials. No production inputs, root dependency changes or new runtime API.

The two forms exercise initial, added-resource and owner-only stages. Actual PostgreSQL RLS is observed using ordinary login roles; identity, role privileges, forced RLS, fixture marker, physical row IDs and owner/tenant metadata are checked. The HTTP server separately applies its own authorization policy over verified seeded synthetic rows and returns identity and run markers. A stale expectation and individually introduced SQL and HTTP authorization faults have independently specified expected outcomes. Actual missing rows, incorrect HTTP identity, stopped listener and failed positive control are also covered. Cleanup is checked before a snapshot is returned; failure rejects the entire operation.

Scope limitations: the added type is represented by a discriminator in a shared SQL table and separate HTTP route, not a second table. SQL observations are batched per actor, and both classifiers consume the same actual observation snapshot; this checks classification parity, not comparative adapter implementation or execution speed. HTTP uses a verified in-memory snapshot rather than issuing a SQL query on every request. This is a read-only fixture, not a supported adapter. No external producer integration, human timing, participant-ready export or independent demand is claimed.

Before P3-02 can close, separate editable starter packs and independent grading reference, add independent physical resource-type coverage if warranted, review the synthetic export, and dry-run the task instructions. No external sharing until owner approval. The existing protocol and release gates remain unchanged.

## Product positioning update (2026-12-07)

- [OWASP authorization regression guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Regression_Testing_Cheat_Sheet.html) identifies tenant-boundary matrices and CI regression testing; [multi-tenant guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) identifies independent database boundaries.
- [Supabase pgTAP testing](https://supabase.com/docs/guides/database/postgres/testing-row-level-security) covers local RLS policy tests; [pgrls](https://github.com/pgrls/pgrls) already offers RLS analysis and JS/TS role-scoped testing. Do not duplicate these capabilities.
- Narrow candidate use case: a TypeScript SaaS team already testing direct database access and application endpoints can correlate explicitly verified observations by case ID during permission changes. Maintain existing runners and assertions. A generic report or shared helper is still a viable alternative.

These are documentary problem signals, not proof of unique capability or independent adoption. Do not add a new runner, scanner, hosted service or production adapter on this evidence. Owner agreement and positive gate evidence are required before product M3.
