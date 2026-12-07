# M3-08 quality and security gate

Scope: bounded local synthetic read-only candidate. No security certification or general application coverage. Historical research and release gates remain separate.

| Boundary | Verification |
| --- | --- |
| Declaration and evidence | Reject malformed arrays, unsafe identifiers, incomplete/duplicate matrix, malformed facts; generated deterministic matrices up to 256 cases with corrupted evidence and failed cleanup |
| Report | Immutable original-evaluation provenance, explicit field projection, deterministic JSON/terminal/XML, reject forged evaluations; no raw producer fields |
| PostgreSQL | Actual secure/leak and role BYPASSRLS, table owner, disabled RLS and wrong marker faults in an owned disposable container |
| HTTP | Actual secure/leak/authentication faults, loopback path preflight, redirects, wrong identity/resource, missing fixture, timeout, unexpected status and bounded body |
| Lifecycle | Both adapter configurations validated before observation I/O; immutable execution options, cooperative cancellation and bounded workers, actual failed Docker removal with recovery still returns ERROR |
| CLI | Stable exit codes, invalid input, nonregular/oversized file rejection, no raw error leakage, live run and parsed JUnit |
| Interop | Real independent producer facts with both candidate API and legacy compatibility checks |
| Supply chain | Locked install without scripts, root and isolated audits, pinned Actions, read-only CI, private package, no runtime deps |

The deterministic generated test is dependency-free and reproducible; it is not exhaustive fuzzing or a mutation score. Full history secret review, package/license review, independent security audit and release gate remain M3-10/M4 work. Trusted provider/transport, local Docker daemon and Node process configuration are trust boundaries; a malicious provider or compromised host can fabricate evidence or bypass runtime restrictions. No production or remote use.
