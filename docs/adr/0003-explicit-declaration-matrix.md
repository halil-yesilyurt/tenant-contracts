# ADR 0003: Explicit read matrix and visible coverage gaps

Date: 2026-12-07. Status: Candidate, pending validation.

Declare actors, tenants, roles and resources once, then reference them by identifier in explicit read expectations. Never infer access from role, tenancy or missing rules. A missing combination is a coverage gap, not a deny. Owner-only behavior and cross-tenant exceptions are expressible by explicit pairs.

Require each declared actor and resource to be represented by an own-tenant allow control, preserving the core safety boundary. The candidate does not support actors with no possible positive read control. Roles are metadata only, not a policy language. Keep a single read action and reject repeated pairs, unknown references, unknown declaration fields, and unused actors/resources. Bound declaration lists and executed cases at 256, and possible pairs at 4096 before computing deterministic gap lists.

Expose compileContract for normalized metadata and cases, and evaluateDeclaration to retain coverage beside the core evaluation. PASS describes only declared observations and does not imply complete coverage. Do not add policy DSLs, automatic permissions, write operations or dependencies. Revisit limits with measured M3-04/M3-09 evidence.
