# Evidence interoperability (M3-07)

Tenant Contracts complements existing runners. It does not interpret arbitrary test assertion pass/fail, TAP or JUnit output as access evidence. Trusted producers must independently verify actor identity, fixture existence/ownership, observed access and successful teardown, and provide one explicit observation per case/layer. The core also verifies actual same-layer positive controls; missing or duplicate slots are rejected.

```ts
import { evaluateDeclaration, formatReport, exitCode } from "tenant-contracts";

const evaluation = evaluateDeclaration(contract, observations, cleanup);
console.log(formatReport(evaluation, "terminal"));
process.exitCode = exitCode(evaluation);
```

For Node's native runner or Vitest, assert evaluation.summary.status is PASS after the producer lifecycle. For Playwright, use verified API response identity/status/body and dispose the APIRequestContext; report errors as errors rather than deny. For pgTAP/pgrls-test, capture explicit verified SQL facts separately from assertions, then use the same observation format. Do not convert generic failed or passed assertions to deny/allow.

The isolated CI suites retain historical experiments unchanged and add product API tests using the existing actual pgTAP and pgrls-test SQL producers, independent loopback HTTP producers using Vitest/native fetch and Playwright APIRequestContext, and secure/intentional regression cases. The producers return only after verified teardown. No root/runtime dependency is added. Native Node runner and GitHub Actions execute the product fixtures directly.

Supabase-hosted projects, arbitrary PostgREST/Auth integration, browser UI automation and arbitrary third-party result importers are not verified product integrations. The current local PostgreSQL and HTTP protocols are deliberately narrow. No remote target or production connection is authorized.

See [integration examples](integration-examples.md) for the packaged Node test and exact evidence paths for the existing producers.

## GitHub Actions example

On a supported Linux runner, install locked dependencies with scripts disabled, build, and run the owned local synthetic fixture:

```sh
npm ci --ignore-scripts
npm run build
node bin/tenant-contracts.mjs run examples/contract.json --trusted-fixture examples/local-fixture.mjs --junit > report.xml
```

Preserve the command exit code; never use continue-on-error to treat failed/inconclusive runs as passing. The report is an output artifact, not an input for subsequent security claims. Keep credentials out of identifiers and do not execute untrusted fixture modules.
