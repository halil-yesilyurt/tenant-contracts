# M5 security baseline

Reviewed 2026-12-09 against main `e6e95943ca12b5010bde60ac2c6ce4e25dfd809b`. [Post-merge CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48295122497) completed successfully. This is a maintainer review of repository configuration and workflow definitions, not an independent source-code or account security audit.

## Observed controls

- Protect main ruleset 29061661 active; deletion and non-fast-forward updates prohibited; squash pull requests, resolved conversations and strict Verify and Package and benchmark checks required. No configured bypass actors. Zero required independent approvals is a solo-maintainer tradeoff, not independent review.
- Six workflow definitions inspected. GitHub-hosted runners, explicit read-only contents permissions (hosted log review additionally uses actions: read), full commit SHA pinning for checkout/setup-node, no persisted checkout credentials. No pull_request_target event, write-scoped workflow permissions or npm publishing workflow observed. This does not verify external Actions policy or eliminate malicious contributor code risk.
- Published manifest has zero runtime dependencies, an explicit file allowlist, no install lifecycle scripts, and an explicit dual-use declaration. CI installs locked development dependencies with scripts disabled and audits them. Published artifact checks remain in the M4 publication record.
- Prior bounded history and hosted log scans are documented in [M4 security review](m4-security-review.md). Repeat against the current reachable refs; do not treat heuristic results as proof that secrets never existed.

## M5-01 acceptance checklist

- [ ] Verify owner-side account protection and repository alert/Actions settings privately; retain only redacted control status. Check unused sessions, tokens, integrations, recovery options, and package publishing restrictions.
- [ ] Repeat reachable-history and retained-log secret review; independently review any alerts without putting sensitive values in issues, logs or chat.
- [ ] Review current source boundaries, especially explicitly trusted executable fixture modules, process invocation, Docker isolation, input validation, and reporting. Verify relevant security regression tests. No untrusted fixture execution on maintainer workstation.
- [ ] Review code-scanning and dependency-scanning coverage and applicable findings; review all workflow/dependency updates before merging. Do not relax protection to make CI pass.
- [ ] Record incident response procedures and unresolved risks. Do not claim independent audit completion or production readiness.

## Maintainer operating rules

Use a disposable environment without personal credentials for unfamiliar contributor code. Inspect workflow, lockfile, build and install changes before approval; do not run external pull request code locally with privileged Docker or authenticated account sessions. Do not add repository publishing credentials. Preserve staged publishing with interactive 2FA and exact-artifact verification; no unattended direct npm publishing. Never approve a login or publish challenge initiated by someone else.

If compromise is suspected, stop publishing, review account activity using official account pages, revoke affected credentials and sessions, and rotate any exposed credentials at their issuer. Review changes and package versions, notify affected users when warranted, and use private security reporting channels. Deleting a leaked value from Git history alone does not revoke it. Preserve redacted incident evidence; avoid public exploit or credential details.

References: [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use), [npm staged publishing](https://docs.npmjs.com/staged-publishing/), [npm 2FA publishing controls](https://docs.npmjs.com/requiring-2fa-for-package-publishing-and-settings-modification/).
