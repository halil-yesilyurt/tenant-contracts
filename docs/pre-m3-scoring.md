# Pre-M3 scoring scaffold (P3-02A)

Status: private internal experiment; not participant-ready. Related to [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19) and [protocol](pre-m3-validation.md). Decision remains REVISE. No production M3 development.

## What this change checks

Run `npm ci --ignore-scripts` followed by `npm run test` (or the full `npm run check`). The new tests use the existing built-in Node runner and compiled M2 modules; no dependency or CI workflow changes.

- Two fictional forms (documents/attachments and reports/exports), each with three actors and two tenants.
- Initial nine read cases, then twelve after adding a resource, followed by exactly one permission expectation change. Both workflows exercise 18 or 24 layer observations respectively.
- Independently specified policy simulation and explicit expectation matrix. The ordinary workflow uses reusable assertions and report grouping, while the candidate uses existing prototype classification, report and summary modules. Both share the observation/control plumbing and study-specific preflight.
- Per-case/layer oracle checks the complete sanitized result, not just equality between the two workflows. Stale permission, single-layer regression, missing resource, identity fault, unavailable observation, failed positive control and unverified cleanup must remain non-passing.
- Invalid input cases, missing mappings and own-item control definitions reject before observation. Simulated raw markers are excluded from the classified report.

This is a deterministic design/dry-run scaffold, **not** an actual PostgreSQL/HTTP fixture or a measurement of developer effort. Its mappings are structural data only; physical identity/route binding is not exercised, its transport and cleanup states are injected, and the two workflows intentionally reuse common test infrastructure. The current oracle consumes known reference cases in test code; a participant's modified expectations must never serve as their own grading reference. The test code and answer keys are not distributable starter packs. No participant data, time savings, new external-tool interoperability or adoption evidence is collected.

## Next P3-02B work

1. Construct an isolated real PostgreSQL + loopback HTTP fixture with the two isomorphic forms, actual actor/resource mappings, existing safety controls, one additional resource type, and the owner-only policy change. Reuse existing infrastructure where practical without changing M2 behavior. Verify resource ownership, ordinary identities, fixture existence, actual transport and cleanup. Ensure separate SQL and HTTP authorization paths.
2. Separate participant starter packs (ordinary and candidate) from an independently maintained grader, with equivalent initial assertions and diagnostics. Freeze starter revision and reference outcomes. Grade each participant's submitted cases against the independent expected matrix, including missing/duplicate cases, rather than trusting their declared expectations or statuses. Check actual owner-item controls, not merely declared same-tenant cases.
3. Check equivalent setup instructions, form/fault assignment, export contents, and dry-run the tasks on a clean machine. Record deviations and setup burden. Keep materials private until the owner approves synthetic-only distribution; no participant recruitment yet.
4. Only then proceed to independently executed SQL/HTTP producer experiments and paired sessions. See the protocol for the fixed thresholds and release gates.

CI verifies the internal scaffold and existing M2 suite. A green build is not evidence of the revised product hypothesis.
