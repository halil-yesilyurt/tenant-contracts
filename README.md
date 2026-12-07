# Tenant Contracts

A private development candidate for contract-based testing for verifying tenant isolation across PostgreSQL and HTTP application boundaries.

**Status:** owner-authorized M3 development / pre-release. Historical REVISE and independent validation gap (0/3) remain in [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19). No published package or stable API. Release remains blocked.

Multi-tenant applications often enforce access at several layers. Tenant Contracts explores whether a shared authorization expectation can reduce duplicate test definitions while retaining layer-specific evidence and failure diagnostics.

The initial experiment is read-only, uses disposable local fixtures, and compares the proposed workflow against ordinary SQL and HTTP tests. The project does not claim to certify an application as secure.

## Try the private development candidate

On Node 24 and a supported Linux/WSL host with local Docker:

```sh
npm ci --ignore-scripts
npm run build
node bin/tenant-contracts.mjs init > contract.json
node bin/tenant-contracts.mjs validate contract.json
node bin/tenant-contracts.mjs run contract.json --trusted-fixture examples/local-fixture.mjs
```

The example creates and removes only its own synthetic disposable fixture. The candidate supports read-only access checks, explicit local endpoint mappings, bounded concurrency and evidence evaluation. It does not support arbitrary application targets or production systems. See [adapter and CLI guide](docs/m3-adapters-cli.md) for trust boundaries, exit codes and profiling.

## Install the private candidate locally

From an authorized checkout, build and create the local npm tarball (no registry publication):

```sh
npm ci --ignore-scripts
npm run build
npm pack --ignore-scripts
```

See [installation and clean consumer instructions](docs/installation.md), [API reference](docs/api.md), and [benchmark methodology](docs/benchmarks.md). The package remains private; the local name is provisional and not a published registry identity.

## Project documents

- [Discovery and feasibility](docs/discovery.md)
- [M2 evidence and decision](docs/m2-evidence.md)
- [Prototype specification](docs/prototype.md)
- [Disposable fixture experiment](docs/fixture.md)
- [Threat model](docs/threat-model.md)
- [Release readiness](docs/release-readiness.md)
- [Architecture decisions](docs/adr/0001-prototype-before-platform.md)
- [Owner-authorized M3 and core ADR](docs/adr/0002-owner-authorized-product-core.md)
- [Candidate core API](docs/product-core.md)
- [Local adapters, performance and CLI](docs/m3-adapters-cli.md)
- [Reporting](docs/reporting.md)
- [Evidence interoperability](docs/ecosystem.md)
- [Security and quality gates](docs/quality-gates.md)
- [Installation, platform support and troubleshooting](docs/installation.md)
- [API reference](docs/api.md)
- [Benchmark methodology](docs/benchmarks.md)
- [Changelog](CHANGELOG.md)
- [Roadmap](ROADMAP.md)
- [Development](docs/development.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

Development is tracked in [issues](https://github.com/halil-yesilyurt/tenant-contracts/issues). The project is licensed under [MIT](LICENSE).
