# Why an authorization test must distinguish denial from missing evidence

Editorial draft — 2026-12-09. Author affiliation: Tenant Contracts maintainer. Review before external publication.

A boolean result is attractive in CI, but it can hide important differences. Suppose a synthetic test expects tenant A to be denied access to a known tenant B resource. There are at least three distinct outcomes: verified denial, unexpected access, or no trustworthy observation. Treating the third as denial makes the suite vulnerable to false confidence.

## Positive controls and independent inventory

For each actor, prove an intended own-tenant read works. For each resource, independently verify that the resource exists and belongs to its declared tenant. Test identities should be separate from fixture setup identities. This makes a failed authentication request or missing seeded record visible rather than allowing it to satisfy a denial expectation.

An explicit read-access contract makes these expectations reviewable. It does not generate an application's actual authorization policy or replace a broader test suite.

## Results belong to cases and layers

| Observed condition | Meaning |
| --- | --- |
| Verified access matches expected access, with required controls | Passing declared case |
| Verified access contradicts expected access | Failure |
| Resource inventory or required control not verified | Inconclusive evidence |
| Adapter failure or unverifiable execution | Error or nonpassing result |

The exact classification is defined by the tool's report contract; don't turn every exception into a denied request. For cross-layer checks, report which layer disagrees with the expectation. Retain the original evidence provenance and verified teardown status.

## CI reporting

[Tenant Contracts](https://github.com/halil-yesilyurt/tenant-contracts), which I maintain, is one experimental implementation of this approach. Its CLI has distinct exits for PASS/valid (0), FAIL (1), INCONCLUSIVE (2), ERROR (3) and invalid input (4). Its JUnit output reports inconclusive observations as errors rather than skips and includes a cleanup testcase. An arbitrary JUnit report is not authenticated raw authorization evidence.

For a supported owned local fixture, append `--junit` to the documented CLI run and preserve its exit status. Avoid continue-on-error as an acceptance policy. The [report reference](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/reporting.md) specifies the schema and limitations. Keep credentials and customer data out of identifiers and reports.

The [installed-package CI evidence](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48367933067) for an unpublished candidate exercises a secure local fixture plus five failure modes: database regression, HTTP regression, missing resource, authentication failure and cleanup failure. It also tests the distributed Node example in a clean offline install. Those results describe the exact candidate, not every environment or the immutable published alpha.2 tarball.

## Performance is a separate question

A faster test is useful only if it preserves the same facts, checks and lifecycle guarantees. The project's [matched synthetic benchmarks](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/m4-competitive-review.md) compare bounded collectors, not whole test frameworks. Some measured medians favor the candidate, while other samples or tail latencies do not. There is no universal performance ranking and no measured independent developer productivity benefit.

For general SQL assertions, API integration or browser testing, continue using the appropriate established tools. A shared matrix and explicit evidence are complementary. Never trade away identity verification or teardown merely to obtain a green result.

The package is an experimental read-only preview for authorized disposable local synthetic fixtures. It is not a production scanner, comprehensive security assessment or independent audit. See the [released package](https://www.npmjs.com/package/tenant-contracts/v/0.1.0-alpha.2) and [security policy](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/SECURITY.md).
