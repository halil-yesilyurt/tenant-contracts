# M5-10 — Preview and stable-release gate assessment

Current published release: 0.1.0-alpha.2. Source improvements since publication include metadata, docs, a packaged Node example and a static documentation preview. Do not change the immutable registry artifact or publish another release without explicit owner approval.

| Gate | Current disposition |
| --- | --- |
| Technical tests and installed candidate verification | Verified for #78 and #79 exact heads; repeat for final candidate |
| Repository and npm protection | Reviewed, private owner account/application-access confirmation remains |
| Independent security review | Not performed |
| Independent developer validation | 0/3 historically verified; REVISE not superseded |
| Independent AI discovery/skill loading | Preliminary owner response only; full evaluation open |
| Naming/trademark clearance | Unresolved; no legal clearance claim |
| Supported platform/API scope | Experimental Node 24, bounded local read-only fixture; no stable API |
| Public documentation and promotion | Preview only; deployment and promotion approval pending |
| Release approval and exact artifact | Not granted for a new release |

Decision: **NO-GO for stable release**. A separately authorized future experimental preview may be assessed after applicable security, naming/policy and exact-artifact gates. Use protected PR, consistent version/lockfile/changelog/docs updates, CI, exact pack hash and verified clean install, then approved staged publication with interactive 2FA. No unattended publication or privilege expansion. Do not confuse successful CI with independent assurance or market validation.

See [release readiness](release-readiness.md), [publication record](m4-preview-release-plan.md), [security baseline](m5-security-baseline.md), [pilot protocol](m5-outreach-and-pilot.md), and [M5 tracker](https://github.com/halil-yesilyurt/tenant-contracts/issues/73).

## Candidate preparation — alpha.3

The candidate source version is 0.1.0-alpha.3, with matching root lockfile version and unreleased changelog. Published installation examples intentionally continue to pin alpha.2 until registry verification. Candidate tarball filenames refer to alpha.3. No tag, release, stage submission or publish is authorized. Follow the [owner acceptance runbook](m5-owner-acceptance.md) before any promotion. A separate post-publication documentation reconciliation is required after the registry and release tag are verified.

## Published alpha.3 — 2026-12-10

The historical candidate preparation above is superseded for distribution status by the [alpha.3 publication record](m5-alpha-3-publication.md). Owner registry checks verify both tags at alpha.3 and the installed live example passed. This does not establish independent security assurance, naming clearance, full owner account review or independent developer acceptance. Stable remains NO-GO. No further publication is authorized.

## Current preview — alpha.4

Alpha.4 is published on npm (latest and next) and as a matching immutable GitHub prerelease. The documentation-only release preserves the alpha.3 runtime and scope. Stable remains NO-GO pending the existing independent gates.
