# M4 security and quality review — baseline

Reviewed 2026-12-08 against main f3eeff851195e5afcba1f481bd022e2b79c9aefc, CI 48061925274. Refs #50, #5. Maintainer engineering review, not an independent security audit. Final candidate must be rechecked.

## Implemented control mapping

| Boundary | Reviewed evidence | Residual risk / disposition |
| --- | --- | --- |
| Declaration/evidence | Contract compilation, explicit cases, same-layer controls, fail-closed results; prior CI unit and live fixture tests | Trusted producers can lie; not proof of universal isolation |
| PostgreSQL | Fixed read-only repeatable-read SQL, restricted identifiers, ordinary role and membership, forced active RLS, marker and target checks; batch never crosses actor; src/postgres-adapter.ts | Only fixed local synthetic schema; no general remote connection or arbitrary SQL |
| Local transport | src/local-psql.mjs combined per-session Docker inspection checks exact container label, resource limits, network, no bind mount, image ID and digest; bounded subprocess and output | Trusted local daemon/CLI and process environment; no sandbox for arbitrary fixture modules; killed CLI is not proof of DB-side termination |
| HTTP | src/http-adapter.ts literal IPv4 loopback, bounded paths and token syntax, no redirect, verified identity per case, bounded streamed JSON, timeout, resource body match | Trusted local fixture inventory and fetch/process configuration; GET is a protocol assumption, not proof arbitrary application is read-only |
| Lifecycle | src/adapter-runner.ts and src/run-declaration.ts preflight both layers, bounded workers, settle before close, cancellation and cleanup gate overall PASS | Cooperative provider required; untrusted or indefinitely pending provider outside guarantee |
| CLI | bin/tenant-contracts.mjs bounded regular UTF-8 JSON; no arbitrary SQL or target URL; stable exit and redacted error messages | Explicit trusted module executes local code; user must review module |
| Reporting | Versioned output and JUnit tests; incomplete evidence and cleanup failures cannot pass | Logical IDs must not contain credentials |
| CI/package | CI 48061925274 exact main success; pinned checkout/setup-node, contents: read, no persisted checkout credentials, locked installs with scripts disabled; allowlist and offline consumer | CI settings, runner trust and external extension supply chain require further review |

## Dependency baseline

Lockfile snapshot: main 111 non-root entries (23 MIT, 5 Apache-2.0, 2 BlueOak-1.0.0, 3 ISC, 78 no recorded license); Vitest 62 (46 MIT, 2 Apache-2.0, 12 MPL-2.0, 1 ISC, 1 BSD-3-Clause); remaining producers 16 (13 MIT, 2 ISC, 1 Apache-2.0). All non-root entries across the three locks have integrity and registry.npmjs.org resolution. Optional fsevents install script is declared in Vitest lock; install scripts disabled in CI. Missing lock metadata is not proof of missing licensing; inspect installed manifests and license files, and account for platform-skipped optional packages before closing. Root has zero runtime dependencies; experiment dependencies are not shipped. MIT project license reviewed; third-party notices and full history still pending. No vulnerability count beyond the exact CI audit scope.

## Repository surface

API snapshot returned 31 branch refs including main, Dependabot branches and historical prototype work, all reporting protected=false. Private visibility confirmed; allow_forking=true reported. Ruleset endpoint returned 403 with plan/visibility limitation. Actions permissions, Dependabot alert and secret scanning alert endpoints unavailable through connector. Do not infer zero alerts or branch protection from lack of access; verify in owner settings. No change to repository visibility, rules, history or branch deletion. Review each historical ref and PR/issue/log/artifact surface before publication, record redacted evidence only. No broad history or secret-scan completion claim.

SECURITY.md describes private reporting and authorized use; CONTRIBUTING.md points to threat model and synthetic tests; LICENSE is MIT; DISCLOSURE describes defensive scope. Review final links and consistency with actual published package and policy after #51. No publication authorization.

## Open gates

Installed manifest license inventory, skipped optional dependencies and notices; historical secret and artifact review; PR/issue/log review; owner-only security settings and account controls; final candidate repeat. Treat an unresolved exposed secret as a blocker and rotate via owner, not history rewrite without approval. Do not close #50 until these dispositions are recorded.

## Reachable history and hosted text review

[History review CI 48074421376](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48074421376), head aacc13cf961e46e5337e9e4a791a4244a03f5cab: non-shallow checkout, 35 distinct refs, 1164 unique reachable objects (387 blobs, 215 commits, 562 trees), all scanned within the two-MiB per-object limit; no binary/oversize skips. Nine bounded heuristic rules, no raw match output. Thirty blob findings, all credential-assignment only; individually retrieved and checked all 30 blobs against the rule, all 32 matching assignments are the fixed authorization protocol discriminator `local-disposable-synthetic`, not credentials. No other matched rules. Do not infer absence of all secret types, dangling/unfetched objects, provider-specific patterns or deleted refs. Repeat against the final candidate.

API snapshot: 33 PR titles/bodies, 59 issue/PR titles/bodies, 99 issue/PR conversation comments; five limited credential patterns checked with no matches. Actions artifact endpoint returned zero existing artifacts. Expired/deleted artifacts, inline review comments, job logs across all runs, inaccessible security settings and attachments remain outside this result. Retain only aggregated counts and redacted dispositions.

## Installed license inventory and sampled CI logs

[CI 48075273114](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48075273114), exact head b25a231d3b306cf14f4ff61a6334b71115ff399c, both jobs passed. [Raw inventory](security-evidence/m4-license-inventory-2026-12-08.json) records all 189 locked entries: 161 installed and 28 omitted optional entries (including one optional peer, jiti 2.4.2, MIT from registry version metadata). No missing license expression remains in the inventory. Root: MIT 80, Apache-2.0 15, BlueOak-1.0.0 2, Python-2.0 1, BSD-2-Clause 6, BSD-3-Clause 1, ISC 6. Vitest and remaining producer counts match the lock snapshot. Eight installed packages have no matching top-level LICENSE/COPYING/NOTICE filename: @humanfs/types, esrecurse, imurmurhash, keyv, natural-compare, @rolldown/binding-linux-x64-gnu, pg-types, pgpass. Metadata is not a legal license-text audit; inspect alternative filenames/readmes/upstream notices before closure. No third-party experiment dependencies are included in the shipped package. No change to runtime dependency count. Optional lock metadata is not installed-manifest verification.

Hosted metadata update: no inline PR review comments returned; zero releases; tag REST endpoint inaccessible, history scan observed zero fetched tag objects. Six selected critical runs (48074112036, 48062578174, 48061925274, 48048655912, 48040136905, 48040595435), twelve accessible latest-attempt job logs, checked for eight specific token/private-key/credential URL patterns; no matches. Run listing returned 178 runs at snapshot, so this is a sample, not exhaustive review; redaction and deleted/expired logs limit conclusions. Do not represent masked logs as proof that a secret never existed.

## Retained hosted log review

[Hosted review 48086434416](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48086434416), exact head 0c7ec65425b1be4b4774e3ec4d2062ef7f2b253d: 196 runs listed with complete pagination, 192 completed attempts scanned, 876 log entries (12,978,967 bytes), no unavailable attempts or cap hit. Three then-running runs and the scanning run itself were excluded. Three runs contained six matches to the generic assignment rule; all six checked separately from the corresponding job logs and confirmed as the fixed authorization discriminator `local-disposable-synthetic`, not credentials. Eight other patterns had no matches. [Redacted evidence](security-evidence/m4-hosted-log-review-2026-12-08.json). No raw matched values or archive paths retained. This is bounded heuristic coverage of retained accessible completed logs at the snapshot, not deleted logs, secrets masked by GitHub, or an independent security audit. Repeat against final release candidate after pending work settles. Owner-only security settings and eight license-notice exceptions remain open.

## Owner settings review

Owner screenshots show private repository, no enforced branch protection (explicit UI plan warning), dependency graph and Dependabot alerts enabled, read-only default workflow permissions. Owner subsequently reports applying remaining advised settings (SHA pin requirement, disabling Actions PR creation/approval, malware/security updates and grouped updates). These latter settings are self-reported, not independently verified by API. Do not equate an enabled alert feature with zero alerts. Defer ruleset until separately approved public visibility, then immediately configure and verify Protect main as described in final candidate record. No visibility change authorized.

## Exact-version notice exception disposition

[Final evidence run 48148386035](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48148386035), head 429054332aa2c8a25496b323d95427fe565341bf: all eight exact registry tarballs matched their lockfile integrity, name, version and declared license. Four contain recognizable notice text in shipped source/readme (esrecurse BSD-2-Clause; imurmurhash, pg-types, pgpass MIT). Four contain license metadata but no recognized full notice markers in the bounded file scan (@humanfs/types Apache-2.0, keyv MIT, natural-compare MIT, @rolldown/binding-linux-x64-gnu MIT). [Raw evidence](security-evidence/m4-notice-review-2026-12-08.json). All eight are development/test-only; none is copied or bundled in the 42-file private tarball, and third-party tarballs are not committed. Keep metadata and notice exceptions explicit; before redistributing/vendoring any of these dependencies obtain and preserve exact required notices. This resolves package inclusion disposition, not a legal opinion or proof that every upstream license obligation is met. Remaining final visibility sweep and owner attested settings verification are separate.

## Exact upstream license-text follow-up — 2026-12-09 (owner timezone)

[Registry/upstream evidence run 48160787838](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48160787838) succeeded. The four previously metadata-only exceptions have identifiable full upstream license texts, with source revision and verification limits recorded in [upstream evidence](security-evidence/m4-upstream-license-2026-12-09.json).

- @humanfs/types 0.15.0: exact npm gitHead and manifest, Apache-2.0 full text in sibling core at same revision; types itself has no LICENSE.
- keyv 4.5.4: version-bump commit e4d608ec and matching manifest, full root MIT text; no registry gitHead.
- natural-compare 1.4.0: exact registry gitHead and author README link; author MIT text retrieved and hashed, including copyright, grant and disclaimer.
- @rolldown/binding-linux-x64-gnu 1.3.4: upstream v1.3.4 release tag, matching parent manifest, full root MIT plus third-party license file; no binary package gitHead.

Disposition: license texts and attribution sources identified for all eight prior exceptions. This does not insert absent notices into upstream npm tarballs, prove binary build provenance, or constitute legal clearance. None of these dev/test dependencies is copied into the runtime tarball. If vendoring or redistributing third-party binaries in future, verify and preserve all applicable notices first. No changes to runtime, dependency lock or packaged docs.
