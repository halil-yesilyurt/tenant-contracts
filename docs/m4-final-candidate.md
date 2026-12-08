# M4 final candidate decision record

Prepared 2026-12-08; **not a final frozen candidate**. Refs #46, #53, #5, #19. Current recommendation for public release: REVISE / hold private until outstanding gates are dispositioned. No owner decision inferred.

| Gate | Evidence at preparation | Remaining |
| --- | --- | --- |
| M4-01 #47 | Earlier WSL2 baseline, optimized CI package and fault evidence | Final shipped-content hash, final owner clean install and documented first use |
| M4-02 #48 | Closed; matched DB/HTTP/ordinary evidence, optimizations, main CI 48074112036 | Whole-tool superiority not established; no claim |
| M4-03 #49 | Preregistered worksheet and guided runbook in #57 | Owner task records and friction, actual comparable human maintenance where feasible |
| M4-04 #50 | #58 merged; reachable history, 189 dependency records, sampled hosted logs and exact-head CI | Eight license-notice exceptions, retained log review, inaccessible settings, final repeat |
| M4-05 #51 | #59 merged; dated registry 404 evidence and policy review | Scope ownership, 2FA, official trademark searches, final identity and classification |
| M4-06 #52 | #60 presentation draft with dated test and benchmark results | Exact-head and merged-main checks, copy/paste first use, review final links/metadata |
| M4-07 #53 | This record and proposed ADR | Freeze revision/tree/package, complete prior gates, explicit GO/REVISE/STOP |

## Final freeze fields (pending)

- Exact main commit and tree; final CI run IDs, job results and test counts.
- Manifest name/version/private flag; package content allowlist, packed/unpacked bytes, SHA-256, clean offline install, installed CLI/fault and JUnit results.
- Owner WSL revision, package hash, Node/Docker versions, observed results and task dispositions.
- Dated benchmark references and limits; security review coverage, license notices, settings and unresolved findings.
- Dated name/scope/trademark/policy evidence; owner acceptance and explicit channel/visibility approval if relevant.

Do not fill fields with planned or prior-revision results. Documentation changes alter the tarball hash; revalidate after any shipped-content change. Repeat relevant acceptance after runtime changes. #19 is historical and stays open; independent participants 0/3. No independent security audit. The [proposed ADR](adr/0004-proposed-experimental-preview.md) requires separate acceptance and is not an approval to distribute. Keep #5 open.

## Runtime freeze candidate — 2026-12-08

Runtime/packed content candidate on main `679bea9a823513aef649dd78bb8006b7aab72e4c`, [main CI 48098573731](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48098573731) both jobs passed. Exact PR #62 head f7fffd56b3226afd003c81fc05791a0bf475293c also passed both jobs (48086998329). Package 0.0.0 private, 38,933 bytes packed / 142,039 bytes unpacked, SHA-256 `1056576b15d67ef007a486f92b36955a47d4ba6f6332fd8180834d3ff6194695` reproduced on both runs. Warm startup total medians for 4/16 cases in main CI: always 2764.23/2862.21 ms, missing-only 2209.67/2404.45 ms, reductions 20.06%/15.99%; P95 2830.21/2913.71 to 2368.54/2433.19 ms. All observation/fault parity and teardown verified; no new runtime dependencies. No further runtime changes planned unless acceptance uncovers a defect. #63 log review merged at a4d953d2e59be0d188d5f6fa90c2a2129de829f3; its changes are repository-only. Exact-head standard CI 48098731221 and hosted review 48098731151 passed. Hosted repeat listed 201 runs, 197 completed attempts scanned, 552 entries, 11,596,899 bytes, no inaccessible attempts; same six previously dispositioned matches and three then-running runs plus scanner excluded. Review is snapshot-limited and not a guarantee. Owner P01/P02/P04 guided technical checks passed at prior package hash d387b727...; final startup package requires focused pack/installed fixture acceptance, not a repeat of unrelated owner tests if CI remains green. #57 owner worksheet synced; remaining pilot tasks and friction evidence not yet complete. Final commit/tree, exact main CI after all merges and explicit decision still pending. Do not publish, change visibility or assert completion of #5/#19.

## Owner package gate accepted

The owner tested exact runtime candidate 679bea9a823513aef649dd78bb8006b7aab72e4c in a fresh WSL checkout/cache. Pack:check and a separate tarball both reproduced SHA-256 1056576b15d67ef007a486f92b36955a47d4ba6f6332fd8180834d3ff6194695; 42 files, 38933 packed / 142039 unpacked bytes, zero runtime dependencies. Clean consumer, installed CLI, eight secure observations, five expected fault outcomes, offline formats, invalid input and final teardown passed. Main CI 48105053599 at a4d953d2e59be0d188d5f6fa90c2a2129de829f3 passed both jobs and reproduced the exact hash, with 85 unit/39 integration/6 isolated interoperability tests. #47 closed. Owner acceptance evidence is recorded in #57. No need to repeat owner technical checks unless shipped content changes. Human pilot, security settings and license dispositions, naming/policy checks and explicit release decision remain pending. Private experimental candidate only; no stable or public release claim.

## Owner account controls and publication sequence

Owner reports completing the recommended npm 2FA, Dependabot/security and Actions settings on 2026-12-08; screenshot evidence confirms dependency graph and Dependabot alerts enabled, read-only default workflow permissions, and repository private. Subsequent settings changes are owner-attested, not API-verified. GitHub UI explicitly warns that rulesets are not enforced on the current private repository. Do not purchase a plan or change visibility to bypass this. **Immediately after separately approved public visibility, configure and verify Protect main before accepting further changes:** active ruleset targeting default branch, restrict deletion, block force push, linear history, PR required, zero required approvals while single maintainer, Verify and Package and benchmark required checks. Confirm enforcement, check names and no broad bypass. This is a mandatory post-visibility checklist item, not permission to change visibility. No automatic release.

#57 merged at 2e8725a882ba288a8aec18fa8c94f9e85c7bb4a8; main CI 48131000235 passed. Ten of twelve owner scenarios at least partially exercised; P03/P10 and human friction/effort remain unmeasured. Do not imply independent validation. The personal npm account shown is halilyesilyurt, so proposed scoped identity is @halilyesilyurt/tenant-contracts, not the earlier GitHub-name scope. Recheck exact registry endpoint, policy, trademarks and explicit approval before manifest change.

## Engineering closure supplement

#61 merged at 63b51c0be1d90f7b4c5559c59e5e60cce4ed3e05. [Final evidence run 48148386035](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48148386035) at 429054332aa2c8a25496b323d95427fe565341bf passed: byte-identical tarball 1056576b15d67ef007a486f92b36955a47d4ba6f6332fd8180834d3ff6194695, two additional offline installed API tests (P03/P10), corrected registry both 404, eight exact locked dependency tarballs verified. Count 132 automated tests across separate verified runs (130 baseline + 2 supplemental); full current head CI must pass before merge. Dependency PRs #8/#9/#10 closed without merge: ESLint and Prettier non-security tooling updates deferred to preserve accepted bytes; TS7 incompatible with pinned peer range. No permanent ignore rule or change to pinned lock. No new runtime change. [Release plan](m4-preview-release-plan.md) drafts notes and proposed identity/version without changing manifest. Official trademark result lists and human evidence remain open. This is a private engineering candidate, not approval for distribution. Immediately after separately approved public visibility enable Protect main as recorded above.
