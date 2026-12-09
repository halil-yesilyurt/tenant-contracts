# Alpha.3 publication evidence

Date: 2026-12-10, Istanbul time. Experimental preview only.

Published source: `14fa0335da1a58657cc96fe2e65e2cc8d85ddc05`. [Final main CI](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48383355653) and [CodeQL](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48383360891) passed. Owner-provided WSL terminal evidence establishes that the local build, staged download and public registry pack matched the final CI package SHA-256:

```text
18ca354944a833651d3ba89d23d9b172b6736ff4cbb376790a3bb40486414f02
```

SHA-1: `a884847bd32a817b20794c7988dc43e9daa33c7b`. 45 files, 44,392 packed bytes, 160,896 unpacked bytes, zero runtime dependencies. The owner installed the exact registry version in an empty temporary project with scripts disabled, verified CLI version and zero audit findings. The published example passed using its absolute file path: 1 test, 1 pass, 0 failures, 0 skipped, exit 0, test duration 3294.917694 ms. The relative Node test invocation initially failed to locate the installed file; the file existed and the absolute invocation succeeded. Owner direct registry dist-tags endpoint and npm prefer-online query both confirmed latest and next = 0.1.0-alpha.3.

This is maintainer acceptance, not independent developer feedback or security audit. Source documentation can be corrected after release; the existing tarball is immutable and contains pre-publication wording. Do not republish the same version. GitHub API subsequently verified [v0.1.0-alpha.3](https://github.com/halil-yesilyurt/tenant-contracts/releases/tag/v0.1.0-alpha.3): prerelease true, draft false, tag and target both match the published source above. Pages deployment for the initial noindex preview is verified by GitHub Actions run 48421359019; see [site acceptance](m5-static-site-plan.md). Independent pilot, AI evaluation, owner account confirmation, naming clearance, and stable-release gates remain open.
