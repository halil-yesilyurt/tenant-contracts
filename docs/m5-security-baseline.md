# M5 security baseline

Reviewed 2026-12-09 against main `e6e95943ca12b5010bde60ac2c6ce4e25dfd809b`. [Post-merge CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48295122497) completed successfully. This is a maintainer review of repository configuration and workflow definitions, not an independent source-code or account security audit.

## Observed controls

- Protect main ruleset 29061661 active; deletion and non-fast-forward updates prohibited; squash pull requests, resolved conversations and strict Verify and Package and benchmark checks required. No configured bypass actors. Zero required independent approvals is a solo-maintainer tradeoff, not independent review.
- Six workflow definitions inspected. GitHub-hosted runners, explicit read-only contents permissions (hosted log review additionally uses actions: read), full commit SHA pinning for checkout/setup-node, no persisted checkout credentials. No pull_request_target event, write-scoped workflow permissions or npm publishing workflow observed. This does not verify external Actions policy or eliminate malicious contributor code risk.
- Published manifest has zero runtime dependencies, an explicit file allowlist, no install lifecycle scripts, and an explicit dual-use declaration. CI installs locked development dependencies with scripts disabled and audits them. Published artifact checks remain in the M4 publication record.
- Prior bounded history and hosted log scans are documented in [M4 security review](m4-security-review.md). Repeat against the current reachable refs; do not treat heuristic results as proof that secrets never existed.

## M5-01 acceptance checklist

- [ ] Verify owner-side account protection and repository alert/Actions settings privately; retain only redacted control status. Check unused sessions, tokens, integrations, recovery options, and package publishing restrictions.
- [x] Repeat reachable-history and retained-log secret review; review all matched patterns within the recorded scope without publishing sensitive values.
- [ ] Review current source boundaries, especially explicitly trusted executable fixture modules, process invocation, Docker isolation, input validation, and reporting. Verify relevant security regression tests. No untrusted fixture execution on maintainer workstation.
- [ ] Review code-scanning and dependency-scanning coverage and applicable findings; review all workflow/dependency updates before merging. Do not relax protection to make CI pass.
- [x] Record incident response procedures and unresolved risks. Do not claim independent audit completion or production readiness.

## Maintainer operating rules

Use a disposable environment without personal credentials for unfamiliar contributor code. Inspect workflow, lockfile, build and install changes before approval; do not run external pull request code locally with privileged Docker or authenticated account sessions. Do not add repository publishing credentials. Preserve staged publishing with interactive 2FA and exact-artifact verification; no unattended direct npm publishing. Never approve a login or publish challenge initiated by someone else.

If compromise is suspected, stop publishing, review account activity using official account pages, revoke affected credentials and sessions, and rotate any exposed credentials at their issuer. Review changes and package versions, notify affected users when warranted, and use private security reporting channels. Deleting a leaked value from Git history alone does not revoke it. Preserve redacted incident evidence; avoid public exploit or credential details.

References: [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use), [npm staged publishing](https://docs.npmjs.com/staged-publishing/), [npm 2FA publishing controls](https://docs.npmjs.com/requiring-2fa-for-package-publishing-and-settings-modification/).

## Follow-up security evidence — 2026-12-09

Current baseline source: `00aa1022933917651fe5c6ef805f91d9f78e9917`. Published alpha.2 source: `61e9558c77aeff7513e2c1d397f5752a5575d423`. The intervening merged changes are documentation-only. [Main CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48318908917) passed both required jobs. [CodeQL on main](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48318909296) passed Actions, Python, and JavaScript/TypeScript analysis. Browser remediation report observed zero open secret scanning, CodeQL, Dependabot and malware alerts; these counts are owner-browser observations, not direct API verification or evidence of vulnerability absence.

### Repository and publication controls

The browser report confirms enabled secret protection/push protection, private vulnerability reporting, future immutable releases, restricted Actions policy, approval of external contributor workflows, read-only default token, no Actions publication credentials, and npm 2FA required with bypass-2FA tokens disallowed. Generic non-provider patterns were not separately available. No new package was published to test settings. The existing alpha.2 release is not retroactively immutable. API independently verified active main ruleset 29061661, empty bypass list, required PR and strict checks, and the separate active tag ruleset 29107499 with `refs/tags/v*`, updates/deletions/non-fast-forward restrictions and no creation restriction. An unintended main update restriction was corrected and the protected PR #74 merged normally. Preserve these controls.

### Secret review

- [History run 48319426889](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48319426889): 50 fetched refs, 49 unique heads, 1,464 reachable objects (486 blobs, 282 commits, 696 trees), no binary or oversize skips. All 31 flagged blobs were retrieved separately; all 33 matching assignments were the known fixed synthetic protocol discriminator, not credentials.
- [Hosted log run 48319435427](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48319435427): complete listing of 252 runs, 249 attempts scanned, 747 entries and 20,811,066 bytes, no unavailable attempt and no attempt cap reached. Two then-noncompleted runs and the current scan were excluded. Three runs contained six generic assignment matches; separate review confirmed all six were the same fixed synthetic discriminator. No other covered pattern matched.
- These bounded heuristic scans cannot establish absence of all secrets, cover unreachable or deleted objects/logs, or replace secret scanning.

### Source boundary review

Maintainer inspection covered CLI JSON input and trusted module loading, local Docker transport and example fixture lifecycle, loopback HTTP collector, PostgreSQL validation and read-only SQL gate, evidence normalization, declaration compilation, report provenance and JUnit escaping, cancellation and teardown. The current design has bounded input/output and concurrency, restricted identifiers, explicit trusted provider and transport boundaries, and positive controls; the final main CI includes security regression tests. No indication of credential exfiltration or a hidden backdoor was identified in the reviewed paths. This is not an independent audit, adversarial host test, or proof that all defects are absent. The module passed to `--trusted-fixture` executes with the invoking user's privileges; Docker daemon, CLI/PATH, process environment and trusted providers are not sandboxed. No production or arbitrary remote targets are supported.

### Supply-chain review

The three lockfiles contain 111 root, 62 Vitest experiment and 16 remaining-producer experiment non-root entries (189 total). Every entry has a version and integrity field and resolves to the canonical npm registry. The optional Vitest experiment dependency fsevents declares an install script; all CI installs use `--ignore-scripts`. The root manifest declares no runtime, optional or peer dependencies and no install/publish lifecycle scripts. The latest Verify job reports successful low-threshold audits across the root and both experiment environments. Add monthly Dependabot version-update coverage for both experiment directories with a small PR limit; continue reviewing every proposed dependency or workflow change before merge. Lock integrity is not proof that upstream code is trustworthy.

### Outstanding owner and release gates

The owner must privately confirm account sessions, recovery readiness, credentials and third-party application access. Browser review showed broad app repository access and pending permission expansions; do not accept them or modify other-project access without explicit review. Do not record personal account inventory in the public repository. Independent developer feedback, independent security review, naming clearance, and stable-release approval remain open. This follow-up does not close M5-01 or approve new publication.
