<p align="center">
  <img src="https://raw.githubusercontent.com/halil-yesilyurt/tenant-contracts/f64918393621c2e741b1c003fef7a86eb46b94eb/.github/assets/tenant-contracts-banner.svg" alt="Tenant Contracts — Define access once. Verify both layers." width="960" />
</p>

# Tenant Contracts

<p align="center">
  <a href="https://www.npmjs.com/package/tenant-contracts"><img src="https://img.shields.io/npm/v/tenant-contracts?style=flat-square&amp;color=176b64" alt="npm version" /></a>
  <a href="https://github.com/halil-yesilyurt/tenant-contracts/actions/workflows/ci.yml"><img src="https://github.com/halil-yesilyurt/tenant-contracts/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-176b64?style=flat-square" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/Node.js-24-334155?style=flat-square" alt="Node.js 24" />
  <img src="https://img.shields.io/badge/runtime_dependencies-0-176b64?style=flat-square" alt="Zero runtime dependencies" />
</p>

<p align="center"><a href="#quickstart">Quickstart</a> · <a href="#how-it-works">How it works</a> · <a href="#performance-evidence">Benchmarks</a> · <a href="https://halil-yesilyurt.github.io/tenant-contracts/">Documentation website</a> · <a href="#documentation">Docs</a> · <a href="https://github.com/halil-yesilyurt/tenant-contracts/releases">Release</a></p>

**Contract-based tenant isolation testing for PostgreSQL row-level security (RLS) and HTTP read access.**

Tenant Contracts is a TypeScript/Node.js toolkit for developers testing multi-tenant SaaS authorization in authorized, disposable local synthetic fixtures. Define expected tenant access once, collect independent database and HTTP observations, and report cross-layer disagreements without confusing missing evidence with verified denial.

**Status:** experimental preview. Documentation version: 0.1.0-alpha.4. [Check registry availability](https://www.npmjs.com/package/tenant-contracts); no stable API. Live adapters are limited to authorized disposable local synthetic fixtures; no production or remote scanning. Independent developer validation is still outstanding.

## How it works

![One contract supplies expected access to independent PostgreSQL and HTTP observations, which feed a single report.](https://raw.githubusercontent.com/halil-yesilyurt/tenant-contracts/f64918393621c2e741b1c003fef7a86eb46b94eb/.github/assets/contract-flow.svg)

## Why use a contract?

A multi-tenant application can enforce different permissions in its database and HTTP layer. A shared matrix makes the intended behavior explicit without treating a successful check in one layer as proof about the other.

| Actor | Resource | Expected read |
| --- | --- | --- |
| Tenant A | Tenant A's resource | Allow |
| Tenant A | Tenant B's resource | Deny |
| Tenant B | Tenant A's resource | Deny |
| Tenant B | Tenant B's resource | Allow |

Each pair is checked independently in both layers. A verified unexpected allow or deny is a failure; missing fixture inventory or a failed positive control cannot be mistaken for a successful denial. Reports show the affected case, layer, expected and observed access, reason and cleanup status.

## When to use Tenant Contracts

- To learn and exercise tenant-isolation regression tests across PostgreSQL RLS and an HTTP API using the included disposable local fixture.
- To define one explicit read-access matrix and distinguish unexpected access from missing identity, inventory or cleanup evidence.
- To evaluate verified observations produced by an existing Node.js test suite and emit JSON or JUnit reports for CI.

Use pgTAP or other database-focused tools for general SQL assertions, and Playwright or other API test runners for general HTTP tests. Tenant Contracts complements those tools rather than replacing them. See [evidence interoperability](docs/ecosystem.md) for the tested producer boundaries. The preview does not support production SaaS endpoints, arbitrary database connections, mutation tests or hosted Supabase/PostgREST integration.

## Quickstart

In a new test project, with Node.js 24, npm and a trusted local Docker daemon on Linux x64 or WSL2 Ubuntu:

```sh
npm init -y
npm install tenant-contracts@0.1.0-alpha.4 --ignore-scripts
./node_modules/.bin/tenant-contracts init > contract.json
./node_modules/.bin/tenant-contracts validate contract.json
./node_modules/.bin/tenant-contracts run contract.json --trusted-fixture node_modules/tenant-contracts/examples/local-fixture.mjs
```

Expected: four declared pairs, eight passing layer checks and verified cleanup. The example owns its synthetic PostgreSQL container and loopback HTTP listener; it never requires production credentials. The first live run may pull the pinned PostgreSQL image.

Pin `0.1.0-alpha.4` for reproducible installs once that version is available in the registry. Check `npm view tenant-contracts dist-tags --json` for current availability and [GitHub releases](https://github.com/halil-yesilyurt/tenant-contracts/releases) for matching source. No stable version has been released. Main-branch documentation may be newer than the immutable npm tarball. Source-based offline installation is also described in the [installation guide](docs/installation.md).

## What is included

- Explicit tenant, actor, role, resource and read expectation declarations, coverage gaps and positive controls.
- PostgreSQL read-only identity/RLS/fixture checks and independently verified loopback HTTP observations.
- Actor-isolated batching and bounded worker concurrency (1–8, default 1).
- Typed ESM API, CLI, terminal/JSON/JUnit output and stable exit codes.
- Real interoperability experiments with pgTAP, pgrls-test, Vitest and Playwright; trusted producers can supply explicit evidence without replacing their existing test runner.
- Zero runtime dependencies.

## Verification

Dated engineering evidence (2026-12-08): [CI #48076719181](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48076719181), exact head `09a4ca9800536425737673e65e53ea5e4fd76697`. This is a historical verified snapshot, not a live status indicator or a certification.

| Check | Verified result |
| --- | --- |
| Unit tests | 85/85 passed |
| Integration tests | 39/39 passed |
| Additional isolated interoperability tests | 6/6 passed (4 Vitest, 2 Node) |
| Formatting, lint, TypeScript, build | Passed |
| Locked dependency audits | 0 vulnerabilities reported at test time |
| Clean offline consumer, installed CLI, fault modes and JUnit | Passed |
| Packed size / unpacked size | 37,151 / 136,704 bytes at that revision |
| Runtime dependencies | 0 |

The package contains documentation, so its size/hash change when documentation changes. Reproduce with `npm run check`, `npm run test:integration`, `npm run pack:check` and `node scripts/check-junit.mjs`. Automated WSL2 owner-host acceptance passed for an earlier baseline; final private baseline was also accepted by the owner; the published preview was verified by matching CI, owner-built, staged and registry tarball hashes and clean npm installation. See [release evidence](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/m5-alpha-3-publication.md). See [candidate acceptance](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/m4-maintainer-acceptance.md).

## Performance evidence

Matched synthetic workloads, warm medians on Linux CI, milliseconds (lower is better):

| Workload | Cases | Tenant Contracts | Comparison |
| --- | ---: | ---: | ---: |
| HTTP collector vs Playwright Core 1.65.2 | 4 | 3.87 | 11.05 |
| HTTP collector vs Playwright Core 1.65.2 | 16 | 10.06 | 20.49 |
| HTTP collector vs Playwright Core 1.65.2 | 64 | 24.55 | 57.25 |
| PostgreSQL collector vs pgTAP 1.3.4 | 4 | 261.87 | 292.55 |
| PostgreSQL collector vs pgTAP 1.3.4 | 16 | 582.92 | 597.03 |
| PostgreSQL collector vs pgTAP 1.3.4 | 64 | 1122.48 | 1224.42 |

Sources: [HTTP peer CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48049478565), [DB peer main CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48074112036). Exact observation parity and fault checks passed. These are collector-level comparisons, not whole-framework rankings: PostgreSQL uses a common verified transport and pgTAP includes TAP bookkeeping; HTTP compares bounded sequential loopback reads and context lifecycle. Startup and teardown are excluded from warm timings. Variability matters; a prior 64-case DB run had worse candidate P95. Other tools have broader capabilities. The ordinary shared-table cross-layer baseline remains competitive. No universal speed, safety or human-effort superiority claim.

The optimized local PostgreSQL transport reduces process overhead without caching or skipping identity checks. See [benchmark methodology](docs/benchmarks.md) and [M4 results and raw evidence](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/m4-competitive-review.md).

## Scope and security

This candidate is designed for explicitly authorized local synthetic read tests. It does not discover targets, generate arbitrary SQL, test mutations, certify isolation, or support production connections. The fixture provider, local Docker daemon, transport and process environment are trusted. Never execute untrusted fixture modules. Results concern only declared and verified cases.

Linux x64/Node 24 is the CI target; WSL2 Ubuntu baseline acceptance is recorded. Native Windows, macOS, ARM64 and hosted Supabase/PostgREST are not verified. Read the [installation guide](docs/installation.md), [security policy](SECURITY.md) and [threat model](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/threat-model.md).

## Frequently asked questions

**Does a passing test prove my SaaS is secure?** No. A result applies only to declared cases with verified evidence. It cannot certify isolation or replace a broader authorization test suite or independent security review.

**Can I point this at my existing production or hosted database?** No. The included live collectors are restricted to their documented local synthetic protocols. Existing trusted test producers can provide explicit observations for the evaluation API; the preview does not authenticate those producers.

**Do I need Docker for every use?** The included live PostgreSQL example needs a trusted local Docker daemon. Compiling declarations, evaluating supplied evidence and formatting reports do not require Docker.

**Does the package require credentials or a hosted service?** Installing the public package and using its pure evaluation API require no project credentials or hosted Tenant Contracts service. The included example generates disposable test identities. Never give a fixture module you do not trust access to your local environment.

## Documentation

[Documentation website](https://halil-yesilyurt.github.io/tenant-contracts/) — overview, quickstart, evidence and security scope.

| Topic | Guide |
| --- | --- |
| Installation and troubleshooting | [Install](docs/installation.md) |
| Declarations and typed API | [API](docs/api.md) |
| Local adapters and CLI | [Adapters](docs/m3-adapters-cli.md), [HTTP](docs/http-adapter.md) |
| Reports and existing test suites | [Reporting](docs/reporting.md), [Interop](docs/ecosystem.md) |
| Runnable local integration examples | [Integration examples](docs/integration-examples.md) |
| Coding-agent and developer integration | [Usage guide](docs/agent-usage.md) |
| Validation and performance | [Quality gates](docs/quality-gates.md), [Benchmarks](docs/benchmarks.md) |
| Changes and contributions | [Changelog](CHANGELOG.md), [Contributing](CONTRIBUTING.md) |

Repository-only engineering records: [roadmap](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/ROADMAP.md), [M4 tracker](https://github.com/halil-yesilyurt/tenant-contracts/issues/46), [security review](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/m4-security-review.md), [release readiness](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/release-readiness.md). Historical research concluded REVISE; [independent validation](https://github.com/halil-yesilyurt/tenant-contracts/issues/19) remains 0/3. Future releases require separate owner approval.

Licensed under [MIT](LICENSE). See [security reporting](SECURITY.md).
