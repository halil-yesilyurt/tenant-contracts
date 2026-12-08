# M4 candidate validation and maintainer acceptance

Status: baseline automated owner-host acceptance verified; separate first-use and human pilot pending. Tracking #46, #47 and #49. Freeze the exact revision before collecting results. M3 closed at 4e75f816a92916beb854ce4e6a1b55c2fa629dc8 (tree 6fde664ac69d7ba60f884b77139faba2410790e3). PR #44 and CI runs 48034199233 and 48040136905 both succeeded. These are historical automated results, not owner-host acceptance.

## Candidate gate

Run the existing check, audit, integration, producer interop, JUnit and benchmark CI jobs at the exact candidate head and again on main after merge. The packed-install check verifies the package allowlist, offline fresh-cache install, ESM consumer compilation/runtime, installed CLI and real PostgreSQL/HTTP secure and injected fault cases. The baseline packed fault checks passed exact-head CI 48047290928, main CI 48048655912 and the owner WSL run below. Final optimized candidate requires its own evidence. Record pack hash, sizes, timings, revision, OS, Node and Docker version. Setup and complete fixture duration are not warm adapter measurements. No raw credentials or environment dumps.

### Owner-host acceptance (WSL2)

Only the owner can attest to their host and actual first-use friction. Use a trusted local Docker daemon and Node 24; no remote daemon. Run from the existing private checkout, after the M4-01 PR is merged and its exact main CI is green. These commands create an isolated copy without modifying the original working tree; they require registry access for the locked development install and the pinned fixture image, but the consumer install is offline.

```bash
set -e
cd ~/projects/tenant-contracts
git fetch origin main
REV=$(git rev-parse origin/main)
WORK=$(mktemp -d)
git clone --no-hardlinks --no-checkout . "$WORK/source"
cd "$WORK/source"
git checkout --detach "$REV"
git rev-parse HEAD
node --version
uname -sm
docker --host unix:///var/run/docker.sock version --format '{{.Server.Version}}'
test "$(node -p 'process.versions.node.split(".")[0]')" = 24
export npm_config_cache="$WORK/npm-cache"
time npm ci --ignore-scripts
npm run check
npm audit --audit-level=high
npm run test:integration
npm run pack:check
node scripts/check-junit.mjs
```

If a command fails, stop and record its sanitized output; do not change fixture protections or delete unrelated Docker resources. Retain the isolated copy for review. The packed check removes only its own temporary installation. The owned fixture independently verifies teardown. Report elapsed setup, pack/install times and first-run friction, not host paths, credentials or full Docker metadata.

For a first-use exercise separate from the automated check, use only the instructions in docs/installation.md and a separate empty consumer directory. Record whether the expected four pairs/eight observations and cleanup succeeded are obtained without undocumented steps. This is a maintainer task, not independent market validation.

## Preregistered maintainer pilot

Use synthetic fixtures only; freeze tasks before starting. Start with the documented candidate workflow; for comparable maintenance exercises use the existing ordinary shared baseline and equivalent synthetic fixture. Counterbalance order across matched forms where feasible and record order/learning effects. No generated answers may be counted as owner evidence. Current independent participant count: 0/3. M2 REVISE and issue #19 remain unchanged.

| Task | Expected acceptance result | Evidence source |
| --- | --- | --- |
| 1. First install and run | Offline installed package; 4 pairs/8 PASS, cleanup succeeded | CI + owner first use |
| 2. Add tenant and resource | Expanded complete matrix; correct own/cross results; no stale mappings | Automated + owner edit |
| 3. Add actor and role | New explicit actor mapping and controls; correct matrix | Automated + owner edit |
| 4. Change permission | One intended expectation changed; corresponding outcome detected; no silent PASS | Automated + owner edit |
| 5. Database regression | FAIL on PostgreSQL, HTTP unaffected; disagreement | Automated + owner diagnosis |
| 6. HTTP regression | FAIL on HTTP, PostgreSQL unaffected; disagreement | Automated + owner diagnosis |
| 7. Layer disagreement | Correct case, layer, expected/observed access and next inspection step | Automated + owner diagnosis |
| 8. Missing fixture/control | INCONCLUSIVE or ERROR as appropriate; unknown is not deny | Automated + owner diagnosis |
| 9. CI integration | Nonzero exit fails job; JUnit failure/error preserved | Automated + owner setup |
| 10. Existing suite | Verified producer interoperability without replacing runner | Automated + owner setup |
| 11. Update/migration | Clean candidate upgrade and compatibility changes documented; no invented previous public release | Automated + owner task |
| 12. Invalid configuration | Exit 4, safe actionable message, no target I/O | Automated + owner diagnosis |

For each task record revision, workflow, actual result, active human seconds, machine wait seconds, steps, files/fields edited, errors, diagnosis correctness, documentation gaps and assistance. Use not-run/not-applicable rather than invented numbers. Automation verifies correctness, not human effort. Maintainer acceptance requires all twelve dispositions with no unresolved critical safety or correctness defect; noncritical friction must be documented, reviewed and fixed where practical. No comparative human-effort superiority claim based on one owner.

## Proposed experimental-preview decision

The existing release checklist is unchanged until a dedicated ADR is approved by the owner. A bounded preview could use verified technical, maintainer, security, packaging and policy gates plus explicit experimental scope and limitations, while disclosing 0/3 independent participants and lack of independent security audit. This is not a positive research decision or a waiver of public-visibility review, package identity, policy/2FA or explicit release authorization. Issue #5 stays open; no external distribution or public visibility change.

## Dependency triage

At baseline #8 (ESLint 10) and #10 (Prettier 3.10) have successful exact-head CI; #9 (TypeScript 7) fails locked install/build. Passing checks alone do not establish compatibility. Review peer dependency ranges, changes and CI evidence before a separate merge decision; pin current baseline for comparison. Do not mix tooling upgrades with candidate acceptance changes.

## Baseline owner-host evidence — 2026-12-08

Owner-supplied terminal transcript, exact detached main `5bc36cb3feee4c63d25521bbe7385338cd68eef8`; [main CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48048655912), [tracking issue #47](https://github.com/halil-yesilyurt/tenant-contracts/issues/47). WSL2 Linux x86_64, Node v24.23.0, Docker 29.9.3. Isolated clone and fresh npm cache succeeded. Formatting, lint, typecheck and build passed; 83/83 unit, 39/39 integration, zero skipped/failed; audit reported zero vulnerabilities. Fresh dependency install 2.782 s; first integration fixture setup 5451 ms; integration suite 165452.74 ms. Packed 37013 bytes, unpacked 136345 bytes, SHA-256 `906ba8b334aae8e0c97d27d3ef24de40d07733e2ab336a2761c55d70ca047e94` matched CI. Pack 308.21 ms, offline install 335.56 ms. Clean consumer and installed CLI passed; eight secure observations; database/HTTP regression exit 1, missing fixture exit 2, authentication/cleanup failure exit 3, offline formats and invalid input passed; final teardown succeeded. JUnit and CLI exit checks passed all four scenarios. Owner daemon had other active workloads; timings are descriptive, not idle-host comparative evidence. No host identifiers, paths, credentials or full daemon metadata retained. This verifies automated technical acceptance only, not unassisted first use, independent market validation or optimized final package acceptance. No reported manual error in the transcript; human effort not measured. Independent participants 0/3.

## Optimized shipped-content owner acceptance — 2026-12-08

Owner-supplied WSL2 terminal transcript, detached `303a3173e55eacf5a15077cc4b0b35181b068a2b` (#60), [exact-head CI 48078831346](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48078831346), both jobs passed. Node 24.23.0, Docker 29.9.3, fresh npm cache 2.876 s; format/lint/typecheck/build passed; 85/85 unit and 39/39 integration, zero failed/cancelled/skipped; audit zero reported vulnerabilities. Integration duration 191882.02 ms, initial fixture setup 5597 ms. Package 38895 packed / 142149 unpacked bytes, 42 files, zero runtime dependencies, SHA-256 `d387b7271b58ebabfd32a2aaadbfea361bf2c650de93653694dd1ea48fac200d` identical to exact-head CI and separately packed owner tarball. Pack 365.53 ms, offline install 389.40 ms; installed TypeScript/runtime consumer and CLI passed; five fault modes had expected exit/status/cleanup (DB and HTTP leak 1/FAIL, missing resource 2/INCONCLUSIVE, authentication and cleanup failure 3/ERROR); offline formats and invalid input passed; final teardown succeeded. JUnit/exit checks secure, leak, missing and cleanup passed. Separate empty consumer with fresh cache installed one package offline in 291 ms, help/version/init/validate passed (4/4 pairs, no gaps); live JSON 8 PASS, no FAIL/INCONCLUSIVE/ERROR, cleanup succeeded. This first use was guided using supplied commands; actual human effort and unassisted documentation comprehension not measured. P01 technical workflow verified, subjective friction pending. No independent participant count change. Prior paired cross-layer ordinary baseline on this owner run had median 2453.5 vs 2434.5 ms, outcome/diagnostic parity, no speed advantage claim. No host path or credentials retained. #60 merged as 54f429a85488b03567b4fc292ae0de43a289c9d2; main package parity pending main CI. Reuse evidence only for identical shipped hash/runtime; repeat changed checks if contents differ.

## Final optimized fixture package — owner acceptance, 2026-12-08

Owner-supplied detached WSL terminal transcript at `679bea9a823513aef649dd78bb8006b7aab72e4c` (#62): fresh clone/cache and locked dependency install succeeded, 110 installed packages, audit reported zero vulnerabilities. Build and pack:check passed. 42-file package 38,933 packed / 142,039 unpacked bytes, zero runtime dependencies, private 0.0.0, SHA-256 `1056576b15d67ef007a486f92b36955a47d4ba6f6332fd8180834d3ff6194695` identical in pack:check, separately packed owner tarball, [optimized main CI 48098573731](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48098573731) and [subsequent main CI 48105053599](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48105053599) after repository-only #63 merge. Pack 291.70 ms, isolated offline install 290.56 ms. Clean TypeScript/runtime consumer, installed CLI, eight secure live observations, all five fault scenarios, offline formats and invalid input passed. Intentional DB/HTTP regressions exit 1/FAIL (3003.50/2960.09 ms), missing-resource exit 2/INCONCLUSIVE (3786.81 ms), authentication and cleanup faults exit 3/ERROR (2991.87/3016.48 ms); expected failed cleanup state for the injected cleanup fault, final owned fixture teardown succeeded. Latest main CI independently passed 85 unit, 39 integration, 4 Vitest and 2 additional Node interop tests, JUnit and benchmarks. Earlier owner full suite and separate guided first-use/matrix/expectation checks remain documented; they were not repeated for this narrowly scoped fixture pull-policy change. Local timing samples are descriptive, not controlled performance comparisons. Owner did not reprint platform versions in this focused run; prior platform evidence is recorded above. Technical package acceptance satisfied for this exact hash; pilot human effort and remaining release gates are separate. No host paths, tokens or credentials retained. No independent developer validation claimed.
