# M5 owner acceptance and next preview runbook

This is a preparation record, not authority to publish, deploy or promote. Current registry version alpha.2; proposed source candidate alpha.3. Stable remains NO-GO.

## One private owner review

Confirm recognized account sessions, recovery readiness, intended GitHub app scopes (including broad repository access), npm maintainer/publishing protections, and no unapproved pending permission expansion. Review only control status publicly, never personal account inventory or secret values. Resolve name/policy and residual risk disposition before new distribution. Independent developers and independent security assurance remain open; maintain the historical REVISE result.

## Candidate verification

After protected PR acceptance and exact main CI/CodeQL success, pull the approved commit in WSL, check a clean working tree, and build the candidate with locked dependencies and scripts disabled. Use the candidate CI package SHA-256 to compare the owner-built tarball; inspect its file list, clean installed API/CLI/Node example and failure semantics. Verify the registry has not already published the proposed version. No publication command is authorized by this record. Only after explicit separate owner approval, use the established staged-publication process and interactive 2FA, check the staged download's hash before approval, verify exact registry bytes and dist-tags after publication, and create the corresponding reviewed prerelease tag/release. Do not overwrite or retag existing release artifacts. Reconcile docs to the actual published version afterwards.

## Site acceptance

The validated preview lives in site/. No site is deployed. After owner security/promotion authorization, select GitHub Pages publishing source in repository settings using a dedicated reviewed branch with only static output. Verify the actual HTTPS URL, navigation, keyboard and screen-reader behavior and external links. Keep noindex until separate indexing approval; use actual canonical URLs and sitemap, not guessed deployment metadata. Do not add tokens or new deployment workflow permissions.

## Adoption acceptance

Use the two editorial drafts and opt-in pilot protocol after approval; no automated DMs or community posts. Run the bounded metrics collector from an ordinary reachable client and retain aggregate output. Record independent AI blind discovery, grounded usage and host skill loading separately. Independent pilot participants remain 0/3 verified. Do not close the corresponding gates solely on prepared files. See the [M5 tracker](https://github.com/halil-yesilyurt/tenant-contracts/issues/73).
