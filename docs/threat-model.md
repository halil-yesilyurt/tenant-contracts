# Threat model

Status: initial design. Applies to the planned local read-only experiment; it is not a security audit of an implemented product.

## Assets and boundaries

Protect test credentials, fixture contents, database identity, endpoint identity, local execution environment and result integrity. The runner trusts its own configuration and fixture orchestration, not arbitrary remote responses. The database adapter and HTTP adapter have different identity and transaction boundaries. All data in the example must be synthetic.

## Threats and controls

| Threat | Required control |
| --- | --- |
| Accidental production connection | Prototype owns a disposable local target; no user-supplied remote endpoint or production credentials. Verify run identity, database name and fixture marker. |
| False denial caused by absent resource | Verify fixture existence independently and require an owner positive control. |
| Privileged role bypasses PostgreSQL RLS | Verify effective role and reject superuser, BYPASSRLS and ownership bypass; inspect table RLS configuration. |
| HTTP authentication failure mistaken for authorization | Establish actor identity and positive controls; distinguish authentication, authorization and transport errors. |
| False success from incomplete mapping | Validate before execution; missing evidence is inconclusive, not pass. |
| Credential leakage | Never include tokens, passwords, connection strings or raw sensitive bodies in reports or logs. |
| Unbounded execution | Use explicit connection/request limits and deterministic teardown. |
| Untrusted build or dependency | Lock dependencies, pin Actions, use minimal CI permissions, review licenses and package contents. |
| Cross-run fixture contamination | Unique disposable environments; verify teardown and fail if cleanup cannot be established. |

SQL rollback cannot undo separate HTTP transactions. Mutation coverage requires a separate design and is explicitly deferred. No exploit delivery, brute force, target discovery, production scanning, or data collection is in scope.

The tool can only attest to observed cases, not the absence of vulnerabilities. Review this document when target selection, identity or mutation capabilities change.

Reference: [PostgreSQL row security](https://www.postgresql.org/docs/18/ddl-rowsecurity.html), [OWASP authorization regression testing](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Regression_Testing_Cheat_Sheet.html).

## M3-01 boundary update

The candidate programmatic core accepts bounded explicit declarations and raw observations from trusted producers; it does not access any target. It validates matrix completeness, classifies facts internally, checks actual same-layer controls, and gates overall PASS on cleanup. This is not authentication of producer statements or a sandbox for malicious in-process code. Do not pass secrets as identifiers. Revisit target authorization, credentials, timeouts and adapter lifecycle before M3-03.
