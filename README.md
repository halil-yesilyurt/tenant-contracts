# Tenant Contracts

A proposed contract-based testing toolkit for verifying tenant isolation across PostgreSQL and HTTP application boundaries.

**Status:** owner-authorized M3 development / pre-release. Historical REVISE and independent validation gap (0/3) remain in [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19). No published package or stable API. Release remains blocked.

Multi-tenant applications often enforce access at several layers. Tenant Contracts explores whether a shared authorization expectation can reduce duplicate test definitions while retaining layer-specific evidence and failure diagnostics.

The initial experiment is read-only, uses disposable local fixtures, and compares the proposed workflow against ordinary SQL and HTTP tests. The project does not claim to certify an application as secure.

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
- [Roadmap](ROADMAP.md)
- [Development](docs/development.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

Development is tracked in [issues](https://github.com/halil-yesilyurt/tenant-contracts/issues). The project is licensed under [MIT](LICENSE).
