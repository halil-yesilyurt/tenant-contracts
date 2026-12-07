# Prototype specification

Status: implemented as a bounded comparative experiment. See [M2 evidence and decision](m2-evidence.md). This is not a public API commitment.

## Scope

Read-only authorization expectations for one synthetic resource, two tenants, and ordinary authenticated actors. Verify both database observations and HTTP responses against explicit mappings. No arbitrary external target, discovery, credential generation, mutation, CLI, hosted service, telemetry, or automatic test generation.

## Contract model

A case has a unique stable ID, actor ID, actor tenant, resource ID, resource tenant, action (read only initially), and expected access (allow or deny). Fixture identifiers are synthetic and known before execution. Adapters receive explicit per-layer mappings; they must not derive database identity from an unverified HTTP response.

A database denial may appear as zero visible matching rows or a documented authorization error. An HTTP denial may be represented by a configured 403 or 404; a 404 alone is insufficient proof. Both require a verified existing fixture and a positive control. Transport failures, generic 5xx responses, missing identity evidence and unrecognized outcomes never become successful denials.

## Execution lifecycle

1. Validate unique IDs and complete mappings before target access.
2. Start a disposable fixture with a unique run identity and establish expected tenant/resource ownership.
3. Verify actor identity and positive access controls on each layer.
4. Execute cases in deterministic order with bounded timeouts. Keep independent observations for each layer.
5. Classify results; retain case ID, layer, expected and observed category, and a sanitized reason.
6. Tear down the fixture even on failure. Cleanup failure blocks a successful run.

Each layer returns one of PASS (valid evidence matches expectation), FAIL (valid evidence contradicts expectation), INCONCLUSIVE (missing/unsupported evidence), or ERROR (invalid configuration, runtime or cleanup failure). Overall success requires all required cases and layers to PASS and cleanup to succeed. The internal evidence report pairs exactly one classified result per case and layer in sorted case-ID order. Missing, duplicate or unexpected entries are rejected. Status disagreement and conflicting verified access observations are distinct flags: missing access evidence is not a proven access conflict. The report projects only classified fields, excludes timing and raw adapter output, and does not by itself certify successful cleanup. Cross-layer disagreement is reported, not silently reconciled. The prototype must distinguish a normal denial from an unavailable target.

## Verification matrix

| Fixture / condition | Required outcome |
| --- | --- |
| Existing own-tenant resource, ordinary actor | Both layers allow |
| Existing other-tenant resource, ordinary actor | Both layers deny |
| Deliberately incorrect database isolation | Database case fails |
| Deliberately incorrect application authorization | HTTP case fails |
| Missing resource or failed positive control | Non-passing evidence |
| Privileged SQL actor or unexpected identity | Error |
| Unavailable target or timeout | Error |
| Cleanup failure | Error |

The fixture and baseline must use the same access model, resources, and cases. Do not benchmark against a deliberately inefficient baseline.

## Experiment acceptance

- All expected outcomes above are independently exercised against the disposable fixture.
- Compare with baseline SQL + HTTP tests; count duplicated expectations, mapping lines and setup steps, record time with methodology.
- Document limitations and any contradictory outcomes. No fabricated timing or success evidence.
- Decide proceed, revise, or stop before implementing production package features.
