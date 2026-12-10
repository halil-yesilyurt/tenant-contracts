# Release readiness

## Historical alpha.2 status — 2026-12-09

The owner published `tenant-contracts@0.1.0-alpha.2` through staged publishing. Clean registry installation and artifact integrity were verified. See [alpha.2 publication evidence](m4-preview-release-plan.md#alpha2-publication-record--2026-12-09). The first alpha has its own matching GitHub prerelease. This is not stable release approval, trademark clearance, independent validation or an independent security audit. [Issue #5](https://github.com/halil-yesilyurt/tenant-contracts/issues/5) tracks unresolved release-readiness dispositions; [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19) tracks independent feedback.

## Current disposition — 2026-12-10

Alpha.3 publication and artifact verification are recorded in [the publication record](m5-alpha-3-publication.md). The [documentation website](https://halil-yesilyurt.github.io/tenant-contracts/) is live. [Alpha.4](https://github.com/halil-yesilyurt/tenant-contracts/releases/tag/v0.1.0-alpha.4) is published with documentation-only changes; both npm distribution tags resolve to alpha.4. Stable release remains NO-GO; independent developer/security review and naming clearance remain unresolved. See [M5 tracker](https://github.com/halil-yesilyurt/tenant-contracts/issues/73) for current open work rather than historical issue status.

## Historical pre-release review

The following records the original gate before publication; it is not a current package status or a completed checklist.

Review date: 2026-12-07. Status: blocked pending evidence. M2 concluded with a REVISE decision; owner-authorized M3 development does not establish a positive research result. The independent evidence gap remains open in [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19). No publishing automation is enabled.

## Policy and naming

- GitHub's [Acceptable Use Policies](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies) permit legitimate security research; they do not provide advance approval of this repository.
- npm's [dual-use policy](https://docs.npmjs.com/policies/dual-use/) permits legitimate dual-use packages with additional requirements. Conservatively plan for this classification and reassess against actual capabilities before release. If applicable, include contentPolicy.class = dual-use in package.json and DISCLOSURE at the root of the shipped tarball. Retain the declaration in later versions unless npm approves removal.
- For dual-use packages, direct unattended OIDC publishing is not permitted; use interactive 2FA or [staged publishing](https://docs.npmjs.com/staged-publishing/) with 2FA approval. Never bypass review. Confirm support for first-time scoped publication before configuring trusted publishing.
- Repository name is provisional. Proposed npm identity: @halil-yesilyurt/tenant-contracts, conditional on verified scope ownership. A [scope](https://docs.npmjs.com/getting-started/scoped-packages/) separates package namespaces but does not grant trademark rights.
- Registry availability, scope ownership and trademark searches (WIPO, EUIPO/TMview, USPTO, TÜRKPATENT) remain unverified. Record dated results before release. Do not claim clearance from search-engine silence.

## Release gates

- [ ] Independent comparative benefit/demand assessed; historical REVISE remains. Owner authorization for development is not release approval.
- [ ] Supported runtime/platform matrix validated; documented install and first-use instructions tested in clean environments.
- [ ] Positive and negative controls, failure semantics, fixture teardown and integration tests pass.
- [ ] Independent developer feedback and authorized pilot results recorded.
- [ ] Dependency licenses, notices, lockfile, vulnerability findings and package contents reviewed.
- [ ] Verify npm scope, package name, trademark searches and policy classification.
- [ ] Review entire Git history, branches, issues, PRs, logs and artifacts for sensitive data before making repository public. GitHub notes that Actions history and logs become visible after a private-to-public change.
- [ ] Review branch rules, minimum CI permissions, vulnerability reporting and repository settings available under the account's plan.
- [ ] Inspect packed tarball and install it in an isolated clean project; no private code, secrets or unrelated files included.
- [ ] Explicit owner approval for public visibility and first release; verify current policy and complete 2FA when required.

No mandatory hosted runtime is planned. Private-repository CI consumes plan allowances; verify quotas before expanding matrices. GitHub Releases can distribute reviewed artifacts separately, but are not a way to evade npm policy.

References: [visibility changes](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility), [secure Actions](https://docs.github.com/en/actions/reference/security/secure-use), [npm name guidelines](https://docs.npmjs.com/package-name-guidelines/).

## Historical M3 package candidate

At that historical stage the local package stayed private with provisional name tenant-contracts and version 0.0.0. Explicit ESM exports, types, CLI bin and tarball allowlist are candidate preparation, not registry availability, policy clearance or release authorization. The automated clean-install and package inspection are M3 technical gates; M4 still reviews full history, final distribution manifest, policy, licenses, independent pilot and naming. Do not publish or distribute the tarball without approval.
