# External producer experiment (P3-03)

Related to #19 and the [pre-M3 protocol](pre-m3-validation.md). This is private test-only work, not an adapter or public API. The initial pgTAP/Vitest experiment passed [CI 47871645644](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47871645644) and merged in PR #25. The remaining-producer experiment in PR #28 requires its own successful exact-head CI.

## Selected producer artifacts

- PostgreSQL base: existing M2 pinned PostgreSQL 18.7/Trixie image and verified no-network Docker fixture primitives.
- pgTAP 1.3.4 (PostgreSQL license), Linux amd64 Trixie PostgreSQL 18 package from [CNPG Extensions, 2 December 2026](https://cnpg-extensions.github.io/extensions/pgtap/), [immutable platform digest](https://github.com/cnpg-extensions/postgres-extensions-containers/pkgs/container/pgtap/1677522716?tag=1.3.4-202612020242-18-trixie): `ghcr.io/cnpg-extensions/pgtap@sha256:bbb2d163534e0a016f3bdb3352c343486b9e304e9f6e7ada3b5836cdc7ce3463`. The catalog lists one shipped package, its license and no advisories in the publisher's 6 December Grype/OSV evidence; that is a publisher scan, not our own independent vulnerability scan. Upstream source: [theory/pgtap](https://github.com/theory/pgtap).
- Vitest 5.1.2: existing isolated locked experiment, MIT; npm ci --ignore-scripts, npm audit and lock hash are retained in CI. No root dependency or lock changes. HTTP requests use Node's built-in fetch and independent Vitest assertions.

## Execution and bounds

Run the existing CI isolated Vitest step (it copies compiled code and tests into a temporary directory and installs only the locked experiment). In addition to the earlier compatibility smoke, it now runs producer-interop.test.mjs. The pgTAP extension image is pulled by digest, created but never started, and only two regular control/SQL files are copied into an already verified disposable PostgreSQL target. No host bind mounts, published ports, privileged containers, external target or network inside the fixture. Extension version is checked after install. This experiment is amd64-specific; it is not a support claim for other platforms.

pgTAP executes a normal plan/ok/finish assertion as the ordinary role and emits explicit JSON facts from the same transaction. The independent mapping checks identity, privileges, forced RLS, run marker and seeded resource ownership. TAP pass/fail is checked independently but is never used to infer access. The HTTP producer performs real authenticated loopback requests with explicit identity markers, resource verification, direct assertions and bounded transport. Both produce small in-memory observations, then reuse only the existing classification/reporting modules. The two minimal services use equivalent synthetic records and policy expectations, not shared raw observations. No raw reports, credentials, or payloads are persisted.

Scenarios: secure, SQL regression, HTTP regression, missing fixture, failed positive control, invalid HTTP identity and stopped listener. Incomplete/duplicate evidence and unverified cleanup fail closed. This tests a narrow evidence mapping, not ease of integrating existing third-party reports or a reusable adapter. Runtime is not human maintenance time.

## Remaining producers (PR #28)

- [pgrls-test 0.6.3](https://github.com/pgrls/pgrls), MIT, with [pg 8.23.1](https://github.com/brianc/node-postgres), MIT; [Playwright Core 1.65.2](https://playwright.dev/docs/api/class-apirequestcontext), Apache-2.0. The npm registry resolved the isolated lock in [CI 47875041066](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47875041066), without lifecycle scripts. Sixteen resolved dependency entries all have SHA-512 integrity, npm registry URLs and MIT/ISC/Apache-2.0 declarations; registry audit reported zero findings at resolution. This is a metadata/license review, not legal clearance for redistributing the packages. No runtime dependency or root/Vitest lockfile changes. The temporary lock resolver workflow is removed.
- The actual pgrls-test client runs in the existing pinned PostgreSQL disposable container as the postgres OS user with the CI Node binary and locked temporary dependencies copied into a uniquely named directory. It uses a Unix socket and an ordinary NOINHERIT, NOSUPERUSER, NOBYPASSRLS session role with explicit membership, switches role using the documented client and checks current/session role, privileges, forced RLS, fixture marker, claims and rollback role restoration. Fixture owner checks and identity checks are independent of the library's visible/invisible assertions. The synthetic container is the trust boundary: the postgres OS user is not a sandbox from that disposable database. No real data, external sockets, host bind mounts, published ports or network inside the container.
- Playwright uses isolated APIRequestContext instances per synthetic actor, with explicit credentials, no redirects or retries and bounded timeout. It validates identity and row body and disposes contexts and the loopback service. No browser downloads or browser UI coverage.
- The second experiment runs via the isolated CI step using npm ci --ignore-scripts, npm audit, lock hash and npm ls, followed by node --test tests/experiments/remaining-producers.test.mjs. The two producer pairs exercise secure own/cross assertions, actual SQL/HTTP regressions, missing rows, failed controls, HTTP identity and transport errors, and SQL wrong-role and query-execution errors. Both also verify incomplete/duplicate records and unverified cleanup fail closed. Only explicit observation fields enter the candidate model; arbitrary TAP, JUnit, traces, skipped or retried tests are not accepted as evidence.

## Adoption comparison and scope

| Tool | Keep using for | Extra mapping/setup in experiment |
| --- | --- | --- |
| pgTAP | SQL-native assertions | Pinned extension installation; explicit fact projection |
| pgrls-test | Driver-based role and transaction-scoped assertions | Locked driver, synthetic session/role mapping and fact projection |
| Vitest | Existing JS runner and assertions | Loopback HTTP fixture and explicit case mapping |
| Playwright Core | Independent request contexts | Locked library, context identity and response verification |

The candidate correlates explicitly verified SQL/HTTP evidence; it does not replace the four tools or make ordinary shared helpers obsolete. The setup in the experiments is disposable-fixture setup, not a proposed production installation method. The tested APIs are read-only and bounded; no claim of other drivers, arbitrary reports, other OS/architectures, general compatibility, or human maintenance savings. pgrls-test's package has a small maintainer base and is pre-1.0; pin exact versions, review changes before upgrades. Playwright has a larger mature ecosystem but the browser-free experiment covers only APIRequestContext. No production adapter, CLI, scanner or runtime dependency is authorized.

Record the exact successful run and its counts in #19 before marking this remaining experiment verified. P3-04 human demand and timing remain a separate gate.
