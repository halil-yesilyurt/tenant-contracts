# M3 candidate benchmark and package evidence

Source: [CI #47918185944](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/47918185944), exact tested commit `e8383290bfca04ab7fa494f2df520a1c231257f6`, 2026-12-07. Both jobs succeeded. [Raw samples and package metadata](m3-2026-12-07.json) are extracted from the job log without modifying measurements. This is evidence for the source revision above, not a checksum of subsequent documentation revisions.

## Results

| Cases | Product live median (ms) | Shared baseline (ms) | Product minus baseline |
| --- | ---: | ---: | ---: |
| 4 | 441.625 | 413.557 | 6.79% |
| 16 | 1696.643 | 1714.453 | -1.04% |
| 64 | 6577.309 | 6564.374 | 0.20% |

| Cases | Product core median (ms) | Baseline core median (ms) |
| --- | ---: | ---: |
| 4 | 0.043119 | 0.014096 |
| 64 | 0.333560 | 0.089334 |
| 256 | 0.773280 | 0.226354 |

The baseline is faster in all measured core-only workloads. Real I/O medians are mixed and close; the four warm pairs at each size are not sufficient for a general superiority claim. Shared collectors mean transport overhead is intentionally held constant; evaluator validation and immutability are not identical work internally. All measured diagnostics matched; six injected fault comparisons per live size passed. Both methods have zero duplicated expectations. Serialized representation size is not developer time. Do not interpret P95 from four observations as a stable tail estimate. No independent human measurements or standalone competitor speed comparisons were performed. See [methodology](../benchmarks.md). Historical REVISE and 0/3 independent participants remain unchanged.

## Package

Private version 0.0.0; 42 allowed members, 34880 bytes packed, 127159 bytes unpacked, zero runtime dependencies. Offline consumer install, TypeScript compilation, runtime, installed CLI and eight real layer observations passed; teardown succeeded. SHA-256 and exact file inventory are in the raw evidence file. Full CI: 78 unit, 39 integration, 4 Vitest and 2 remaining producer tests, all passed; four JUnit/CLI checks; audits reported zero vulnerabilities.

## Remaining gates

Standalone competitor timings, authoring/mapping effort, independent pilot, owner WSL installation of the final candidate, broader platform scope, release identity/policy and history review remain unproven. Neither publication nor public visibility is authorized.
