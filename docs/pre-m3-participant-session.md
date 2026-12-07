# Private participant validation kit (P3-04)

Related to [#19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19), [preregistered protocol](pre-m3-validation.md), and [standalone exports](pre-m3-standalone-packs.md). Preparation only. No invitations sent, no files distributed, no participants enrolled, and no human timing measured. Owner authorization is required before sharing any synthetic export.

## Recruitment and consent

Recruit 3 independent developers minimum, preferably 4, with experience maintaining PostgreSQL/RLS and HTTP integration tests in TypeScript projects. No maintainers, contributors or AI-generated participants. Avoid recruiting people whose prior familiarity with this prototype would bias results. Record an anonymous session ID, experience band and tool familiarity; no names, employers, real project code or credentials in the repository.

Neutral invitation draft (do not send without authorization):

> I'm evaluating two small ways to maintain authorization regression tests across PostgreSQL and an HTTP API. Would you be willing to try two fictional, local exercises and provide candid feedback? Both approaches are experimental; neither is expected to win. The session uses synthetic data only, no access to your company systems, and I would record anonymous task times, correctness and comments with your permission. Participation is voluntary, and you may stop at any time.

Before starting, explain what anonymous data is recorded, that participation is voluntary, no identifying details are needed, and that participants can request withdrawal before anonymized aggregation. Obtain explicit consent. Do not record audio/video or collect unrelated information. The facilitator checks the pack's allowlist and license, verifies only synthetic files, and supplies the assigned pack locally. Do not share the private repository, grader, fault-selection script, other workflow, or answer key.

## Session checklist

1. Confirm eligibility, consent, environment (Linux, Node 24, Docker), absence of external targets, and pack revision. Record any deviation. Use the same machine/environment for both runs. Run an unscored human pilot first (see [owner pilot checklist](pre-m3-owner-pilot.md)) and freeze reviewed packs and grader before enrolling the measured group.
2. Assign in enrollment order: O-A then E-B; E-A then O-B; O-B then E-A; E-B then O-A. Repeat if needed. Alternate the SQL-fault form across cycles. Do not selectively change assignments. With three valid sessions report imbalance.
3. Allow five minutes of familiarization per workflow. Record setup active time separately from waiting. Each workflow has at most 30 active minutes for all three tasks; pause active timer during test waits or unrelated interruption. No AI or external assistance/network during timed tasks. Before timing, pre-pull the pinned image equally for both runs; record this as setup and preserve identical conditions. Merged PR #27 changes exported runners to use the cached image with --pull=never; confirm the pinned image and review export before the pilot.
4. Have participants complete initial run, resource addition, then owner-only change. Save anonymous structured edit counts and grade against the independent reference; do not count automated edits as human data. For diagnosis, provide the corresponding blinded sanitized real-fixture reports, not the selected fault or solution. Score six fields; note that the reports are facilitator-generated, not a participant-run faulty target.
5. Record timeouts and incomplete tasks as unsuccessful. Never omit a slower candidate run to improve the result. Stop on unsafe output; record critical failure. The second workflow begins with a fresh independent export.
6. Ask the neutral questions below only after both workflows. Keep consented quotes anonymous, paraphrase where re-identification is possible. Do not suggest the desired answer.

## Anonymous measurement sheet

Use one row per participant per workflow, with the following fields (blank means missing, not zero):

| Field | Format |
| --- | --- |
| Session ID, order, form, workflow | P01 / first or second / A or B / O or E |
| Eligibility, consent, valid session | yes/no + reason for any exclusion |
| Familiarity / environment / revision | non-identifying short text |
| Setup active minutes / setup commands | numeric / count |
| Familiarization minutes | numeric |
| Task 1 / 2 / 3 active minutes | numeric, total <=30 |
| Setup/test wait minutes and runner seconds | separately recorded numeric values |
| Task 1 / 2 / 3 completed and correct | yes/no each |
| Actor/resource mapping edits / expectation edits | logical and physical counts, separately |
| Setup/helper/report edits | logical and physical counts |
| Diagnosis regression and missing-case score | 0–6 each; report separately |
| Critical failure / incomplete / deviation | yes/no + sanitized reason |
| Recent concrete need and voluntary trial interest | yes/no each + neutral summary |
| Actual follow-through | observed action or not observed |

Neutral interview prompts: What tools do you use now? When did you last change a permission rule or diagnose a cross-layer discrepancy? What took time? Which approach, if either, solved that problem? Could a normal shared helper do the same? What would adopting this cost? Would you voluntarily try this candidate in an authorized local project? What would stop you? Record actual follow-through separately from expressed interest.

## Analysis (frozen thresholds)

Use the protocol as source of truth. Report all enrolled and all incomplete/excluded sessions; no participant data yet. For each completed paired session compute (O active minutes - E active minutes)/O active minutes, O > 0. Report median of paired relative reductions, number favoring E / completed pairs, median paired setup delta, logical mapping/expectation edit counts and diagnostic scores per pair. Candidate must have no worse diagnostic score or correctness/safety; minimum 3 valid paired sessions, median >=20% time reduction, >=2/3 favor E, median extra setup <=5 minutes, no greater median logical mapping/expectation edits. Independent need and voluntary interest must both be demonstrated by at least two-thirds of independent developers rounded up. Treat incomplete sessions as failures; show them explicitly rather than using successful pairs to hide them. If their effect cannot be resolved, do not pass the gate.

Current measured rows: **0**. No demand, time saving, adoption, pilot or completed session is claimed. A synthetic or agent dry run does not count. Once authorized, the next bounded action is one pilot followed by the preregistered 3–4 independent paired sessions; do not extend recruitment indefinitely to seek favorable results.
