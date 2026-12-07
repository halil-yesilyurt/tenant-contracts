# ADR 0001: Validate the contract model before building a platform

Date: 2026-12-07
Status: Accepted for the bounded experiment; outcome REVISE (see [M2 evidence](../m2-evidence.md))

## Context

Existing PostgreSQL and HTTP authorization tooling reduces the value of another standalone scanner. The unverified hypothesis is that shared expectations across explicit adapter mappings improve test authoring and evidence.

## Decision

Start with one local read-only experiment and a normal integration-test baseline. Prefer one TypeScript package with internal modules and an existing test runner; defer workspaces, CLI and external adapter APIs until their need is demonstrated. Target Node.js 24 initially and reassess supported LTS lines before public release. Do not use an application starter template. Keep dependency selection and lockfile in a separate engineering-foundation change.

## Alternatives

- Build a multi-package CLI immediately: higher setup and maintenance cost before demand is known.
- Extend an existing project: still a valid outcome if the comparison finds sufficient capability.
- Use ordinary SQL and HTTP tests: required baseline and fallback if the hypothesis fails.

## Consequences

The initial experiment may be discarded. No compatibility promises are made yet. Scope expansion requires measured evidence rather than feature count.

Reference: [Node.js release schedule](https://github.com/nodejs/Release).
