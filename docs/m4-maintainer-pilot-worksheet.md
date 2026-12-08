# Maintainer pilot — execution worksheet

Refs #49, #47, #19. Prepared 2026-12-08 against main f3eeff851195e5afcba1f481bd022e2b79c9aefc. Do not start the timed pilot until the candidate revision is frozen and the owner has accepted the protocol. This worksheet records owner observations, not generated or independent participant evidence. Baseline automated owner acceptance is already recorded in [M4 acceptance](m4-maintainer-acceptance.md); do not repeat that entire run solely for the pilot. Independent participants 0/3; historical REVISE remains unchanged.

See [owner acceptance runbook](m4-owner-runbook.md) for the consolidated technical check and guided pilot.

## Procedure

Use separate empty working directories and owned synthetic fixtures. Follow the shipped installation guide for the first-use task; do not read the expected results column before attempting diagnosis. Record active human time separately from machine wait; pause the human timer while commands run. Record command count, edited files/fields, errors, documentation consulted, hints or assistance and actual output status. Avoid credentials or full host metadata. If a task is blocked, stop rather than weakening a safety gate. For the maintenance pair use the existing exported ordinary and candidate workflows described in [pre-M3 owner pilot](pre-m3-owner-pilot.md); use fresh exports, alternate order and record prior exposure. Historical prototype exercises are not automatically evidence for the final installed candidate. The shipped local fixture supports only 2/4/8 tenants with one actor per tenant; do not require unsupported three-tenant or arbitrary-role live fixtures or weaken target checks. P03 is an explicit offline declaration/evidence task, not a live role-mapping validation.

| ID | Task prompt (owner) | Acceptance (reviewer) | Status |
| --- | --- | --- | --- |
| P01 | Install the packed candidate and run the documented example in an empty consumer | Four pairs, eight PASS, verified cleanup, no undocumented command needed | Guided technical pass; friction not measured |
| P02 | Expand from two to four tenants and add their resources to the explicit matrix; use the existing four-tenant trusted fixture | All sixteen pairs and both layers covered, own/cross expectations correct | Guided technical pass |
| P03 | Add a second actor/role for a tenant with explicit mapping using the bounded offline evidence API; the shipped live fixture does not support arbitrary actors | All intended cases and positive controls, no implicit permissions; offline-only limitation recorded | Not run |
| P04 | Change one declared permission; run again | Stale/mismatched expectation fails on the intended case, no silent PASS | Guided technical pass |
| P05 | Investigate a supplied database-only regression report | Identify affected layer, case, expected and observed access, next check | Guided technical pass; owner diagnosis pending |
| P06 | Investigate a supplied HTTP-only regression report | Same rubric, correct layer and cause | Guided technical pass; owner diagnosis pending |
| P07 | Diagnose disagreement between layers | Distinguish known access disagreement from unknown evidence | Guided technical pass; owner diagnosis pending |
| P08 | Investigate missing inventory and failed control | INCONCLUSIVE/ERROR rather than verified deny or PASS | Guided technical pass; owner diagnosis pending |
| P09 | Wire the CLI into a disposable CI-like command and produce JUnit | Preserve nonzero exit and failure/error elements | Guided JUnit regression pass; owner CI wiring pending |
| P10 | Reuse an existing verified producer workflow | Import explicit observations, preserve cleanup and diagnostic semantics | Not run |
| P11 | Install previous private baseline and current candidate in separate consumers | Verify compatible supported behavior or document migration; no invented public release | Guided init/validate compatibility pass for prior optimized package |
| P12 | Diagnose a malformed declaration | Exit 4, no target activity, actionable documentation | Guided invalid input pass; owner feedback pending |

## Evidence record (copy per task)

- Task ID / exact candidate and baseline revisions:
- Workflow / order / prior exposure:
- Observed outcome / exit status / report summary:
- Human active seconds / machine wait seconds:
- Commands / steps / edited files and fields:
- Errors / diagnosis / next inspection step:
- Documentation gaps / assistance:
- Disposition: pass, fail, blocked, not run, or not applicable with reason:

Reviewer checks correctness independently against the preregistered acceptance in the linked protocol. Do not count CLI success alone as human acceptance. The owner may perform a short group at a time; no external recruitment or distribution. Follow-up fixes require regression tests and repeat relevant tasks at the new revision. No comparative developer-effort claim from one maintainer.

## Owner technical task evidence — 2026-12-08

Exact installed #60 package SHA-256 `d387b7271b58ebabfd32a2aaadbfea361bf2c650de93653694dd1ea48fac200d` at revision `303a3173e55eacf5a15077cc4b0b35181b068a2b`. P01: separate consumer installed offline in 291 ms, full four-pair declaration and eight PASS, cleanup succeeded. P02: guided generated matrix and owned four-tenant fixture, `--jobs 2`, 16/16 declared pairs, 32 PASS, zero FAIL/INCONCLUSIVE/ERROR, cleanup succeeded. P04: owner copied and manually edited cross-a-b expectation deny to allow; secure fixture denied in both layers; 6 PASS, 2 FAIL, no errors or inconclusive, coverage 4/4, cleanup succeeded, exit 1. The unexpected expectation was identified in both reports. No active human timing, independent authoring effort or independent diagnosis evidence provided; guided assistance recorded, not independent validation. Keep P03 and P05–P12 pending. A follow-up fixture startup optimization #62 is not yet accepted; retain this revision-specific evidence and repeat affected acceptance if the shipped package changes.

## Final installed candidate: guided diagnosis scenarios

Owner terminal transcript, final packed candidate SHA-256 `1056576b15d67ef007a486f92b36955a47d4ba6f6332fd8180834d3ff6194695` from accepted revision `679bea9a823513aef649dd78bb8006b7aab72e4c`. Separate empty consumer installed offline in 283 ms. Guided tasks P05–P08 used a two-tenant four-case synthetic declaration and one owned fixture per run. Database regression: 6 PASS/2 FAIL, only PostgreSQL cross-tenant observations allowed instead of denied, both disagreement flags true, exit 1. HTTP regression: 6 PASS/2 FAIL, only HTTP cross-tenant observations allowed instead of denied, both disagreement flags true, exit 1. Missing resource: 2 PASS/6 INCONCLUSIVE, missing fixture and dependent positive-control reasons, exit 2. HTTP authentication: 5 PASS/1 INCONCLUSIVE/2 ERROR, identity-unverified and dependent positive-control reasons, status disagreement true but access disagreement false for unknown evidence, exit 3. All four declared matrices complete and all four cleanups succeeded. This verifies the actual guided CLI behavior and diagnostics, not the owner's unaided interpretation, elapsed human time or comparative maintenance effort. Subjective clarity feedback not yet provided; P03/P09–P12 owner tasks pending. Independent participants remain 0/3. No raw host paths retained.

## Additional owner CLI checks

Final installed package 1056576b15d67ef007a486f92b36955a47d4ba6f6332fd8180834d3ff6194695: P09 guided JUnit database regression returned exit 1, valid-looking XML with nine testcases, two PostgreSQL failures, zero errors/skips, complete coverage and cleanup testcase. Actual owner CI configuration not exercised; automated CI XML parsing separately verified. P11 compared earlier optimized installed candidate (d387b727...) with final package: init and validate output diffs both returned 0. This is limited CLI compatibility evidence, not full migration from the earlier 5bc36cb baseline or all APIs. P12 malformed empty object returned INVALID_DECLARATION and exit 4; no live run requested. Diagnostic is generic; owner subjective clarity feedback not provided. Ten of twelve guided technical scenarios exercised at least partially; P03 and P10 remain owner tasks. Human diagnosis, authoring time, comparative effort and unassisted first use remain unmeasured. Independent participants 0/3.

## Final automated installed API supplement

[Final evidence CI 48148386035](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48148386035), exact head 429054332aa2c8a25496b323d95427fe565341bf, offline installed byte-identical accepted tarball SHA-256 1056576b15d67ef007a486f92b36955a47d4ba6f6332fd8180834d3ff6194695. New P03 test explicitly adds admin and member in one tenant, six pairs, 12 PASS, no implicit cross-tenant privileges. New P10 node:test offline raw synthetic producer test asserts HTTP-only disagreement, nonpassing cleanup and incomplete evidence rejection. 2/2 passed; no live arbitrary-role support claimed. Existing real pgTAP/pgrls-test/Vitest/Playwright CI remains the separate interop evidence. This completes the supplemental engineering checks, not the remaining owner P03/P10 exercises or comparative human effort, independent 0/3. Do not retroactively convert automated evidence into human pilot completion.
