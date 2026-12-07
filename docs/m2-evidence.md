# M2 comparative experiment — evidence and decision

Date: 2026-12-07. Status: bounded experiment concluded; decision **REVISE**. The technical prototype is not a product release or authorization to begin production M3.

## Scope and evidence

The prototype compares two read-only approaches using the same synthetic resource type, two tenants, two ordinary actors and two resource instances. PostgreSQL and HTTP independently exercise four expectations (eight observations). Both approaches share low-level fixture orchestration, mappings and observations; the ordinary baseline independently implements its control evaluation and classification, including expected/observed access, status and reason. This tests equivalence, not independent adapter implementations or the absence of application vulnerabilities.

| Evidence | Verified result |
| --- | --- |
| [PR #12](https://github.com/halil-yesilyurt/tenant-contracts/pull/12), [CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47822333463) | 18 unit, 3 integration; secure and layer-specific regressions |
| [PR #13](https://github.com/halil-yesilyurt/tenant-contracts/pull/13), [CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47828000384) | 18 unit, 7 integration; missing resource, timeout, positive controls and failure teardown |
| [PR #14](https://github.com/halil-yesilyurt/tenant-contracts/pull/14), [CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47828997422) | 18 unit, 8 integration; container limits, pinned registry digest and real removal-command failure |
| [PR #15](https://github.com/halil-yesilyurt/tenant-contracts/pull/15), [CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47829804457) | 18 unit, 11 integration; actor mapping, privileged identity, authentication, response identity and connection reset |
| [PR #16](https://github.com/halil-yesilyurt/tenant-contracts/pull/16), [CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47834673942) | 22 unit, 11 integration; deterministic, complete cross-layer reports and full diagnostic parity |
| [PR #17](https://github.com/halil-yesilyurt/tenant-contracts/pull/17), [CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47835209626), [main CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47835885593) | 22 unit, 12 integration; balanced paired execution |
| [PR #18](https://github.com/halil-yesilyurt/tenant-contracts/pull/18), [CI at 3c81fed](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47836688833) | 22 unit, 13 integration, 2 Vitest; actual connection refusal, explicit mappings, cold setup, zero audit findings |
| [Lock capture CI at b5d53b4](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47837288231) | Same 22/13/2 passing; npm-generated Vitest 5.1.2 lock captured, 62 non-root entries, public registry URLs and integrity fields reviewed |

The final PR also includes a retained isolated Vitest lock, additional tests for unexpected 404/500/wrong-resource responses and mismatched resource ownership. The final exact-head CI and merge status on PR #18 are the authority for these additional changes; do not infer their result from the earlier counts above.

### Acceptance matrix

- Secure fixture: all eight observations PASS.
- Database/HTTP regression: two verified FAIL observations only in the affected layer; other six PASS.
- Missing resource: INCONCLUSIVE, never successful denial. Failed owner control: FAIL; dependent denials INCONCLUSIVE.
- Privileged SQL identity, invalid actor mapping, HTTP authentication and unexpected response identity: ERROR.
- Timeout, connection reset and a stopped listener with actual connection refusal: ERROR, not denial.
- Operation failure and injected real Docker removal-command failure: run rejects; forced recovery is checked separately. A full daemon outage is not simulated.
- Stable IDs, positive controls, unsupported observations, incomplete matrices, deterministic order and sanitized report fields: covered by unit and integration tests.
- Scope remains local synthetic, read-only and fail-closed. No arbitrary remote endpoint, mutation, CLI, hosted service or public API.

## Comparison: expectations, mappings and source structure

Counts at [3c81fed](https://github.com/halil-yesilyurt/tenant-contracts/tree/3c81fed125580b841d3ebabacd6b2221d5daee33), before final additional fault tests. Counts include braces and internal blank lines but exclude trailing whitespace; core counts are nonblank lines. The ordinary baseline is shared and table-driven, not duplicated per layer.

| Metric | Contract | Ordinary baseline |
| --- | ---: | ---: |
| Unique expectation definitions | 4 | 4 |
| Layer observations per complete pass | 8 | 8 |
| Actor/resource ownership entries (shared) | 4 | 4 |
| PostgreSQL role/row-ID and HTTP identity/path entries (shared) | 8 | 8 |
| Ownership declaration lines (shared) | 8 | 8 |
| Mapping declaration lines (shared) | 16 | 16 |
| Mapping validation lines (shared) | 24 | 24 |
| Expectation declaration lines | 38 | 6 |
| Observation/classification loop lines | 39 | 55 |
| Shared observation/control helper lines | 25 | 25 |

The internal reusable contract, report and summary modules total 143, 59 and 40 nonblank lines respectively. They are additional implementation, not free savings. Tuple versus object formatting and shared code make physical line counts only descriptive. Mapping entries and setup are identical in this fixture; there is no demonstrated mapping or expectation-count reduction. Diagnostic parity is proven, not superiority. The contract model centralizes validation and reporting, which may be useful across multiple real suites, but that maintenance hypothesis has not been established.

## Execution and setup measurements

All timings are actual GitHub Actions observations, Linux x64, Node.js 24.22.3, pinned PostgreSQL image. See [fixture methodology](fixture.md). Two warm-up pairs were discarded; six measured pairs alternate execution order (three each). Both paths assert full diagnostic equality in each pair. Timings exclude validation/definition construction, report grouping, comparison assertions and fixture lifecycle; no performance threshold.

| CI run | Contract median (ms) | Baseline median (ms) | Contract range (ms) | Baseline range (ms) |
| --- | ---: | ---: | --- | --- |
| 47835209626 | 1279 | 1270 | 1259–1294 | 1257–1324 |
| 47835885593 | 1470 | 1452.5 | 1459–1473 | 1447–1465 |
| 47836688833 | 1237 | 1240 | 1223–1248 | 1230–1250 |

Raw paired samples are in linked CI logs, along with the fixture image digest and setup/teardown durations. Contract medians are slightly slower in two runs and slightly faster in one. Small shared-runner samples do not demonstrate an execution-time advantage or a meaningful penalty.

Fresh-cache locked npm install: 2.77 s and 2.65 s in the two PR #18 runs. First fixture setup: 8521 ms in CI 47836688833 (image absent before the integration step) and 13536 ms in CI 47837288231. Warmed fixture setup: 2191 ms in CI 47836688833; full integration suite: 82.39 s in that run. Both paths share the same two user commands (`npm ci --ignore-scripts` and `npm run test:integration`), prerequisites and fixture setup. These are not from an entirely unprovisioned machine; Node/Docker were already installed. No separately measured human authoring/diagnosis time exists. This planned discovery measure remains unverified; CI runtime or line counts must not substitute for it.

Vitest 5.1.2 executed secure and database-regression integration checks in a separate npm project, with no change to root dependencies. Captured lock SHA-256: `65ec75b89f13d363b6b8584e757f258da6b9cc26d513e5c66f422f1e8d110938`. Root and isolated dependency audits reported no vulnerabilities in the cited successful runs; this is not a comprehensive security audit. The committed experiment lock is installed by npm ci in a temporary directory, separate from product dependencies.

## Existing tools and product decision

[Issue #1](https://github.com/halil-yesilyurt/tenant-contracts/issues/1) records the dated documentary comparison, including pgTAP, pgrls/pgrls-test, TenantFence, TenantCheck, pytest-authz-matrix, rlsautotest, rlsgrid and BoundaryCI. Several already provide role-scoped SQL assertions, authorization matrices, synthetic fixtures or structured diagnostics. The npm authz-core detailed listing could not be opened during the follow-up review. No independent execution, comprehensive licensing or feature-parity evaluation of these alternatives was performed. No uniqueness or adoption claim.

**Decision: REVISE.** The bounded technical experiment and comparison have reached a documented conclusion. Technical correctness and reusable semantics are useful evidence, but the original simpler-workflow hypothesis has not been positively established. Do not approve production M3 merely because tests pass. Preserve the prototype and narrow the proposed value to a reusable cross-layer evidence model that can interoperate with existing runners/tools. Reconsider whether a new package is necessary.

The unresolved planned human authoring-time measure, independent developer feedback, comparative maintenance tasks and actual alternative-tool interoperability are explicit pre-M3 gates in [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19). No participant results or demand evidence are fabricated. If the revised hypothesis fails, stop or adopt an existing tool. M4 release and naming/policy gates remain in [Issue #5](https://github.com/halil-yesilyurt/tenant-contracts/issues/5). Keep repository and packages private; no release, public visibility or production feature implementation is approved.

## Handoff

Read this report, the [prototype specification](prototype.md), [fixture instructions](fixture.md), [threat model](threat-model.md), [development instructions](development.md), [roadmap](../ROADMAP.md) and #19. Verify current main CI and exact head before changes. No M3 implementation was started during M2 closure.
