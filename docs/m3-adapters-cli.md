# M3-03–05 candidate workflow

Private, pre-release. The supported target is an explicitly authorized local disposable synthetic fixture. No production, remote targets, write tests, arbitrary SQL, or unrestricted endpoint discovery. The CLI executes a trusted local fixture module only when explicitly named; do not run untrusted modules.

## First run

From a clean checkout on Node 24 with the existing local Docker socket:

```sh
npm ci --ignore-scripts
npm run build
node bin/tenant-contracts.mjs --help
node bin/tenant-contracts.mjs init > contract.json
node bin/tenant-contracts.mjs validate contract.json
node bin/tenant-contracts.mjs run contract.json --trusted-fixture examples/local-fixture.mjs
```

The example owns a uniquely labeled, resource-limited PostgreSQL container with no published ports or host mounts, creates synthetic rows and roles, starts a loopback-only HTTP listener, and independently reads the seeded inventory. The example HTTP policy is separate and reads that verified synthetic inventory rather than a real application backend. All tested access is read-only; fixture setup itself seeds disposable data. Only its own run label is cleaned up. No prune or shared container operations.

`run` compiles the declaration before opening the fixture. The trusted provider exports createFixture(), returns open(signal) and close(), and owns both targets and verified teardown. Both configurations must share the same run marker. Both adapters collect facts; the core evaluates the complete matrix, controls and cleanup. Cancellation returns ERROR, waits for cooperative transport settlement, and invokes close even after partial setup. A provider cannot be authenticated by the core and must not log secrets; untrusted or non-cooperative JavaScript is outside scope.

PostgreSQL uses a fixed psql script in one fresh REPEATABLE READ READ ONLY transaction. A restrictive actor-role mapping and full disposable container ID are required. The built-in transport checks the pinned image, exact label, isolation and resource limits before every invocation; SQL checks effective and session role, ordinary-role membership, ownership, forced active RLS, run marker and database before the read. No arbitrary SQL or DSN from config. Empty verified result is deny; exact one matching row is allow; invalid result, process error or unverified session exit is error. A failed identity gate is not access evidence. Fixture inventory is trusted independent setup evidence, not inferred from a denial. The adapter is not a general-purpose PostgreSQL driver; custom provider and transport code are trusted.

HTTP uses explicitly mapped safe relative paths on the fixed loopback evidence protocol described in [HTTP adapter](http-adapter.md). No redirects or retries, 16 KiB JSON cap, explicit per-case deadline. Both adapters share deterministic 1–8 workers per layer (default 1). Layers run sequentially. The runner waits for workers before cleanup. No pooling across identities or fixture runs.

## CLI

- init prints a minimal valid synthetic contract; no file overwritten.
- validate prints coverage counts/gaps; invalid declarations fail before I/O.
- run performs live checks with an explicitly trusted local module. Use `--jobs 1` through `--jobs 8` to bound concurrency; default 1.
- evaluate consumes an explicit trusted producer JSON bundle with observations and cleanup; this is offline evaluation, not live target verification.
- --help and --version are available. Add --json or --junit to run/evaluate for versioned machine-readable output. See [reporting](reporting.md).

Exit codes: 0 PASS/valid, 1 FAIL, 2 INCONCLUSIVE, 3 ERROR, 4 invalid command/input/module. Raw errors, credentials, response bodies and paths are not echoed by the CLI. Use opaque identifiers; executable fixture modules can themselves log or perform arbitrary operations and are not sandboxed. CI should fail on any nonzero exit code.

## Profiling (M3-04)

```sh
npm run build
node scripts/profile-startup.mjs
node scripts/profile-core.mjs
node scripts/profile-adapters.mjs
```

The core profile scales 4/64/256 cases with full coverage and 2 observations per case; separately reports first and warm execution, process peak RSS and heap. It is synthetic, not adapter I/O. The live profile uses one independently seeded disposable fixture and counterbalanced concurrency 1/2 samples with equal facts, setup and teardown timings, layer-specific timings and process RSS. The startup profile launches seven fresh Node CLI processes; it includes module loading, validation and process exit, without flushing OS caches. The live profile separately samples owned-container cgroup v2 memory peak/current and cumulative CPU microseconds where available (null otherwise); these include setup and all samples, not an isolated per-case measurement. RSS excludes Docker. Use raw CI logs for measured evidence. No fixed timing threshold or competitive superiority claim. Connection pooling remains an evaluation item; no safety gate is removed for speed.

## Same-role PostgreSQL batches

Custom transports retain the single-case protocol by default (`batchSize: 1`). The owned example opts into `batchSize: 16`. The batch protocol emits one JSON line per requested case, with caseId, verified and rows, in exact request order, or one verified:false identity failure. Each case still gets its own bounded SELECT in one fresh ordinary-role read-only repeatable-read transaction; no cross-actor reuse. Container verification happens on each batch. The total batch deadline is the configured timeout, not multiplied by batch size. Missing inventory is never queried. A malformed, partial, duplicate, reordered or oversized batch, aborted session or unverified exit invalidates the entire batch. No retry or hidden fallback. A batch shares a snapshot rather than independently opening one snapshot per case; use batchSize 1 if per-case transaction boundaries are required. This is appropriate only for the owned stable synthetic fixture, not arbitrary live systems.
