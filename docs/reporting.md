# Candidate report schema v1 (M3-06)

Only original immutable results returned by evaluateDeclaration or runDeclaration can be passed to createReport, formatReport or exitCode. The declaration snapshot used during evaluation is retained internally; subsequent caller mutation or a copied/forged evaluation cannot alter report metadata. This is provenance inside a trusted process, not a signature or proof of producer honesty. To evaluate evidence from another process, supply the explicit contract and raw observations again, not a report.

```ts
import { evaluateDeclaration, createReport, formatReport, exitCode } from "tenant-contracts";

const evaluation = evaluateDeclaration(declaration, observations, verifiedCleanup);
const report = createReport(evaluation);
const json = formatReport(evaluation, "json");
const code = exitCode(evaluation);
```

JSON contains schemaVersion (1), cases, coverage, and summary. Each case contains opaque caseId, actor, actorTenant, role, resource, resourceTenant, expected, postgres and http result, statusDisagreement and accessDisagreement. Each layer result contains caseId, layer, expected, observed (allow, deny or null), status and reason. Coverage counts and explicit gaps only concern the declared actors/resources. Summary contains status, counts and cleanup. See [schema](report-v1.schema.json).

Terminal output describes affected actor/resource/tenant, each layer, reason and fixed remediation guidance. No raw credential, endpoint, SQL, response, stack or producer message is copied. Use synthetic opaque identifiers; the tool cannot distinguish secrets deliberately encoded as valid identifiers. Trusted executable providers can emit their own logs outside the report.

Use CLI --json or --junit, mutually exclusive. Default is terminal. Status exit codes remain 0 PASS, 1 FAIL, 2 INCONCLUSIVE, 3 ERROR; invalid command/input is 4. An incomplete evidence matrix is rejected before producing a report; missing-fixture is an explicit inconclusive observation. PASS never claims untested pairs are safe.

JUnit is a deterministic XML projection with one testcase per layer/case plus a cleanup testcase. FAIL becomes failure; ERROR and INCONCLUSIVE become error, never skipped. Unverified or failed cleanup adds an error even if all layer checks passed. Coverage metadata appears as properties; incomplete declared coverage does not silently become full coverage. CI validates XML parsing, counts, failure states and exit codes with Python standard library. No dependency or test-runner replacement is required. It is not yet a guarantee of compatibility with every JUnit consumer.
