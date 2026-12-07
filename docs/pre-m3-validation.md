# Pre-M3 validation protocol

Date: 2026-12-07. Proposed protocol v1, before participant data collection. Baseline revision: `726b918bc36e2d07eea32e0731ae3c3344eaeb0b`. [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19) remains open; decision remains **REVISE**. This document does not approve M3 or external distribution.

## Hypothesis and alternatives

For teams already maintaining SQL and HTTP authorization tests, a thin evidence model may reduce the effort of maintaining and diagnosing equivalent expectations across layers without replacing their runners or sacrificing trustworthy evidence. The null alternative is ordinary table-driven tests with a small shared helper and existing reporters. If that suffices, do not ship a new package. The M2 comparison has equal expectation/mapping counts and diagnostic parity; it does not establish human-time savings. See [M2 evidence](m2-evidence.md).

### Documentary interoperability review (2026-12-07)

| Tool | Existing capability and adoption route | Candidate experiment / limitation | License (upstream declaration; not a dependency audit) |
| --- | --- | --- | --- |
| [pgTAP](https://pgtap.org/documentation.html), [upstream](https://github.com/theory/pgtap) | SQL assertions and TAP; Supabase [documents local RLS tests](https://supabase.com/docs/guides/database/postgres/testing-row-level-security) | Preserve existing SQL assertions; explicitly map case IDs and independently verified facts into evidence. TAP pass/fail alone cannot establish identity, existence or cleanup. Requires extension provisioning; pg_prove is optional for running TAP suites. | Permissive PostgreSQL-style upstream notice |
| [pgrls / pgrls-test](https://github.com/pgrls/pgrls) | Role switching, transaction-scoped RLS assertions; TypeScript client integrates with pg/postgres.js and Vitest | Prefer existing client for SQL assertions over a new adapter; test role verification and controls in a disposable fixture. Verify exact TS package version, dependency tree, license, and driver compatibility separately. Upstream repo is active but maturity of TS surface is not established. | MIT repository; exact npm tarball not inspected |
| [Vitest](https://vitest.dev/guide/reporters) | Existing runner, JSON/JUnit and custom reporters | M2 ran two locked Vitest 5.1.2 cases. Test independent producer results and explicit case correlation rather than merely running the prototype inside Vitest. No need for a new runner. | [MIT](https://github.com/vitest-dev/vitest/blob/main/LICENSE) |
| [Playwright](https://playwright.dev/docs/api-testing) | Independent API request contexts; standard JSON/JUnit output | Preserve request identity/response checks; emit minimal classified evidence directly from test code. Check skipped/retried tests, transport and cleanup failure. Do not ingest raw traces. | [Apache-2.0](https://github.com/microsoft/playwright/blob/main/LICENSE) |
| [TenantCheck](https://github.com/AvivShpak/tenantcheck) | Explicit HTTP authorization matrices and JSON/JUnit reports | Consider using existing HTTP-specific tooling rather than implementing another HTTP matrix runner. Python setup may add overhead for TS teams. Small upstream project; support and compatibility not established. | MIT repository |

Sources are public documentation, not installation results. No third-party implementations copied; no package added. New actual runs of pgTAP, pgrls-test and Playwright are **not performed**. Check exact artifact versions, notices, transitive licenses, audit and maintenance/release activity before running. Do not infer market demand from stars, downloads, or competing projects.

### Demand signals

- [OWASP authorization regression guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Regression_Testing_Cheat_Sheet.html) and [multi-tenant guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) support the relevance of repeatable tenant-boundary tests, not demand for this package.
- [Supabase RLS test/debug discussion](https://github.com/orgs/supabase/discussions/12269) and [RLS case-study discussion](https://github.com/orgs/supabase/discussions/51878) suggest fixture/test maintenance friction. Self-selected posts, potentially including tool authors, are anecdotal; not independent interviews or evidence of willingness to adopt.
- The existence of mature SQL and generic HTTP test tools is evidence against building an additional runner by default. Public evidence is mixed; the narrow evidence-correlation benefit remains unproven.

## Paired exercise specification

Use two isomorphic fictional applications A (documents) and B (reports). All data is synthetic. No actual company code, external endpoints, production secrets or private repository access for participants. These are specifications for equivalent starter packs, not yet executed or participant-ready code. Freeze reviewed executable packs and hidden scoring fixtures before collecting any data.

Both forms have identical topology: tenants a/b, ordinary actors a1/a2/b1, resources a1-item/a2-item/b1-item with owners a1/a2/b1. In form B rename tenants x/y, actors x1/x2/y1 and resources x1-item/x2-item/y1-item. Resource identity maps independently to synthetic SQL row IDs and HTTP routes; actor identity maps independently to role and HTTP identity. Both forms start with nine read cases (three actors x three resources), six actor mapping entries, six resource mapping entries, and six ownership entries. Baseline expectations (same for SQL and HTTP):

| Actor | a1-item | a2-item | b1-item |
| --- | --- | --- | --- |
| a1 | allow | allow | deny |
| a2 | allow | allow | deny |
| b1 | deny | deny | allow |

Form B uses identical matrix with renamed IDs. Own-item controls must remain passing throughout. No mutation of real data. For each workflow start with a clean copy of the same fixture version, equivalent test coverage, identical runner, same instructions and accessible documentation. Workflow O uses a shared table and reusable independent assertions, including status, observed access, reason and layer-specific output; participants may add a shared report helper. Workflow E uses an explicit contract and thin evidence classification/correlation; no additional runner or automatic generation. Both reuse fixture orchestration and mappings. Include setup, code and diagnostic overhead for both; do not compare against duplicate per-layer tests. No answers embedded in participant instructions.

Three tasks, performed in order on each form:

1. **Add a protected resource**: add a second resource type (attachments in A; exports in B), one synthetic resource owned by a1/x1, independently mapped to SQL and HTTP. Add three read expectations (a1 allow, a2 allow, b1 deny). Implement equivalent controls and mappings. Expected total: 12 cases, 24 layer observations; all PASS on updated secure fixture. Count logical additions and changed locations, including shared setup, ownership, mappings, expectation edits, assertion/helper and report changes. Do not hide candidate overhead in generated code.
2. **Change a permission expectation**: resource a1-item/x1-item becomes owner-only (a2/x2 now denied). The application fixture is supplied with the matching policy change; participant updates tests, not the policy implementation. Exactly one expectation changes, no actor or resource mapping change, own controls remain valid. All 24 observations PASS; a stale expectation must FAIL independently in both layers. Do not change cross-tenant behavior or treat missing rows as a passing denial.
3. **Diagnose a layer-specific regression**: use an unseen local fixture with exactly one verified cross-tenant denial returning allow in one layer (HTTP or SQL; assign by form and balance across orders). The other layer remains PASS, all controls valid. Participant identifies case ID, affected layer, expected/observed access, status and reason, and proposes the appropriate layer to inspect. Also review an unseen missing-resource or unavailable-target observation: it must be non-passing, with no invented access evidence. Cleanup unverified must never yield overall PASS. Answer keys held separately from participants.

Both workflows must be scored against independent reference expectations, including known bad fixtures, omissions, duplicate case IDs, unexpected identity, missing positive control, transport error and sanitized output. The scaffold must demonstrate these controls equally before sessions; any difference in starter correctness invalidates the study, not just the weaker workflow.

## Study conduct and measurement (fixed before data collection)

- Recruit at least three independent developers who have maintained PostgreSQL/RLS plus HTTP integration tests in TypeScript projects; aim for four for balanced assignment. Maintainer, contributors and agent-generated results do not count. Record experience band and tool familiarity without identifying details. Obtain voluntary consent for anonymous notes; no public outreach, invitations or private materials sharing without owner authorization. Use only separately reviewed synthetic packs.
- Allocate in recruitment order: O-A then E-B; E-A then O-B; O-B then E-A; E-B then O-A. Repeat the cycle for additional participants. With three, report residual imbalance. Alternate which form has the SQL fault across cycles; do not change tasks or threshold after observing outcomes.
- Same machine/environment for both runs per participant, same Node version, same documented prerequisites and tool permissions. Give equal five-minute familiarization per workflow, then up to 30 active minutes per workflow. Record setup separately, interruptions, prior knowledge and deviations. Allow editor, terminal, supplied docs and normal local tooling; no AI assistance during timed work, no third-party network or outside assistance. Identical assistance policy for both. Provide a separate unscored pilot for checking instructions; pilot results do not count.
- Active authoring/diagnosis time includes reading, editing, reviewing and interpreting results, excludes installation/test wait and unrelated interruptions. Record setup active minutes, setup commands/steps, wait time, runner runtime, each task active minutes, all logical and physical edit counts, correctness, and diagnostics. Do not use CI duration as human time. Timeout or incomplete work counts as an unsuccessful task, not a discarded data point.
- Diagnostic rubric (0-6, one point each): correct case ID, affected layer, expected access, observed access (or explicit unknown), status/reason, safe actionable explanation. Any raw sensitive marker, false PASS, missing required evidence or cleanup falsely accepted is a critical failure regardless of score. Score with reference outputs; if practical, second reviewer checks anonymized answers without workflow labels.
- After both workflows ask neutrally: current workflow, frequency and actual recent example of duplicated maintenance/diagnosis, whether either approach solves it, what they would use instead, adoption cost, and whether they would voluntarily try the evidence helper in an authorized local project. Record negative feedback verbatim only with consent and sanitize it. Do not equate hypothetical preference with adoption.

### Preregistered directional decision thresholds

These are proposed practical thresholds, not statistical significance or market-validation claims. Freeze after review and before recruitment. Do not silently relax them.

- Minimum three valid paired sessions; four preferred. Both approaches must satisfy all correctness/safety checks. All tasks must finish correctly for the candidate in each counted positive pair; report all recruited, incomplete and excluded sessions and reasons.
- Positive maintenance/diagnosis signal: candidate median paired relative reduction in total active task time at least 20%, at least two thirds of completed pairs favor candidate, no material increase in setup (median >5 active minutes extra is a failure), no greater median logical mapping/expectation edit count, and diagnostic score no worse than baseline for every completed pair. Calculate per-participant (O-E)/O with O > 0; report task-level times and setup separately, and all raw anonymous rows. Do not exclude slow candidate runs to meet the threshold.
- Independent demand: at least two of three (or two thirds rounded up) target developers describe a concrete recent maintenance/diagnosis problem and voluntarily express interest in trying the candidate rather than a normal helper. Record actual follow-through separately; interest is not adoption. No count from online anecdotes.
- Interop: actual local SQL and HTTP producer experiment(s) preserve the full evidence semantics without duplicating the runner, changing the core lock, or relying on ambiguous TAP/JUnit pass/fail. Record failed alternatives and setup burden. If pgTAP and pgrls-test cannot both be run, explain why; do not treat the untested one as compatible. Require at least one independently executed external SQL producer and one independently executed external HTTP producer with positive and negative controls before PROCEED.
- **PROCEED** only if all above positive gates and owner agreement are recorded in #19; scope stays evidence model only. **REVISE** if promising but incomplete/mixed evidence, with one bounded follow-up justified by findings. **STOP** if ordinary helpers/available tools suffice, safety or material burden cannot be addressed, or independent need is absent. Do not extend the experiment indefinitely to chase a positive result. M4 remains separately gated by [release readiness](release-readiness.md) and #5.

## External-tool spike design (next focused experimental PR)

Use a disposable local fixture, explicitly pinned versions and immutable source references. No root runtime dependencies; isolated lock or pinned image only, review dependency licenses/audit before execution. No arbitrary targets or production credentials. Reuse existing fixture safety rules; if an external tool needs a local connection topology change, specify and review it before running, not by weakening the current fixture.

Run pgTAP with existing assertions, then pgrls-test using its documented client/driver; retain exact tool/version, setup commands, environment, sanitized output, controls and teardown. Compare with baseline and record whether integration is possible without replacing assertions. For HTTP, prefer the existing locked Vitest environment and a separate Playwright APIRequestContext experiment if practical. The M2 Vitest execution is evidence of runner compatibility only, not independently generated external evidence.

For each producer: verify secure own/cross cases, a verified layer-specific failure, missing fixture, invalid identity, transport or execution error, incomplete/duplicate records and cleanup. Normalize only explicitly verified observations; stable case IDs and required fields must be provided deliberately. Do not infer access from a test name, HTTP status alone, a skipped test or a generic assertion failure. Raw reports may include sensitive content; use an allowlisted projection and no raw payload storage. A one-off experimental mapping is acceptable; a public adapter/API is not authorized.

## Evidence ledger (empty; no fabricated results)

| Participant | Order / form | Task 1/2/3 active minutes O/E | Setup active minutes O/E | Wait/runtime O/E | Logical + physical edits O/E | Correctness O/E | Diagnostic scores O/E | Concrete need / interest | Deviations |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| None enrolled | — | — | — | — | — | — | — | — | — |

For tool executions record tool/version, source revision, license status, lock/image identity, setup, commands, raw counts, sanitized evidence, failure behavior and cleanup. Current new executions: none. Current independent participant count: zero. Owner approval of external materials and M3: not granted.

## Work sequence

1. Review and freeze this protocol (documentation-only PR).
2. Prepare isolated executable starter packs and independent scoring fixtures with parity checks. Review synthetic-only export and run dry-run before participant recruitment. Do not distribute the private repository.
3. Execute narrowly scoped interoperability experiments, retaining failures as evidence.
4. Collect paired independent sessions and feedback with authorized materials; preserve anonymous raw measurements and deviations.
5. Write decision report in #19. Keep product implementation, CLI, mutation, hosting, package publication and visibility changes deferred. No positive decision from M2 or documentary evidence alone.
