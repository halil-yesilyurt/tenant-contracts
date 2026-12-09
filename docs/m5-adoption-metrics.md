# M5-09 — Adoption and discovery measurement

Baseline from owner WSL public API output, 2026-12-09: latest and next 0.1.0-alpha.2; 275 downloads during 2026-12-02 through 2026-12-08 inclusive. Download count is not a count of unique developers, successful installs or production usage.

| Fixed query (npm registry search, size=20) | Baseline rank |
| --- | --- |
| tenant-contracts | 1 |
| tenant isolation testing | outside returned top 20 |
| postgresql rls testing | outside returned top 20 |
| multi-tenant authorization testing | outside returned top 20 |
| contract-based authorization testing | outside returned top 20 |

GitHub API baseline: 0 stars, 0 forks. Owner-supplied preliminary AI discovery response: no mention; uncontrolled observation, not a completed independent trial. Google indexing and live site metrics unavailable. Source metadata has been improved but the published alpha.2 metadata is unchanged.

## Collection

Run `python3 scripts/collect-adoption.py` from a reviewed checkout. The collector uses only fixed public HTTPS npm and GitHub endpoints, no login or tokens, fixed queries, one request per endpoint, bounded response and timeout, no package installation or download generation. It emits aggregate JSON with per-endpoint errors distinguished from zero or absence. Offline tests run in the existing CI Verify job; the network collector is not automatically executed in CI.

Collect weekly from a reachable client and after an approved release. Record the actual timestamp, registry tags, download window, query results and GitHub stars/forks. Keep version changes separate from metric changes. Add verified Search Console metrics only after the site is published and ownership is verified. Record AI discovery, named usage and skill loading as separate measures using the [protocol](m5-agent-discovery-evaluation.md). Do not infer causality from small, uncontrolled samples.

No automatic scheduling, analytics integration, fake downloads, outreach or publication is authorized. A failed endpoint means unavailable; do not substitute a zero. The baseline plus repeatable procedure is prepared; repeated actual measurements are required for sustained adoption evidence.
