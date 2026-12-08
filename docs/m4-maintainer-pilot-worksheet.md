# Maintainer pilot — execution worksheet

Refs #49, #47, #19. Prepared 2026-12-08 against main f3eeff851195e5afcba1f481bd022e2b79c9aefc. Do not start the timed pilot until the candidate revision is frozen and the owner has accepted the protocol. This worksheet records owner observations, not generated or independent participant evidence. Baseline automated owner acceptance is already recorded in [M4 acceptance](m4-maintainer-acceptance.md); do not repeat that entire run solely for the pilot. Independent participants 0/3; historical REVISE remains unchanged.

See [owner acceptance runbook](m4-owner-runbook.md) for the consolidated technical check and guided pilot.

## Procedure

Use separate empty working directories and owned synthetic fixtures. Follow the shipped installation guide for the first-use task; do not read the expected results column before attempting diagnosis. Record active human time separately from machine wait; pause the human timer while commands run. Record command count, edited files/fields, errors, documentation consulted, hints or assistance and actual output status. Avoid credentials or full host metadata. If a task is blocked, stop rather than weakening a safety gate. For the maintenance pair use the existing exported ordinary and candidate workflows described in [pre-M3 owner pilot](pre-m3-owner-pilot.md); use fresh exports, alternate order and record prior exposure. Historical prototype exercises are not automatically evidence for the final installed candidate. The shipped local fixture supports only 2/4/8 tenants with one actor per tenant; do not require unsupported three-tenant or arbitrary-role live fixtures or weaken target checks. P03 is an explicit offline declaration/evidence task, not a live role-mapping validation.

| ID | Task prompt (owner) | Acceptance (reviewer) | Status |
| --- | --- | --- | --- |
| P01 | Install the packed candidate and run the documented example in an empty consumer | Four pairs, eight PASS, verified cleanup, no undocumented command needed | Not run |
| P02 | Expand from two to four tenants and add their resources to the explicit matrix; use the existing four-tenant trusted fixture | All sixteen pairs and both layers covered, own/cross expectations correct | Not run |
| P03 | Add a second actor/role for a tenant with explicit mapping using the bounded offline evidence API; the shipped live fixture does not support arbitrary actors | All intended cases and positive controls, no implicit permissions; offline-only limitation recorded | Not run |
| P04 | Change one declared permission; run again | Stale/mismatched expectation fails on the intended case, no silent PASS | Not run |
| P05 | Investigate a supplied database-only regression report | Identify affected layer, case, expected and observed access, next check | Not run |
| P06 | Investigate a supplied HTTP-only regression report | Same rubric, correct layer and cause | Not run |
| P07 | Diagnose disagreement between layers | Distinguish known access disagreement from unknown evidence | Not run |
| P08 | Investigate missing inventory and failed control | INCONCLUSIVE/ERROR rather than verified deny or PASS | Not run |
| P09 | Wire the CLI into a disposable CI-like command and produce JUnit | Preserve nonzero exit and failure/error elements | Not run |
| P10 | Reuse an existing verified producer workflow | Import explicit observations, preserve cleanup and diagnostic semantics | Not run |
| P11 | Install previous private baseline and current candidate in separate consumers | Verify compatible supported behavior or document migration; no invented public release | Not run |
| P12 | Diagnose a malformed declaration | Exit 4, no target activity, actionable documentation | Not run |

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
