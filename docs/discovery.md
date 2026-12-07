# Discovery and feasibility

Review date: 2026-12-07. Evidence is documentary unless otherwise stated. This is not a market-size estimate, a trademark clearance, or a platform approval.

## Problem and audience

Teams maintaining PostgreSQL-backed multi-tenant applications need to detect access-control regressions when database policies or application authorization change. The proposed initial audience is TypeScript teams with existing integration tests and disposable test environments.

OWASP recommends explicit actor-resource-action expectations and continuous authorization regression testing, including tenant boundaries. This establishes the relevance of the problem, not demand for an additional tool.

## Alternatives

| Alternative | Documented strengths | Question for the experiment |
| --- | --- | --- |
| [pgTAP](https://pgtap.org/documentation.html) | SQL assertions and database test suites | Is the proposed SQL integration simpler than existing tests? |
| [pgrls](https://github.com/pgrls/pgrls) | RLS static analysis, policy comparison and isolation testing | Can the proposed model add useful cross-layer evidence without duplicating RLS analysis? |
| [TenantFence](https://github.com/ranajahanzaib/tenant-fence) | Controlled HTTP fixtures and isolation/mutation checks | Does sharing a contract with database tests materially reduce effort? |
| [pytest-authz-matrix](https://pypi.org/project/pytest-authz-matrix/) | Authorization matrix tests in Python | Is there a simpler fit for TypeScript projects with existing runners? |
| [authz-core](https://www.npmjs.com/package/@vensofts-integration-testkit/authz-core) | TypeScript authorization testing | What does the additional database layer provide beyond existing integration tests? |
| Ordinary SQL + HTTP integration tests | No new testing abstraction; full local control | This is the primary comparison baseline. |

No claim of uniqueness is made. The alternatives were identified through their public documentation; installation, feature parity, licensing and performance have not been independently verified. Do not copy competitor implementations. Evaluate adoption of an existing tool before committing to a new one.

## Hypothesis

For equivalent access expectations, one contract with explicit SQL and HTTP mappings can reduce duplicated expectation definitions and improve diagnostics without obscuring fixture validity, identity or layer-specific behavior.

Reject the hypothesis if the mapping/configuration overhead offsets the gain, if outcomes become less reliable, or if existing tools already provide a better workflow.

## Evidence plan

Use one synthetic resource with two tenants and ordinary user identities. Implement equivalent baseline tests and a minimal contract-based experiment. Record cold setup steps, elapsed hands-on time (with environment details), duplicate expectation count, mapping effort and observed diagnostics. Repeat with secure and deliberately incorrect local fixtures. Treat missing fixture or invalid identity as non-passing. See [prototype](prototype.md).

Seek feedback from at least three independent target developers before claiming external demand. Pilot against two separately authorized test applications before a stable release. Neither has happened yet.

## Name and publication

Tenant Contracts is provisional. Exact-name web search did not establish an obvious same-name developer tool, but search absence is not proof of registry availability or trademark clearance. Scoped npm ownership and official trademark searches remain open. See [release readiness](release-readiness.md).

## Decision

The bounded experiment has concluded with a REVISE decision; see [M2 evidence](m2-evidence.md). The initial hypothesis was not positively established against a shared ordinary baseline. The planned human authoring-time measure and external feedback remain unverified, with a pre-M3 gate in [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19). No product implementation, package publication, public visibility change or claim of verified isolation is authorized by this document.

## Sources

- [OWASP Authorization Regression Testing](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Regression_Testing_Cheat_Sheet.html)
- [OWASP Authorization Testing Automation](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Testing_Automation_Cheat_Sheet.html)
- [PostgreSQL row security policies (18)](https://www.postgresql.org/docs/18/ddl-rowsecurity.html)
- Alternative project documentation linked above; reviewed 2026-12-07.
