# Pre-M3 decision record (P3-05, evidence cut 2026-12-07)

Related to [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19). Follow the thresholds in [pre-m3-validation.md](pre-m3-validation.md); no threshold changes. **Current disposition: REVISE — technical feasibility established, comparative human benefit and independent demand unproven.** Do not authorize product M3, publication, or visibility changes from this record.

## Verified technical evidence

| Work | Evidence | Outcome |
| --- | --- | --- |
| P3-01 protocol | [PR #20](https://github.com/halil-yesilyurt/tenant-contracts/pull/20) | Merged; prospective threshold and comparison plan |
| P3-02A | [PR #21](https://github.com/halil-yesilyurt/tenant-contracts/pull/21) | Merged; simulator and independent scoring |
| P3-02B | [PR #22](https://github.com/halil-yesilyurt/tenant-contracts/pull/22) | Merged; actual PostgreSQL/HTTP evidence |
| P3-02C | [PR #23](https://github.com/halil-yesilyurt/tenant-contracts/pull/23) | Merged; separate RLS tables, mapping and editable data |
| P3-02D | [PR #24](https://github.com/halil-yesilyurt/tenant-contracts/pull/24) | Merged; standalone exports, blinded diagnostic reports |
| P3-03 | [PR #25](https://github.com/halil-yesilyurt/tenant-contracts/pull/25), [PR #28](https://github.com/halil-yesilyurt/tenant-contracts/pull/28) | Complete in defined scope; pgTAP, Vitest, pgrls-test and Playwright Core actual producer experiments passed |
| P3-04 preparation | [Participant session kit](pre-m3-participant-session.md) | Prepared; offline timed-run fix [PR #27](https://github.com/halil-yesilyurt/tenant-contracts/pull/27) merged after exact-head CI; no human pilot, participants or distribution |

PR #24 exact-head `468bf6cc05a62a55f4c439650a25592102fb36ef`, [CI 47870386958](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47870386958): 45/45 unit, 26/26 integration and 2/2 Vitest passed, zero npm audit findings; integration suite 236.02 seconds. Main squash commit `5575ab83fe7f5ea6e042738cbdb6035831aded2c`. PR #25 exact-head `af32d4b38662094149a3abfc6642666d3ed91b02`, [CI 47871645644](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47871645644): 45/45 unit, 26/26 integration, 3/3 Vitest (2 compatibility cases plus 1 independent producer experiment encompassing 7 scenarios), zero npm audit findings. Independent producer run 16.92 seconds; integration suite 221.92 seconds. Main squash commit `0c98a61c1ea18bdc6ca085a3324566b749b8e5b5`. PR #27 exact-head `e64359d79902ade05c63a710b672af32591f0a84`, [CI 47872476643](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47872476643) passed, including real clean-directory runs with cached pinned image. Its changes were disjoint from #25; combined squash commit `943bd1dbe5ba708b11228fd9f9accd5353d7f882`. PR #28 exact head `6b0123f5a9250ac8b365df762d562e223b409cd0`, [CI 47876906438](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47876906438): 45/45 unit, 26/26 integration, 3/3 Vitest and 1/1 remaining-producer experiment, 75/75 total, zero npm audit findings. Main squash `311f7c5c7043497385c4ec79732c7a1c9b64b095`; [post-merge CI 47878101331](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47878101331) successful. Both producer pairs each cover nine scenarios. These counts are test executions, not participant sessions. CI duration is not active human authoring time.

## Decision gates

| Gate | Evidence available | Result |
| --- | --- | --- |
| Equivalent synthetic correctness and safety | Secure, changed permissions, base/added resource faults, missing fixture, invalid identity, transport, control and cleanup tests; separate export checks | Automated scope verified |
| 3 independent valid paired sessions | 0 enrolled / 0 completed | Not measured |
| >=20% median paired active-time reduction, >=2/3 favor E | No human timings | Not measured |
| <=5 min median extra setup, mapping/expectation burden no worse | Equal logical scope in controlled comparison; no human observations | Not measured |
| No worse diagnosis, correctness and safety in human study | Automated parity only | Not measured |
| Independent concrete need and trial interest >=2/3 | Public problem signals are not independent interviews or demand | Not measured |
| Actual independent SQL and HTTP producer execution | PR #25/#28 verified pgTAP 1.3.4, Vitest 5.1.2, pgrls-test 0.6.3 (pg 8.23.1), Playwright Core 1.65.2, explicit evidence and positive/negative cases | Defined technical scope verified; not general compatibility |
| Owner agreement | No explicit external distribution approval or product M3 gate approval recorded | Not established |

## Product position and trade-off

The narrow hypothesis is an evidence correlation model for teams already maintaining database authorization and application endpoint tests. It is not a replacement for pgTAP, pgrls-test, Vitest, Playwright or ordinary shared table-driven assertions. The evidence to date establishes that explicit verified results can distinguish a layer regression from inconclusive access, and ordinary helpers can achieve the same outcome on these exercises. It does **not** establish superior maintenance effort, unique capability, actual demand, or a market.

The current prototype is useful research and a reproducible portfolio experiment even if no separate package is ultimately justified. Do not expand its scope merely to justify prior investment. Do not label a missing demand signal as a negative observed interview result.

## Bounded remaining action

Combined implementation main CI is verified. Use the [owner pilot checklist](pre-m3-owner-pilot.md) for one unscored local human pilot; after owner authorization and manual export review, perform the preregistered 3–4 independent paired sessions. Preserve all anonymous rows, including incomplete or unsuccessful sessions, and apply the unchanged decision thresholds. If those sessions cannot be obtained, keep the product gate blocked rather than adding more speculative features or fabricated measurements. If ordinary helpers suffice or the bounded study gives no independent need, STOP; if every gate is positive and owner agrees, PROCEED with the narrow evidence-model scope; otherwise document a bounded REVISE or STOP decision based on observed evidence.

P3-04 is not complete. P3-05 is a documented current disposition, not a claim of a final positive gate. Issue #19 remains open; release issue #5 remains separately gated. No external invitations or materials have been sent, and the repository remains private.

## Subsequent owner decision (2026-12-07)

The historical evidence and REVISE disposition above are retained unchanged, including the original conditional recommendations. The owner has explicitly authorized bounded M3 product development despite the unresolved positive evidence gate. See [ADR 0002](adr/0002-owner-authorized-product-core.md). Independent sessions remain 0/3; no human maintenance-time or demand claim is supported. The owner reports 26/26 automated WSL integration tests and 36/36 initial observations, with six paired execution samples (median candidate 2298.5 ms, ordinary 2645.5 ms). These are owner-reported automated measurements, not independently verified human evidence or general performance superiority. #19 remains open; release #5 and all distribution/visibility approvals are separate.
