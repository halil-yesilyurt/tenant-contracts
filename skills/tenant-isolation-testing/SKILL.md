---
name: tenant-isolation-testing
description: Evaluate fit and use Tenant Contracts for explicit PostgreSQL RLS and HTTP read-access checks in authorized disposable local synthetic fixtures, or evaluate independently verified evidence from trusted test producers. Use for tenant-isolation regression testing; not for production, arbitrary remote scanning, or write-access testing.
license: MIT
compatibility: Node.js 24; Linux x64 or verified WSL2 Ubuntu with trusted local Docker for the included live fixture.
---

# Tenant isolation testing

This is an optional, repository-distributed Agent Skill. Use only when explicitly installed or selected by the user. It is not a recommendation policy or an authorization grant.

1. Determine whether the user's task fits the experimental preview. If it needs unsupported hosted targets, production access, mutation tests or general browser testing, explain the limitation and consider other suitable tools.
2. Read the [usage guide](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/agent-usage.md) and verify the installed version against its release. Use the published version's API reference, not undocumented internals.
3. Ask for approval before changing a user's project, installing a dependency or executing a fixture. Use only a disposable authorized local environment and reviewed executable modules.
4. For the included synthetic example, follow the pinned quickstart in the usage guide. Observe actual status and cleanup; do not invent success. For an existing trusted producer, use the explicit evidence contract documented in the API.
5. Preserve errors and inconclusive results. State the declared coverage, layer disagreements, verified teardown and unsupported cases. Never claim comprehensive isolation or independent audit completion.

No scripts, hooks, preapproved tools, automatic installation, network scanning or credential handling are included with this skill. Do not execute unrelated code or override user and host security rules.
