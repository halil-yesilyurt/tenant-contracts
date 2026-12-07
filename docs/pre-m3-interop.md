# External producer experiment (P3-03)

Related to #19 and the [pre-M3 protocol](pre-m3-validation.md). This is private test-only work, not an adapter or public API. Until the exact-head run completes, the experiment is **unverified**.

## Selected producer artifacts

- PostgreSQL base: existing M2 pinned PostgreSQL 18.7/Trixie image and verified no-network Docker fixture primitives.
- pgTAP 1.3.4 (PostgreSQL license), Linux amd64 Trixie PostgreSQL 18 package from [CNPG Extensions, 2 December 2026](https://cnpg-extensions.github.io/extensions/pgtap/), [immutable platform digest](https://github.com/cnpg-extensions/postgres-extensions-containers/pkgs/container/pgtap/1677522716?tag=1.3.4-202612020242-18-trixie): `ghcr.io/cnpg-extensions/pgtap@sha256:bbb2d163534e0a016f3bdb3352c343486b9e304e9f6e7ada3b5836cdc7ce3463`. The catalog lists one shipped package, its license and no advisories in the publisher's 6 December Grype/OSV evidence; that is a publisher scan, not our own independent vulnerability scan. Upstream source: [theory/pgtap](https://github.com/theory/pgtap).
- Vitest 5.1.2: existing isolated locked experiment, MIT; npm ci --ignore-scripts, npm audit and lock hash are retained in CI. No root dependency or lock changes. HTTP requests use Node's built-in fetch and independent Vitest assertions.

## Execution and bounds

Run the existing CI isolated Vitest step (it copies compiled code and tests into a temporary directory and installs only the locked experiment). In addition to the earlier compatibility smoke, it now runs producer-interop.test.mjs. The pgTAP extension image is pulled by digest, created but never started, and only two regular control/SQL files are copied into an already verified disposable PostgreSQL target. No host bind mounts, published ports, privileged containers, external target or network inside the fixture. Extension version is checked after install. This experiment is amd64-specific; it is not a support claim for other platforms.

pgTAP executes a normal plan/ok/finish assertion as the ordinary role and emits explicit JSON facts from the same transaction. The independent mapping checks identity, privileges, forced RLS, run marker and seeded resource ownership. TAP pass/fail is checked independently but is never used to infer access. The HTTP producer performs real authenticated loopback requests with explicit identity markers, resource verification, direct assertions and bounded transport. Both produce small in-memory observations, then reuse only the existing classification/reporting modules. The two minimal services use equivalent synthetic records and policy expectations, not shared raw observations. No raw reports, credentials, or payloads are persisted.

Scenarios: secure, SQL regression, HTTP regression, missing fixture, failed positive control, invalid HTTP identity and stopped listener. Incomplete/duplicate evidence and unverified cleanup fail closed. This tests a narrow evidence mapping, not ease of integrating existing third-party reports or a reusable adapter. Runtime is not human maintenance time.

## Other alternatives and blockers

- [pgrls-test](https://github.com/pgrls/pgrls) documents a TypeScript client with pg/postgres.js adapters and transaction-scoped role switching (upstream documentation describes ts-v0.6.3). The existing Docker fixture does not publish or mount a database socket. Its psql-over-docker-exec approach is not a persistent driver session. A supported driver experiment needs its own reviewed lock, artifact/notice audit and a reviewed connection topology. The agent runtime has no Docker or npm registry connectivity; exact package metadata and tarball could not be independently retrieved there. Do not claim execution or compatibility. Do not relax target isolation merely to run another tool.
- [Playwright APIRequestContext](https://playwright.dev/docs/api/class-apirequestcontext) is another independent HTTP producer candidate; the already locked Vitest experiment avoids additional dependencies and browser binaries. Playwright is not installed or run; no compatibility claim.
- Independent external SQL and HTTP producer executions are required for a positive decision. A code commit alone is not proof. Record CI results and any provisioning failures before evaluating the gate.
