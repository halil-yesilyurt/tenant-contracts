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

## M3-03/04 candidate boundary

The HTTP collector accepts only a literal IPv4 loopback origin, a fixed read protocol, explicit authorization and a trusted independently verified inventory. The PostgreSQL collector accepts only a full local disposable container identifier, explicit role/resource mapping, a fixed read-only psql transaction and a trusted transport. The built-in local transport rechecks the exact run label, pinned image, isolated network and resource limits before each session. Identity, ordinary-role membership, table ownership, active forced RLS, database and marker are checked before reading the resource in the same transaction. No arbitrary user SQL or remote connection string is accepted. No target mutation is authorized.

The trusted fixture provider owns setup and independently verified teardown; the product cannot authenticate a malicious in-process provider or prove a caller-supplied inventory. Providers must honor cancellation and close after partial setup. Process cancellation cannot prove Docker-side session termination; failed/aborted commands produce errors and provider teardown remains mandatory. Never point this tool at a shared or production system. CLI run explicitly imports user-approved local executable code; never import an untrusted module. Reports project only opaque logical IDs and enumerated statuses/reasons. User modules must not log secrets.

Worker concurrency is limited to 1–8 per layer, default 1, layers run sequentially, and all workers settle before teardown. No connection pooling or target reuse across runs is enabled until safety and measured benefit are established.

## M3-06–08 review

Reports accept only the original declaration evaluation and retain the normalized declaration snapshot. Raw producer fields and arbitrary report objects are not serialized. JUnit treats inconclusive evidence and unverified cleanup as errors; it does not encode them as skipped tests. Valid logical identifiers are not secret-detection mechanisms; use synthetic opaque identifiers. The runner preflights both adapter mappings before observation I/O and snapshots execution options. Trusted provider/transport and process configuration remain outside the adversarial boundary (including environment proxy configuration and global fetch). The CLI accepts only regular bounded JSON files and rejects nonregular input without blocking on a Linux FIFO. The security gate adds actual privilege/ownership/RLS/marker and cleanup fault regressions. See [quality gates](quality-gates.md); this does not replace independent audit or the release checklist.

## Same-role batching and core fast path

Only one actor/role per PostgreSQL batch, fresh read-only transaction and complete identity/RLS/ownership/marker gate; separate bounded resource queries, exact ordered case IDs, bounded output, same total timeout, verified exit and cleanup. No role switching or connection pooling. Partial or ambiguous output fails the entire batch. A stable synthetic snapshot is the target contract; per-case isolation remains available. Core fast path is restricted to WeakSet membership of snapshots created and deeply frozen by the module, never arbitrary frozen inputs. All caller evidence remains validated. The old prototype files are unchanged.
