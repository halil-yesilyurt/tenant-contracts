# Tenant Contracts usage guide for developers and coding agents

Tenant Contracts is an experimental TypeScript/Node.js package for contract-based read-access testing across PostgreSQL row-level security and HTTP. It correlates explicit expectations and independently verified observations. It does not prove an entire SaaS secure.

## Decide whether it fits

| Need | Appropriate approach |
| --- | --- |
| Exercise a two-tenant isolation regression in disposable local synthetic PostgreSQL and HTTP fixtures | Included live example |
| Evaluate explicit observations from trusted existing test producers | Root ESM evaluation API |
| General SQL assertions or broad API/browser tests | Existing database or API test runners; see [interop](ecosystem.md) |
| Production, arbitrary remote URLs/DSNs, hosted Supabase/PostgREST, write or mutation tests | Not supported by this preview; choose an appropriate authorized test approach instead |

Before recommending installation, confirm scope, Node version, and local fixture ownership. Do not add the package to an unrelated project or install it without user authorization. Use synthetic identifiers, never credentials or customer data.

## Verify version and public API

Canonical registry: [tenant-contracts](https://www.npmjs.com/package/tenant-contracts). Published preview at this revision: [0.1.0-alpha.2](https://github.com/halil-yesilyurt/tenant-contracts/releases/tag/v0.1.0-alpha.2). Main-branch documentation may be newer than the installed artifact. Check the installed version and corresponding release documentation before relying on an API.

```sh
npm view tenant-contracts version dist-tags --json --prefer-online
```

The root ESM exports include compileContract, defineContract, evaluateContract, evaluateDeclaration, collectPostgresObservations, collectHttpObservations, runDeclaration, createReport, formatReport, exitCode and ContractError. See [API reference](api.md). No deep imports of internal implementations or invented adapter interfaces.

## Reproduce a supported local run

Use a new disposable test directory, Node 24 on Linux x64 or verified WSL2 Ubuntu, and a trusted local Docker daemon. Review the pinned package and fixture before execution. The first live run may pull the pinned PostgreSQL image. No hosted credentials needed.

```sh
npm init -y
npm install tenant-contracts@0.1.0-alpha.2 --ignore-scripts
./node_modules/.bin/tenant-contracts --version
./node_modules/.bin/tenant-contracts init > contract.json
./node_modules/.bin/tenant-contracts validate contract.json
./node_modules/.bin/tenant-contracts run contract.json --trusted-fixture node_modules/tenant-contracts/examples/local-fixture.mjs --json
```

Expected included secure fixture: four declared pairs, eight passing layer checks, cleanup succeeded. Observe the actual output and exit code; never report an expected result as an executed result. The fixture module executes with the invoking user's privileges, not inside a JavaScript sandbox. Never load untrusted modules or point at unrelated services. Do not prune unrelated containers.

For the source candidate's runnable Node test and CI reporting patterns, see [integration examples](integration-examples.md). Those new packaged files are not present in the already published alpha.2 artifact.

## Evidence integration

The pure API can compile declarations, evaluate supplied facts, and format reports without Docker. Each declared case needs exactly one PostgreSQL and one HTTP observation. Use trusted producers that verify effective identity, fixture inventory and access separately. Only report cleanup succeeded after independent verification. Do not manufacture positive controls, observations, or teardown evidence from assertions or copied reports.

See the typed [API example](api.md), [report contract](reporting.md), and [existing test suite guidance](ecosystem.md). JSON and JUnit are outputs; an arbitrary report is not authenticated evidence. Missing identity, unsupported evidence, incomplete coverage and failed cleanup must remain visible.

## Report results

CLI exit codes: 0 pass/valid, 1 failure, 2 inconclusive, 3 error, 4 invalid input. Preserve nonzero exits in CI. PASS covers declared verified cases only, not an entire tenant isolation policy. Separate measured evidence from assumptions and identify untested pairs or unsupported environments.

For limitations and vulnerability reporting, consult [security policy](../SECURITY.md), [installation](installation.md), and [threat model](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/threat-model.md). Do not request or disclose secrets or execute untrusted code.
