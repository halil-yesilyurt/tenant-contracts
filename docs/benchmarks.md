# M3-09 benchmark methodology and competitor refresh

Reviewed 2026-12-07. Historical M2 REVISE, independent participant count 0/3, and earlier raw measurements are not changed.

## Alternatives

- [pgTAP documentation](https://pgtap.org/documentation.html): SQL assertions in PostgreSQL; strong direct RLS test approach, not automatically a correlated HTTP report.
- [pgrls / pgrls-test](https://github.com/pgrls/pgrls): RLS analysis and test tooling, including TypeScript adapter; distinct DB-focused coverage.
- [Vitest test API](https://vitest.dev/api/test): supports shared table-driven tests, no need to duplicate a matrix.
- [Playwright APIRequestContext](https://playwright.dev/docs/api/class-apirequestcontext): direct HTTP testing and context lifecycle; not a database authorization proof.
- [TenantCheck](https://github.com/AvivShpak/tenantcheck): explicit HTTP authorization matrices and CLI/reporting.
- [TenantFence](https://github.com/ranajahanzaib/tenant-fence): verified fixture-based HTTP tenant isolation testing, with mutation support.
- [rlsautotest](https://github.com/unitautogen/rlsautotest): generated pgTAP suites and database seed data.
- [Supabase RLS testing guide](https://supabase.com/docs/guides/database/postgres/testing-row-level-security): direct role/claim-based pgTAP tests.

These are primary documentation/repository descriptions, not a feature audit or proof of superiority. Tenant Contracts' narrow differentiator is explicit cross-layer evidence correlation, not unique authorization matrices or coverage of every tool's features. HTTP-only and DB-only tools do not perform equivalent complete cross-layer work by themselves.

## Reproduce

```sh
npm ci --ignore-scripts
npm run build
node scripts/benchmark.mjs
npm run pack:check
```

Live benchmark: 2/4/8 tenants, one actor and resource each, full 4/16/64 pair matrices, two layer facts per pair. Both methods use the same verified product collectors, pinned disposable PostgreSQL, loopback HTTP, concurrency 2, same request count and controls. The independent ordinary evaluator uses one shared table, indexed lookups, actual controls, matching status/reason/observed/access-disagreement/cleanup semantics. Neither repeats the expectations. This comparison isolates orchestration/evaluation overhead under identical I/O, not a standalone ordinary driver or every competitor. Historical independent ordinary SQL/HTTP experiment remains in tests/integration/comparison.mjs. Each pair is run in counterbalanced order; two initial pairs reported separately, four warm pairs retained. Compare exact facts and diagnostics on every pair; exercise six injected negative scenarios against both evaluators. Teardown is verified once after the pair series; in-loop status is provisional. No timing advantage can waive any gate.

Core-only: 4/64/256 cases, same precompiled rows and facts, two initial pairs plus 30 warm paired evaluations. Compilation/configuration generation and I/O excluded here. Compare independent classifications exactly. Median, nearest-rank P95, min/max and population variance reported; small live sample P95 is descriptive, not a reliable tail estimate. Setup/cleanup are separately measured; fresh CLI process profile in existing CI, OS caches not flushed. Node peak RSS is cumulative across the run, container cgroup memory/CPU includes fixture setup and all paired samples. No per-method memory attribution. Package check separately reports packed/unpacked size, dependency count, package/install timing. Serialized declaration/row bytes are descriptive representation sizes, not authoring effort; both have zero duplicate expectations. No active human maintenance timing or demand claim.

Raw machine-readable output prefixed M3_BENCHMARK in CI logs; archive exact run results and link in the delivery tracker. Actual pgTAP/Vitest and pgrls-test/Playwright compatibility tests remain separate (real verified facts and faults), not timed head-to-head because the producers currently use different setups and transport. No head-to-head measurement of TenantCheck/TenantFence/rlsautotest; feature scope differs. Do not use this benchmark as a ranking of these tools. More comparable integrations and larger/independent trials can follow in M4 or later. No new benchmark dependencies.

## Architecture optimization follow-up

The initial M3 measurements are preserved in [benchmark evidence](benchmark-evidence/README.md). The optimized fixture enables bounded same-role PostgreSQL batches. In addition to shared-transport evaluator comparisons, benchmark.mjs now performs counterbalanced per-case (batchSize 1) versus batched (16) collection on the exact same fixture and worker limit, including unchanged HTTP collection. Each pair must produce identical observations; assert session counts (N vs number of actors). Report first pairs separately, four warm pairs, median/P95/variance and raw timings. This measures the actual implementation change, not general competitor superiority. The optimized core reuses only internally validated immutable contracts and uses indexed slots instead of redundant classification remapping; every new observation still undergoes own-data normalization, exact matrix coverage and control checks.

## M4 evidence

The December 8 M4 review adds matched HTTP and PostgreSQL collector comparisons, worker scaling and a verified per-session Docker transport optimization. See the [repository evidence and limitations](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/m4-competitive-review.md). Raw results are retained in the source repository, not bundled in the npm tarball. These experiments do not establish whole-tool superiority; the ordinary shared-table baseline is competitive, and developer effort remains unmeasured.
