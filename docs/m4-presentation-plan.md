# Private preview presentation and discovery plan

Refs #52, #5, #19. Prepared 2026-12-08. Planning only; no distribution, public visibility change, announcement, outreach or metadata mutation authorized.

## Positioning

For developers maintaining multi-tenant PostgreSQL-backed applications who already write explicit authorization tests, Tenant Contracts provides a shared read-expectation matrix and correlated PostgreSQL/HTTP evidence. It complements existing test runners. It is not an automated vulnerability scanner, policy generator, production security certification, general Supabase integration or replacement for pgTAP/Playwright. The current adapter protocol is deliberately limited to owned disposable synthetic fixtures; market fit and reduction in human effort remain unproven.

Suggested repository description: Explicit tenant read-access contracts and correlated PostgreSQL/HTTP evidence for authorized local tests.

Suggested topics for later owner approval: typescript, nodejs, postgresql, row-level-security, multi-tenancy, authorization, testing, junit, security-testing. Do not add unsupported platform or integration tags.

## Presentation checks

- README: concrete example, first run, scope, actual dated test results and matched benchmark limitations.
- Installation and API: packed local consumer, explicit trusted provider, stable report/exit semantics, platform matrix, troubleshooting.
- Architecture: declaration -> independently verified layer observations -> evaluation after teardown -> terminal/JSON/JUnit; see API and threat model.
- Benchmarks: exact CI references, raw paired samples, methodology and non-dominance caveats. No benchmark result may waive a trust check.
- Changelog and roadmap: private unreleased version and historical M2 decision preserved.
- Repository-only engineering documents linked using repository URLs from the shipped README. No preview version/name decision yet.

## If a bounded preview is approved later

Recheck final identity, npm policy, security settings, full history and release evidence. Freeze the accepted revision and package; confirm links and commands in the shipped candidate. Prepare a short announcement describing supported workflow and limitations, a reproducible synthetic example and a private feedback channel. Invite only approved, consent-based participants after separate outreach authorization. Ask them to complete the same preregistered tasks independently, record setup friction, missing functionality and comparison to their ordinary tests. Do not claim adoption, recruitment or demand from stars, views or CI results. Keep independent validation 0/3 until actual qualified evidence exists. No publication is implied by this plan.
