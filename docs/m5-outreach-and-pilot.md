# M5-06/07/08 — Editorial, outreach and independent pilot

Two editorial drafts are prepared: [two-layer isolation testing](articles/tenant-isolation-two-layers.md) and [authorization evidence in CI](articles/authorization-evidence-ci.md). Both identify maintainer affiliation, distinguish published alpha.2 from candidate evidence, link primary sources and avoid speed, security or adoption guarantees. Review against the exact release and actual site URL before external publication.

## Outreach plan (not sent)

Prioritize direct opt-in developer feedback over broad promotion. Candidate channels: the maintainer's own technical blog, a relevant professional-network post, and a community whose current rules explicitly allow a disclosed relevant project discussion. Verify rules at publication time. Do not mass-post, automate DMs, create fake engagement, open unrelated GitHub issues, request stars or insert links into unrelated answers. No outreach before private account security and promotion approval.

Draft announcement (not published):

> I'm maintaining Tenant Contracts, an experimental TypeScript toolkit for explicit tenant read-access checks across PostgreSQL and HTTP. It currently supports an authorized disposable local synthetic fixture and evaluation of explicit evidence from trusted producers. I'm looking for feedback on whether a shared matrix and clear failure/inconclusive reporting help compared with ordinary tests. The preview is not a production scanner; limitations, reproducible tests and benchmark methodology are in the repository: https://github.com/halil-yesilyurt/tenant-contracts.

## Independent pilot

Reuse the original [participant session](pre-m3-participant-session.md), [scoring](pre-m3-scoring.md) and historical [decision](pre-m3-decision.md). Do not overwrite the REVISE decision or lower the original acceptance thresholds. Recruit at least three independent developers through explicit consent; maintainer and AI runs are separate evidence. Ask for comparison against their usual shared-table approach. Use disposable synthetic fixtures only, no real data or credentials. Stop on unexpected environment/security issues. Collect only consented anonymized outcomes: task completion, setup and authoring time, false-green/false-red observations, correctness, friction and qualitative preference. Report raw counts, limitations and withdrawals. Do not present invitations or uncompleted sessions as participants.

The one owner-supplied preliminary AI discovery response did not mention Tenant Contracts. It is separate from independent developer validation. Full controlled discovery and host skill tests remain open.

## Approval and records

No message sent, post published, participant recruited or independent pilot run by this preparation. Track each approved activity and actual response in #73, separate preparation from delivery, and preserve private reporting for security findings.
