# Proposed first experimental preview — not approved for distribution

Candidate package identity: @halilyesilyurt/tenant-contracts. Proposed version 0.1.0-alpha.1, MIT, Node.js 24, ESM, CLI tenant-contracts. Current private manifest 0.0.0 remains unchanged. Confirm corrected registry status and official trademark screening before deciding. No release, tag, npm publish, or public visibility change.

## Draft release notes

Tenant Contracts introduces explicit tenant read-access declarations and correlated PostgreSQL/HTTP evidence for authorized, disposable local synthetic tests.

- Declarative tenants, actors, roles, resources and expected access; no implicit privileges.
- Verified read-only PostgreSQL and loopback HTTP observations, actor-isolated batching, bounded concurrency and lifecycle checks.
- Typed ESM API and CLI with terminal, JSON and JUnit reports and deterministic exit codes.
- Fail-closed handling of missing evidence, failed identity, positive controls and cleanup.
- Zero runtime dependencies. Tested Linux x64/Node 24 and owner WSL2. No production or remote target support.
- Matched benchmark and test evidence in repository documentation; no universal speed or security guarantee.

Experimental scope: no stable API guarantee, independent participants 0/3, no independent security audit or market-demand claim. Earlier research decision REVISE remains.

## Release sequence — owner approval required

1. Finish engineering evidence; verify final exact commit and shipped tarball. Keep private until owner explicitly approves visibility and accepts residual risks.
2. If preview gate ADR 0004 is accepted, verify account identity, 2FA, name and trademark review; decide GitHub-only preview versus npm distribution. Do not publish automatically.
3. Immediately after authorized public visibility, enable Protect main ruleset targeting default branch: deletion/force-push blocks, linear history, required PR, zero approvals while solo maintainer, Verify and Package and benchmark required. Verify actual enforcement and check names.
4. Before an approved npm publication, recheck policy and add applicable contentPolicy.class dual-use, retain DISCLOSURE, choose actual name/version and update all affected import/install instructions, lockfile, manifest, package allowlist expectations, offline consumer tests and changelog together. Rebuild/retest and obtain new hash. Never imply old private tarball is the new release artifact. Use interactive 2FA or approved staged publishing; no unattended direct dual-use publishing.
5. Review public metadata, release notes, security reporting, package contents, and explicit owner authorization again. No outreach or publication authorized by this document.

## Metadata preparation — 2026-12-09

Owner requested metadata preparation and emphasized supply-chain safety. Prefer provisional unscoped `tenant-contracts` for simpler installation; retain scoped fallback if unavailable. Manifest remains private; version 0.1.0-alpha.1, public access/next tag configuration, canonical registry and dual-use declaration prepared. No publishing workflow, credentials, stage submission, public visibility or release approval. Require fresh registry probe, low-threshold dependency audit, exact tarball hash and clean installed tests. Review candidate bytes before separately approved staging; require interactive 2FA approval and disallow direct token publishing. Later consider stage-only OIDC trusted publishing, never direct dual-use OIDC publication. Recheck name/legal gate and owner acceptance before removing private flag. The unscoped name and `next` tag are proposals, not reserved identities. A first preview may also receive the registry's default tag behavior; verify before publication, and explicitly document prerelease installation by exact version.

## Public repository and final artifact preparation — 2026-12-09

Owner selected unscoped tenant-contracts and made GitHub public. Protect main ruleset 29061661 verified active, default branch, empty bypass, squash-only PR, resolved conversations, deletion/force-push prevention, strict up-to-date checks Verify and Package and benchmark from GitHub Actions. Owner WSL npm 11.21.3, Node 24.23.0, official registry, npm whoami halilyesilyurt; unscoped public metadata 404 at owner check. Owner requested continuation into release preparation. Prepare publishable manifest through protected PR, with no automatic publication, no publishing credentials in CI, no direct publish. Registry stage and final approval remain separate; exact artifact must match final main CI hash. Name clearance remains incomplete; independent validation 0/3. No claim of legal clearance or stable production support. First release uses next tag; plain install behavior depends on registry dist-tags, verify rather than promise latest.

## Published preview record — 2026-12-09

Historical proposals above are superseded by actual owner publication, not retroactive acceptance of all research or legal gates. Source commit `20500a894394884544822bad30d832d00143e4ba`, main CI 48186020908 successful; PR #67 and supplemental CI successful. Owner WSL build, staged download and public registry pack match CI SHA-256 `8e8909f044f8ed38eee79c1a2ee313bbb702d790bc20b9965e145d44fc01c504`, SHA-1 `1657a137336ec6e138b2b0b97624c36c730af921`, 42 files, 39372 bytes. Staged CLI approval returned E404; owner web approval reported publication success. Registry exact version and next-tag install verified; latest initially resolved to the staging placeholder, then both latest and next verified as 0.1.0-alpha.1. Bare install and CLI version verified in clean WSL consumer, zero runtime dependencies and zero audit findings at test time. Published bytes remain immutable; the CLI help retains the historical private-candidate wording, to correct in a future version. No independent security audit, complete trademark clearance or independent developer validation. GitHub release/tag must identify the exact published source commit, not this subsequent documentation change. ADR 0004 formal disposition remains outstanding.

## Alpha.2 publication record — 2026-12-09

The maintainer published `tenant-contracts@0.1.0-alpha.2` through npm staged publishing after local and CI artifact verification. Source commit `61e9558c77aeff7513e2c1d397f5752a5575d423` (PR #71); [main CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48291039676) Verify and Package and benchmark passed. CI, owner WSL build, staged download and public registry pack matched SHA-256 `2c6a4b5389d545375c2c2c7a9dd5c5ffb94f942cec72dd3911744264b3eb1f19`. Registry SHA-1 `61560cfbffec7ff141967cb4d53cc333e0bce92e`; 42 files, approximately 40.1 kB packed. The owner confirmed registry visibility and an empty staging list. At initial post-publication verification, `next` resolved to alpha.2 and `latest` to alpha.1.

A fresh WSL consumer installed `tenant-contracts@next` with scripts disabled, resolved alpha.2 with zero runtime dependencies and zero audit findings at test time. CLI version and experimental-preview help were correct; the ESM import exposed 11 named exports. This is maintainer smoke verification, not independent validation. The published tarball is immutable and includes documentation written before publication; subsequent source documentation corrections do not change the published bytes. Any alpha.2 GitHub tag must point to the exact source commit above. Independent developer validation, independent security audit, full naming clearance and formal ADR 0004 disposition remain outstanding.
