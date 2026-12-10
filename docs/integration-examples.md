# Tenant isolation integration examples

These examples exercise the experimental preview's authorized disposable local synthetic protocols. They are not adapters for an existing production SaaS. Keep existing application and authorization tests; use explicit facts from trusted producers instead of converting generic assertion results into allow/deny.

## Choose an example

| Goal | Example | Evidence boundary |
| --- | --- | --- |
| A first real two-layer isolation check | Installed CLI + bundled fixture | Bundled since alpha.3 |
| Native Node test-runner integration | [node-isolation.test.mjs](../examples/node-isolation.test.mjs) | Bundled since alpha.3; historical CI and maintainer clean-install test passed |
| JSON or JUnit CI result | CLI run and report commands below | Existing CLI and report semantics |
| Use existing pgTAP, Vitest, pgrls-test or Playwright facts | Existing repository experiments listed below | Exact isolated, synthetic producer experiments, not generic integrations |

## Prerequisites

Node 24, Linux x64 or previously verified WSL2 Ubuntu, and an authorized trusted local Docker daemon for live tests. Review all executable fixture code before running it; it executes with your privileges. No project credentials, customer data, arbitrary remote targets or production database connections. The fixture owns its randomly labeled disposable container and loopback HTTP listener. The pinned PostgreSQL image may be pulled on first use.

This guide describes 0.1.0-alpha.4. The Node test is included in the package; verify registry availability before installing. You can install the pinned published version or build and pack a reviewed checkout; main-branch documentation may be newer than the installed package.

## Native Node test: clean consumer

From the reviewed repository checkout:

```sh
npm ci --ignore-scripts
npm run build
npm pack --ignore-scripts
```

In a separate empty test directory, replace the tarball path with the absolute path to the artifact just built:

```sh
npm init -y
npm install --offline --ignore-scripts --no-audit --no-fund /absolute/path/tenant-contracts-0.1.0-alpha.4.tgz
node --test "$PWD/node_modules/tenant-contracts/examples/node-isolation.test.mjs"
```

The test imports the public package root, reads the bundled two-tenant contract, runs the bundled fixture through runDeclaration, then asserts the report status, verified cleanup, complete declared coverage, eight successful layer observations and no cross-layer disagreement. The expected test count is one. An assertion failure makes the runner exit nonzero. Observe the actual results; do not treat this example as a test of your own application.

The repository package check runs the exact example in a clean offline installation, not against the checkout's build output. The current package check also exercises the installed CLI's secure fixture and five distinct synthetic failure modes.

## CI: preserve evidence and failure status

Once this version is available, in a new local test project:

```sh
npm init -y
npm install tenant-contracts@0.1.0-alpha.4 --ignore-scripts
./node_modules/.bin/tenant-contracts init > contract.json
./node_modules/.bin/tenant-contracts run contract.json --trusted-fixture node_modules/tenant-contracts/examples/local-fixture.mjs --junit > report.xml
```

Run this on a disposable supported CI runner with reviewed code and a trusted local Docker daemon. In an ongoing test project, commit the approved dependency lockfile and use npm ci --ignore-scripts. Retain the command's exit status; an ERROR or INCONCLUSIVE is not a pass. JUnit contains eight layer testcases plus one cleanup testcase for the complete two-tenant contract. No generic XML importer or automatic upload is required. Review [report semantics](reporting.md).

## Existing test-runner evidence

The following repository experiments have existing CI coverage using locked isolated dependencies:

- [Node live lifecycle](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/tests/integration/m3-run.test.mjs): included secure fixture and deliberate database/HTTP regressions.
- [pgTAP + Vitest](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/tests/experiments/product-vite.test.mjs): real SQL and independent loopback HTTP observations, secure and deliberate regression checks.
- [pgrls-test + Playwright](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/tests/experiments/product-playwright.test.mjs): explicit raw observations, layer disagreement and cleanup failure.
- [Evidence bridge](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/tests/experiments/product-bridge.mjs): trusted facts, actual positive controls, completeness checks and report assertions.

These are repository experiments, not npm runtime dependencies or drop-in support for arbitrary framework output. Reproduce with the repository CI workflow and locked experiment environments. See [interoperability](ecosystem.md) and [API](api.md).

## Acceptance boundaries

A secure fixture is a positive example; deliberate policy regressions are confined to the owned local synthetic fixture. Existing package and integration tests exercise unexpected cross-tenant access, missing evidence, wrong authentication and failed cleanup. Never weaken identity, coverage or cleanup checks to make a test pass. A successful example does not prove production tenant isolation, independent security review or support for Supabase-hosted projects, arbitrary DSNs, remote APIs, or mutation testing.
