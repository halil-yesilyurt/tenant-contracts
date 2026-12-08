# M4-02 competitive and performance review

Reviewed 2026-12-08. Status: in progress; no competitive superiority claim. M3 historical evidence and REVISE decision remain unchanged.

## Primary-source comparison

Repository metadata snapshot (GitHub API, 2026-12-08). Stars are interest indicators, not installations, active users or market demand. Last push is not a release date.

| Alternative | Scope and strengths | License / stars / last push |
| --- | --- | --- |
| [pgTAP](https://github.com/theory/pgtap) / [docs](https://pgtap.org/documentation.html) | Native SQL assertions; broad database tests. RLS tests require explicit test context and policy expectations. No built-in correlated HTTP evidence in reviewed scope. | PostgreSQL-style license ([official copyright and license](https://pgtap.org/documentation.html)); 1,179; 2026-09-27 |
| [pgrls](https://github.com/pgrls/pgrls) / pgrls-test | Static policy analysis, policy diff, runtime RLS test integration, JS driver adapters. Strong DB-specific coverage; not a replacement for correlated HTTP evidence. | MIT (pgrls); 29; 2026-11-21 |
| [TenantCheck](https://github.com/AvivShpak/tenantcheck) | YAML HTTP identity/resource/action matrix, anonymous access, pytest, CLI JSON/JUnit, write tests. Python 3.11+ demo. DB-level evidence not demonstrated by reviewed README. | MIT; 0; 2026-09-20 |
| [TenantFence](https://github.com/ranajahanzaib/tenant-fence) | Controlled tenant identities, verified fixtures, HTTP read/mutation checks, reports. Broader HTTP mutation scope than this candidate. | MIT; 4; 2026-11-23 |
| [rlsautotest](https://github.com/unitautogen/rlsautotest) | Catalog-driven seed and pgTAP generation, per-identity access matrix, SQL read/write probes and CI. No hand-written SQL required for supported cases; requires disposable database. | Apache-2.0; 26; 2026-10-08 |
| [Vitest](https://vitest.dev/api/test) | General-purpose table-driven tests and assertions; can share one matrix across layers. Application-specific evidence verification must be implemented. | MIT; 17,719; 2026-12-08 |
| [Playwright](https://playwright.dev/docs/api/class-apirequestcontext) | HTTP API client/context, test runner and reporting; arbitrary app-specific checks, explicit lifecycle. DB RLS verification needs other tooling. | Apache-2.0; 102,068; 2026-12-08 |
| [Supabase](https://supabase.com/docs/guides/database/postgres/testing-row-level-security) | Native local database testing with pgTAP and client-side tests; first-class Supabase role/claim workflow. Candidate has no verified general Supabase Auth/PostgREST integration. | Apache-2.0 (main repo); 115,998; 2026-12-08 |
| Ordinary shared table-driven tests | No framework migration required; one expectation table, reusable helpers; can implement same checks without additional runtime dependency. | Internal baseline |

License and star metadata for Vitest, Playwright and Supabase refer to main projects, not the RLS-specific feature. Exact alternative versions, dependency licenses and installation costs require further pinned review; do not infer adoption of a feature from repository stars. No competitor package was installed or benchmarked in this refresh. M3 actual pgTAP, pgrls-test, Vitest and Playwright interoperability remains separate evidence. The candidate is read-only with explicit local synthetic fixture protocols; write probes, schema discovery, general remote testing and automatic seed generation are not supported. Scope differences are real product limitations, not performance wins.

## Measurement extension

Run from a clean Node 24/Linux x64 checkout with trusted local Docker socket:

```sh
npm ci --ignore-scripts
npm run build
node scripts/benchmark.mjs
node scripts/benchmark-m4.mjs
```

The existing M3 benchmark remains unchanged, including independent ordinary shared-table evaluation, six injected fault comparisons and same-target single-case vs batched transport parity.

The new M4 concurrency experiment uses the same 2/4/8-tenant fixture (4/16/64 cases), same complete facts, existing 16-case actor-isolated batching and worker limits 1/2/4/8. All worker limits must return identical observations, and the complete candidate evaluation must equal the independent ordinary baseline. Two balanced four-round blocks; alternate layer order. First block retained as initial measurements, second block warm (four samples per worker limit; P95 descriptive). Each DB-only and HTTP-only number is a collector phase, not a standalone product run: the cross-layer engine requires both layers. Combined phase sum includes both collectors and product evaluation, not startup, orchestration or teardown. Fixture setup and verified cleanup measured separately. CPU microseconds are Node-process CPU only; RSS sampled at phase boundaries and process high-water RSS cumulative, not per-method peak. Container metrics cumulative, not attributable to one worker setting. Raw samples and descriptive statistics emitted as M4_CONCURRENCY in CI. No OS cache flush, no genuine cold-machine claim.

## Architecture decision rules

Do not increase default concurrency based on one noisy host or change identity/cleanup semantics. Evaluate consistent improvement across workload sizes, CPU/RSS tradeoff, regression tests and repeatable evidence. Preserve current default until evidence justifies a change. Do not compare a read-only matrix against full write/discovery workloads. Standalone whole-tool timings remain unmeasured; matched collector comparisons below establish only their stated workloads and boundaries. Human maintenance effort belongs to M4-03, not inferred from byte counts or machine timings.

## Initial measured worker results

Source: [CI 48047685909, benchmark job](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48047685909/job/147412982278), exact head `cd215160be13286ad6d810e7fdd4e782a023b4bd`. [Raw evidence](benchmark-evidence/m4-concurrency-2026-12-08.json).

| Cases | 1 worker (ms) | 2 workers (ms) | 4 workers (ms) | 8 workers (ms) |
| --- | ---: | ---: | ---: | ---: |
| 4 | 328.88 | 257.59 | 233.59 | 248.26 |
| 16 | 624.17 | 481.60 | 498.70 | 486.54 |
| 64 | 1304.96 | 1003.57 | 951.13 | 1030.90 |

Warm median combined phase time, excluding setup and cleanup. All observed facts and diagnostic results match. PostgreSQL dominates; at 64 cases with 4 workers, the DB median is 923.23 ms versus 26.89 ms HTTP and 0.125 ms evaluation. Increasing concurrency to 8 does not consistently improve throughput. Retain default 1 for conservative resource use; `--jobs 2` is a reasonable opt-in starting point on this fixture, with 4 worth measuring on larger workloads. No universal default or competitor ranking based on a single runner and four warm samples. No reduction of per-session Docker identity or SQL authorization checks.

## Matched HTTP peer experiment

The isolated, locked producer environment also runs `node tests/experiments/m4-http-peer.mjs` (Playwright Core 1.65.2). It uses one owned loopback fixture per size, independent seeded inventory, identical sequential identity/resource reads, per-actor credentials, no redirects or retries, and exact observation equality with the candidate collector. Both perform the same checks for the bounded trusted fixture; the peer uses one context per actor per collection and disposes all contexts and responses. Playwright buffers bodies before checking their size; it is not equivalent to the candidate's streaming body limit or total case deadline under hostile conditions. No arbitrary targets or security rankings. Report two initial and eight warm paired samples at 4/16/64 cases with alternating method order, medians/P95/variance, and exact parity on leak, wrong identity, missing fixture and failed positive controls. Timing includes context lifecycle, excludes server setup/teardown, and covers HTTP only, not the test runner or full DB/HTTP pipeline. Raw output `M4_HTTP_PEER` from successful exact-head [CI 48049478565](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48049478565) is archived in [HTTP peer evidence](benchmark-evidence/m4-http-peer-2026-12-08.json). All facts, four fault modes and teardown matched. Warm median candidate / Playwright times: 4 cases 3.875 / 11.051 ms (2.85x); 16 cases 10.057 / 20.490 ms (2.04x); 64 cases 24.553 / 57.248 ms (2.33x). Initial 4-case sample favored Playwright; no cold-start or broad framework speed claim. The matched DB peer experiment below shares the verified transport; standalone tool/driver comparisons remain unmeasured.

## Verified transport optimization experiment

The built-in local PostgreSQL transport previously spawned two Docker CLI inspection processes before each psql session. The candidate requests both the full container ID and the immutable pinned image reference in one `docker inspect` call (see [Docker CLI documentation](https://docs.docker.com/reference/cli/docker/inspect/)). It requires exactly two ordered objects, every existing container isolation/identity/resource check, the image object's ID matching the running container's image ID and the pinned registry digest. No cache, role switch, skipped SQL check, or fallback. The SQL protocol, deadline, exit verification and session count are unchanged. Invalid or ambiguous inspection fails closed. The historical implementation is frozen in `scripts/reference-local-psql.mjs` (not shipped). Regression tests cover malformed and unsafe inspection metadata; live paired tests cover secure, leak, missing resource, privileged role and wrong marker. `scripts/benchmark-transport-m4.mjs` measures both transports on the same disposable fixture at 4/16/64 cases, same batch and worker limit, alternating order, two initial and six warm pairs; exact observations and session counts must match. Raw output `M4_TRANSPORT`. The exact-head [CI 48054721018](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48054721018) completed successfully in both jobs. [Raw transport evidence](benchmark-evidence/m4-transport-2026-12-08.json) includes all pairs and fault cases. All observations, session counts and teardown matched. Warm medians decreased at all three sizes, while candidate sample variance increased. Retain the implementation on this evidence; no general performance guarantee.

| Cases | Reference median (ms) | Candidate median (ms) | Time reduction |
| --- | ---: | ---: | ---: |
| 4 | 290.59 | 258.49 | 11.05% |
| 16 | 601.22 | 548.81 | 8.72% |
| 64 | 1206.54 | 1105.03 | 8.41% |

Pack size increased from 37,013 to 37,151 bytes; runtime dependencies remain zero. This is a same-run, matched transport comparison, not the owner WSL host or a standalone DB tool benchmark. This is an implementation comparison, not a standalone DB competitor measurement.

## Matched PostgreSQL peer experiment

The independent pgTAP 1.3.4 collector uses the same owned disposable PostgreSQL fixture and the same verified Docker transport as the candidate, but generates its own SQL, parses its own facts, validates TAP assertions independently and derives its own same-layer positive controls. One fresh session per actor (up to eight cases), concurrency 2; pinned image, strict role/identity/marker checks and read-only repeatable-read target observations. pgTAP creates temporary bookkeeping objects for its plan/assertions, so those assertions operate only on captured psql values in a separate rolled-back transaction, with no application data access or writes (see [pgTAP documentation](https://pgtap.org/documentation.html) and [PostgreSQL read-only transaction semantics](https://www.postgresql.org/docs/18/sql-set-transaction.html)). No assertion runs after an unverified identity. The common transport keeps trust-check cost matched; the peer includes additional TAP bookkeeping, so this is a matched collector comparison, not a standalone pgTAP installation/driver benchmark or proof of equal general functionality. Extension install is measured separately using the existing pinned extension installer, not charged to either warm collector. Two initial and six warm paired runs for 4/16/64 cases, raw timings, Node CPU and RSS boundary samples, median/P95/variance; exact fact and session parity required on secure, leak, missing fixture, privileged role and wrong marker. Cleanup verified for each fixture and its own temporary files. Raw marker `M4_DB_PEER` from [successful exact-head CI 48062578174](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48062578174) is archived in [DB peer evidence](benchmark-evidence/m4-db-peer-2026-12-08.json). All observations, session counts and four fault modes matched; teardown succeeded. No production targets, new runtime dependency or security relaxation.

### Matched DB peer results

| Cases | Candidate median (ms) | pgTAP median (ms) | Candidate time reduction | Candidate P95 (ms) | pgTAP P95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4 | 261.07 | 289.45 | 9.80% | 285.12 | 304.19 |
| 16 | 529.00 | 589.42 | 10.25% | 573.53 | 600.58 |
| 64 | 1086.59 | 1188.79 | 8.60% | 1399.09 | 1215.02 |

The candidate median was lower in each workload; its variance was higher in every workload and the 64-case P95 was worse (1399.09 vs 1215.02 ms). Six warm pairs cannot establish a tail-latency ranking. pgTAP includes extra TAP assertion bookkeeping; candidate output is evidence, not TAP. Both share the hardened Docker transport, so these measurements are not standalone tool/driver benchmarks. Extension setup 0.70–1.26 s excluded from both collectors. Node CPU and RSS boundary samples are in the raw record. Other alternatives were reviewed and/or interoperability-tested, not measured head to head. No speed or feature dominance claim. Human effort remains M4-03.

## Follow-up: pinned fixture startup

The owner requested an additional performance pass after the successful WSL candidate acceptance. The packaged synthetic fixture currently forces a registry pull on every run, even when the exact immutable digest is cached. The proposed default uses Docker `--pull=missing`; `createFixture(mode, size, "always")` retains explicit registry refresh behavior. The image remains pinned to exactly the same digest. Before any administrative SQL, the fixture now performs the same full container/image verification used per observation session (ID, run label, image reference and image ID/digest, isolation, resource limits, no bind mounts or published ports). Every observation still repeats that verification, and cleanup remains unchanged. See [pull policy](https://docs.docker.com/reference/cli/docker/container/run/#pull) and [immutable digest](https://docs.docker.com/reference/cli/docker/image/pull/#pull-an-image-by-digest-immutable-identifier). A trusted local daemon remains required; digest pinning does not automatically update security patches. A cache miss still requires network access. No change to supported targets, reports, role checks or SQL semantics.

`node scripts/benchmark-fixture-startup.mjs` primes the exact pinned image once, then alternates always/missing policies for six pairs at 4 and 16 cases, creating and verifying a fresh owned container each time. Compare full observations, setup/total median and P95, and four fault modes; no shared-image removal or unrelated container operations. Both policies use the strengthened pre-setup verification, so the experiment isolates pull policy rather than asserting old-vs-new whole-product speed. [CI 48085701360, Package and benchmark job](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48085701360/job/147545661486) passed on exact head 2f83e1d65c6154abed78f486f1d0f33bdd903005; raw samples are archived in [fixture startup evidence](benchmark-evidence/m4-fixture-startup-2026-12-08.json). All paired observations, four fault modes and cleanup matched. Warm total median fell from 1952.59 to 1738.35 ms at 4 cases (10.97%) and from 2061.91 to 1406.90 ms at 16 cases (31.77%). Total P95 fell from 2423.27 to 1786.08 ms and from 2589.65 to 1911.96 ms, respectively; six pairs give descriptive tails only. Setup medians fell from 1674.09 to 1490.34 ms and from 1639.58 to 984.77 ms. Retain candidate only after all regression gates pass. Cold image download not measured. Owner must verify the changed shipped package; prior manual evidence is retained for its exact revision.

## Repeat transport and concurrency evidence

[Main CI 48083353627](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48083353627) at 54f429a8: transport reference/candidate medians 197.40/198.49, 388.03/357.30 and 785.61/790.19 ms for 4/16/64 cases. P95 203.33/201.21, 403.79/397.91, 811.28/818.75 ms. Prior gains are not universal; variance was higher with the candidate. Worker count 2–4 was useful at 16/64 cases, while 8 workers did not reliably improve it. Keep the global concurrency bound and recommend workload-specific measurement. Do not cache per-session trust evidence or run both layers with independent full worker limits.
