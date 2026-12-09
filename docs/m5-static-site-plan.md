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
