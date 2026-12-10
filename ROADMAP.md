# Roadmap

Milestones are evidence gates, not release dates. Issue links are the source of task status.

| Stage | Work | Exit criterion |
| --- | --- | --- |
| M0 — Discovery | [Comparison](https://github.com/halil-yesilyurt/tenant-contracts/issues/1), [semantics](https://github.com/halil-yesilyurt/tenant-contracts/issues/2), [fixture safety](https://github.com/halil-yesilyurt/tenant-contracts/issues/3) | Review documented scope and approve bounded experiment |
| M1 — Foundation | [Engineering setup](https://github.com/halil-yesilyurt/tenant-contracts/issues/4) | Reproducible install and verified CI |
| M2 — Experiment | [Completed comparative experiment; decision REVISE](docs/m2-evidence.md) | Bounded evidence recorded; original differentiation hypothesis not proven |
| M3 — Product | **Completed for the private candidate (2026-12-08)** — [delivery tracker](https://github.com/halil-yesilyurt/tenant-contracts/issues/31), [M3-01](https://github.com/halil-yesilyurt/tenant-contracts/issues/30), [M3-02](https://github.com/halil-yesilyurt/tenant-contracts/issues/33), [M3-03](https://github.com/halil-yesilyurt/tenant-contracts/issues/34), [M3-04](https://github.com/halil-yesilyurt/tenant-contracts/issues/36), [M3-05](https://github.com/halil-yesilyurt/tenant-contracts/issues/37), [M3-06](https://github.com/halil-yesilyurt/tenant-contracts/issues/38), [M3-07](https://github.com/halil-yesilyurt/tenant-contracts/issues/39), [M3-08](https://github.com/halil-yesilyurt/tenant-contracts/issues/40), [M3-09](https://github.com/halil-yesilyurt/tenant-contracts/issues/42), [M3-10](https://github.com/halil-yesilyurt/tenant-contracts/issues/43) | Verified core, declarations, adapters, performance, CLI/reporting, integrations, quality, benchmarks and packaging |
| M4 — Pilot and release | [M4 tracker](https://github.com/halil-yesilyurt/tenant-contracts/issues/46), [release readiness](https://github.com/halil-yesilyurt/tenant-contracts/issues/5) | Independent feedback, pilot evidence, release checklist and owner approval |
| M5 — Security and adoption | [M5 tracker](https://github.com/halil-yesilyurt/tenant-contracts/issues/73), [security baseline](docs/m5-security-baseline.md), [adoption metrics](docs/m5-adoption-metrics.md), [release gates](docs/m5-release-gates.md) | Current security controls reviewed; evidence-based discovery, tested examples and independent feedback evaluated |

M0 discovery and M1 engineering foundation are complete for the bounded experiment. M2's documented conclusion is REVISE, not a positive product gate. Human authoring time was not measured; the pre-M3 issue preserves this evidence gap rather than marking it verified.

Owner decision (2026-12-07): proceed with bounded read-only M3 despite unresolved independent benefit/demand. See [ADR 0002](docs/adr/0002-owner-authorized-product-core.md). The historical REVISE result, study thresholds and 0/3 participant count remain unchanged; residual validation is now tracked in #73. A local adapter and CLI candidate is implemented; issue closures require CI evidence. Write operations, hosted services and additional platforms are not committed. See the M3 delivery tracker for dependency order.

## Current release — 2026-12-10

The experimental preview 0.1.0-alpha.4 is available on [npm](https://www.npmjs.com/package/tenant-contracts/v/0.1.0-alpha.4). See [publication evidence](https://github.com/halil-yesilyurt/tenant-contracts/releases/tag/v0.1.0-alpha.4). See [GitHub releases](https://github.com/halil-yesilyurt/tenant-contracts/releases) for tagged source releases. Publication does not resolve the independent validation or naming evidence gaps. The next priority is feedback, defect reports and supported-scope documentation; no stable API or hosted adapters are committed.

The active development milestones are complete for the experimental preview. The public documentation site and Search Console ownership are verified; Google indexing, independent feedback, independent security review and naming clearance remain open in #73. Alpha.4 is the published documentation-only preview; no new feature milestone is planned.
