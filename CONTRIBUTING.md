# Contributing

Tenant Contracts is an experimental preview. The [M2 research decision](docs/m2-evidence.md) and independent validation remain relevant to future scope. Discuss new features and changes to the threat model in an issue before implementation. Prefer small, independently reviewable changes over broad speculative refactors.

## Workflow

1. Choose or open an issue with a concrete problem, scope and acceptance criteria.
2. Create a short-lived branch from main.
3. Implement the change and tests together. Update documentation when behavior or supported environments change.
4. Open a pull request with the linked issue, rationale, validation commands and actual results. List any checks not run and why.
5. Merge only after the relevant checks and review are complete. Prefer squash merging; the final title must describe the change.

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), for example:

- docs: clarify supported isolation expectations
- feat(core): validate contract identifiers
- fix(postgres): reject invalid test identities
- test(core): cover missing positive controls

Do not include private application code, credentials, customer data or sensitive logs. Contributors must have permission to submit the material and preserve required license notices. Follow applicable third-party contribution and attribution requirements.

## Verification

The public source and published experimental preview are available. Build and test changes from the source checkout. Follow the [development instructions](docs/development.md) for setup and runtime checks. For documentation-only changes, check relative links, accuracy, consistency with the threat model and whitespace. Do not report checks as passing unless they ran.

Prefer a regression test for every behavioral fix. Use synthetic fixtures, explicit positive controls, deterministic failure evidence and bounded local execution. Changes to identity, target selection or cleanup require threat-model review.

Contributions are subject to the [MIT license](LICENSE) and [code of conduct](CODE_OF_CONDUCT.md). Report vulnerabilities through the [security policy](SECURITY.md), not a public issue.
