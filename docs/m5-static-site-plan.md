# M5-05 static documentation site

Decision: prepare a deliberately small static documentation preview under `site/`. Prefer GitHub Pages after owner approval: no hosted application runtime, analytics, database, new account or personal access token. GitHub Pages supports a dedicated publishing branch or Actions deployment; the [official publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) explains the settings. Prefer a dedicated reviewed publishing branch containing only the validated site output (including .nojekyll), rather than publishing all engineering records in docs/. Do not enable Pages or grant deployment permissions as part of this PR.

The preview is four static HTML pages with a shared responsive CSS file, local navigation, unique titles/descriptions, semantic headings and explicit release links. No JS, external fonts, tracking, remote assets or credentials. The pages intentionally have noindex/nofollow until promotion is approved. No canonical or sitemap URL is invented before deployment configuration is verified. These four pages summarize the scope and link the release/source reference rather than creating a second full API reference.

## Validate

Run `python3 scripts/check-docs-site.py` from the checkout; the same offline check is included in the existing read-only Verify job. Preview locally with `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`. No build dependency or npm publication. Static checks validate file allowlist, local navigation, metadata and absence of executable/remote assets. They do not replace browser viewport, keyboard, screen-reader, contrast or external link review.

## Publication gate (not authorized here)

- Resolve owner security and promotion gate; review exact preview files and verify desktop/mobile and keyboard accessibility in a real browser.
- Owner selects Pages publishing source; verify actual deployed URL and HTTPS. A default GitHub Pages project URL is a possibility, not a verified live URL.
- Before public indexing, separately approve removing preview-only labels and noindex/nofollow, add verified canonical URLs and sitemap, ensure crawl access, check all links and update repository homepage only after verifying the live site. Search indexing and ranking are not guaranteed.
- Preserve the release/source distinction and scope limitations; no automatic package publish. No new write-scoped workflow or broad integration permission.

## Owner browser inspection — publication preparation

Owner-supplied browser report confirms Pages disabled, Deploy from a branch available, root or /docs supported, no gh-pages branch at inspection, no existing deployment shown. The proposed branch/root architecture is supported. Alpha.3 preview source is updated to the verified release, with the absolute installed Node example path. Keep noindex/nofollow for the initial deployed preview. Only after exact-head and merged validation, create a dedicated branch whose root tree contains exactly the six reviewed site files (including .nojekyll), with no application code, workflows or credentials. Do not enable Pages before that check. The Pages URL and HTTPS setting remain unverified; deployment and indexing remain separate owner decisions.

## Live preview acceptance — 2026-12-10

[Pages deployment 48421359019](https://github.com/halil-yesilyurt/tenant-contracts/actions/runs/48421359019) independently verified successful for `2502f27eb4571ca68bd60c7af9b9f9d272530bcb`. Owner browser report confirms branch/root configuration, HTTPS required, no custom domain, [live URL](https://halil-yesilyurt.github.io/tenant-contracts/), four pages and navigation, 390 × 844 layout without horizontal overflow, visible keyboard focus, skip-link fragment, noindex/nofollow and tested external links. Screen-reader and full accessibility audit are not claimed. Tagged API documentation contains historical pre-publication version wording; use the pinned corrected alpha.3 reference from #82 without rewriting tags or registry artifacts. The link correction requires reviewed deployment verification. Initial site acceptance passed except the reported version-label mismatch. Public indexing remains separately authorized; do not claim indexed or ranked.

## Indexing promotion — owner approved 2026-12-10

Corrected preview deployment 48523693851 succeeded. Owner authorized public indexing. Four pages now declare index/follow and exact HTTPS canonical URLs; the overview canonical is the directory URL and internal overview links use ./ to avoid duplicate index.html links. The sitemap lists exactly those four canonical URLs. The static validator checks canonical and sitemap parity, navigation and existing security constraints. A project-path robots.txt would not control the host root, so none is added; verify host-root robots.txt and live response headers after deployment. Search Console ownership, submission and actual indexing require separate live verification. No package, tag, workflow permission or account change.
