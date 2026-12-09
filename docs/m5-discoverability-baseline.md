# M5-02 discoverability baseline and metadata review

Snapshot: 2026-12-09. Package: tenant-contracts@0.1.0-alpha.2. This is an experimental-preview discovery plan, not a claim of adoption or search-engine ranking. No publication or outreach is authorized here.

## Baseline

GitHub API at the snapshot: 0 stars, 0 forks, 12 relevant repository topics, npm homepage link and the repository description “Verify tenant isolation across PostgreSQL and HTTP with contract-based tests.” Keep the description and topics: they already identify the main problem and technologies, without overstating supported scope.

Public web research sampled exact project name plus repository owner, package name with npm, a site-restricted npm query, and a broader PostgreSQL/RLS/HTTP tenant-isolation testing query. The research client did not provide a usable result set for verification; presence or absence in Google results could not be established. This is not a Google index check or location-controlled ranking. Direct npm registry and downloads endpoints were unavailable to the research client. Do not substitute zero or infer current downloads from the earlier owner observation. The owner previously verified latest and next at alpha.2 and successful clean installation.

## Search intent and positioning

| Query family | Relevant content | Boundary |
| --- | --- | --- |
| tenant isolation testing / multi-tenant authorization testing | README overview, explicit matrix and quickstart | read-access cases only |
| PostgreSQL RLS testing / row-level security regression tests | local fixture and database gate | pinned local synthetic schema |
| HTTP API authorization testing / cross-tenant read-access tests | independent HTTP identity and evidence | loopback fixture, not remote scanning |
| contract-based authorization testing / TypeScript test toolkit | typed API, report schema and existing producers | trusted evidence, no automatic certification |
| SaaS security testing | scope and security FAQ | not a comprehensive SaaS security scanner |

The [M4 comparative review](m4-competitive-review.md) documents pgTAP, pgrls, Playwright and other alternatives. [OWASP multi-tenant security guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) identifies tenant isolation and authorization matrices as relevant concerns. Position this package as a bounded complementary evidence tool, not a replacement for broader framework features. No demand, ranking or competitive superiority claim.

## Implemented source changes

- README: problem-oriented first paragraph, clear use cases and limits, pinned quickstart with scripts disabled, source-versus-registry release distinction and concise FAQs.
- Manifest: descriptive search phrase and relevant keywords for multi-tenancy, RLS, authorization, integration/regression testing and TypeScript/Node.js. No unrelated framework, AI or production claims.
- Preserve package identity, version, runtime behavior, lockfile, content policy, existing release tag, 2FA and staged publishing. The source metadata and README are for a future separately approved package release. The published alpha.2 tarball is immutable, and its metadata/README will not be changed by merging this PR. Do not republish alpha.2.

## Reproducible baseline collection

Use the public npm API without login or credentials. A successful response is an observation at collection time. Record date, endpoint, result count, exact package position within returned results (or not present within that sample), and any errors. Do not interpret downloads as unique users. Do not submit repetitive synthetic traffic or automate fake engagement.

```sh
npm view tenant-contracts version dist-tags description keywords --json --prefer-online
curl -fsS --max-time 20 https://api.npmjs.org/downloads/point/last-week/tenant-contracts
```

For registry search, query the public `https://registry.npmjs.org/-/v1/search` endpoint with URL-encoded text and size=20. Sample exact package name, tenant isolation testing, PostgreSQL RLS testing, multi-tenant authorization testing and contract-based authorization testing. Use a fixed query set and retain only returned package names/rank and aggregate metrics. Search client failures are unavailable, not absence. Run the same method after a separately approved release to compare; changes are not causal proof.

## Acceptance and next gates

- Source metadata, scope and README review completed; PR CI and main verification required.
- Public search observation recorded with limitations.
- Owner WSL measurements were subsequently recorded on 2026-12-09: 275 downloads for December 2–8, exact package-name search rank 1, and the four other fixed queries outside the returned top 20. See [M5-09 baseline](m5-adoption-metrics.md). No Google ranking or unique-user claim.
- M5-03: agent-readable guidance and independent discovery queries, no hidden ranking instructions.
- M5-05: decide on crawlable docs site with canonical URLs, sitemap and site-owner verification where applicable.
- M5-08: independent developer feedback. M5-09: repeat metrics consistently.
- No promotion before security owner gate is accepted; no new publication in this change.

Sources: [npm package discovery](https://docs.npmjs.com/searching-for-and-choosing-packages-to-download/), [npm package metadata](https://docs.npmjs.com/files/package.json/), [Google AI search optimization](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide). These explain relevant discovery practices, not ranking guarantees.
