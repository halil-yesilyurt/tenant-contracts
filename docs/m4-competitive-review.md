# M4-02 competitive and performance review

Reviewed 2026-12-08. Status: in progress; no competitive superiority claim. M3 historical evidence and REVISE decision remain unchanged.

## Primary-source comparison

Repository metadata snapshot (GitHub API, 2026-12-08). Stars are interest indicators, not installations, active users or market demand. Last push is not a release date.

| Alternative | Scope and strengths | License / stars / last push |
| --- | --- | --- |
| [pgTAP](https://github.com/theory/pgtap) / [docs](https://pgtap.org/documentation.html) | Native SQL assertions; broad database tests. RLS tests require explicit test context and policy expectations. No built-in correlated HTTP evidence in reviewed scope. | License not classified by API; 1,179; 2026-09-27 |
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

Do not increase default concurrency based on one noisy host or change identity/cleanup semantics. Evaluate consistent improvement across workload sizes, CPU/RSS tradeoff, regression tests and repeatable evidence. Preserve current default until evidence justifies a change. Do not compare a read-only matrix against full write/discovery workloads. External standalone head-to-head timings remain pending; existing shared-transport comparison isolates evaluator overhead. Human maintenance effort belongs to M4-03, not inferred from byte counts or machine timings.
