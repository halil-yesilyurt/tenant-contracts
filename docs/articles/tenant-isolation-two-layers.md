# Testing tenant isolation at both the PostgreSQL and HTTP boundary

Editorial draft — 2026-12-09. Author affiliation: Tenant Contracts maintainer. Review before external publication.

A database policy can be correct while an application's HTTP response is wrong. The reverse is also possible: an HTTP endpoint rejects a request, but the underlying database role can still read another tenant's row. Neither observation substitutes for the other.

Consider two tenants, A and B, with one resource each. Begin with a deliberately small, authorized local test fixture. Seed both resources independently of the identities being tested, and record their ownership. Then declare the expected read decisions:

| Actor | Resource A | Resource B |
| --- | --- | --- |
| Tenant A | Allow | Deny |
| Tenant B | Deny | Allow |

The own-tenant cases are positive controls. Without them, an unavailable database, broken login or missing fixture could look like perfect isolation.

## Database evidence

Use the effective application role rather than an administrator. Check the identity and policy context before reading the known synthetic resource. PostgreSQL's [row security documentation](https://www.postgresql.org/docs/18/ddl-rowsecurity.html) explains that superusers and roles with BYPASSRLS bypass row security; table owners normally bypass it unless row security is forced. The exact role and claim mapping depends on the application. pgTAP is a useful general-purpose SQL assertion tool; a successful pgTAP test does not by itself exercise the HTTP stack.

## HTTP evidence

Use separate authorized test identities and verify that the response is associated with the intended identity and fixture. Check own-tenant reads first. A missing row, authentication failure or network error is not proof that a cross-tenant read was denied. An unexpected successful read of the other tenant's known resource is a failure; do not silently reinterpret it as missing data. General HTTP clients and runners such as [Playwright APIRequestContext](https://playwright.dev/docs/api/class-apirequestcontext) can support these tests when the application-specific facts are verified.

## One matrix, two observations

A shared matrix avoids maintaining different expectations for the database and HTTP checks. The evidence still needs to be collected independently. This is the idea behind [Tenant Contracts](https://github.com/halil-yesilyurt/tenant-contracts), an experimental TypeScript package I maintain. It evaluates explicit read decisions, reports disagreements and checks verified teardown. Its live example is a deliberately narrow local synthetic fixture, not a drop-in production scanner.

In a disposable test directory with Node.js 24, a trusted local Docker daemon and supported Linux x64 or previously verified WSL2 Ubuntu, review the bundled fixture before running:

```sh
npm init -y
npm install tenant-contracts@0.1.0-alpha.2 --ignore-scripts
./node_modules/.bin/tenant-contracts init > contract.json
./node_modules/.bin/tenant-contracts run contract.json --trusted-fixture node_modules/tenant-contracts/examples/local-fixture.mjs --junit > report.xml
```

The expected secure example has four declared pairs, eight layer checks and one cleanup testcase. Actual output and exit status must be observed; this is not a test of the reader's application. The first run may pull the pinned image. The trusted fixture module executes with the invoking user's privileges.

The useful outcome is a report that distinguishes a verified violation, an inconclusive observation and an execution error. Preserve nonzero exits in CI and investigate missing evidence before accepting a result. Extend your real application's tests separately with authorization, write and other relevant scenarios.

## Limits and further reading

The preview does not support arbitrary remote targets, production connections, hosted Supabase/PostgREST or mutation tests. A passing local report cannot certify a SaaS. See the [released source](https://github.com/halil-yesilyurt/tenant-contracts/tree/v0.1.0-alpha.2), [scope and security](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/SECURITY.md) and [integration evidence](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/ecosystem.md). The main branch can be newer than the published artifact. Independent user-benefit and security validation remain open.
