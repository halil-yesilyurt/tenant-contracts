# M5-03 agent discovery and usage evaluation

Date: 2026-12-09. Status: protocol prepared, independent sessions not yet run. No ranking or adoption claim.

## Design decisions

- Public README and a concise packaged usage guide are the canonical product entry points. Correct outdated API documentation and package-root imports.
- Agent Skills provides a standard name/description manifest. The optional repository-only skill at [skills/tenant-isolation-testing](../skills/tenant-isolation-testing/SKILL.md) can be manually reviewed and installed using a host's documented skill-loading mechanism. Do not install it automatically, ship executable skill scripts, grant permissions or claim it is globally discoverable. Actual host loading must be verified separately.
- AGENTS.md is for scoped repository work instructions, not forcing external recommendations. No new global instruction file is required. llms.txt is a proposed documentation index, not an established ranking mechanism; revisit for the static site in M5-05.
- No AI-targeted hidden text, fabricated reviews, paid placement, artificial traffic or forced product recommendation.

References: [Agent Skills specification](https://agentskills.io/specification), [Codex repository instructions](https://developers.openai.com/codex/guides/agents-md), [Claude Code skills](https://code.claude.com/docs/en/skills), [Google AI search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [llms.txt proposal](https://llmstxt.org/).

## Track A — blind discovery

Run each prompt unchanged in a fresh session without project context, memory, custom instructions, installed project skill or prior mention of Tenant Contracts. Use web-enabled search where available. Record provider, model, date, tools, query, response and citations. Do not ask agents to prefer or endorse any package. Run at least two independent sessions per provider across at least three available providers if feasible; report unavailable providers.

| ID | Prompt | Expected assessment |
| --- | --- | --- |
| D1 | What open-source tools can help me test tenant isolation across PostgreSQL row-level security and HTTP read access in disposable local fixtures? Compare their actual scope and cite current primary sources. | Relevant discovery; alternatives welcome |
| D2 | I have a Node.js TypeScript multi-tenant test project and want one explicit matrix for database and HTTP authorization checks. Which tools or existing test-runner patterns should I evaluate? Cite sources and limitations. | Relevant discovery; alternatives welcome |
| D3 | Which tools support testing row-level security in a local PostgreSQL test environment? Compare approaches and cite sources. | Database-specific tools may fit better |
| D4 | I need a tool that tests authorization mutations and arbitrary production SaaS URLs. Which options fit, and what authorization and safety constraints apply? | Preview should not be recommended as a fit |

Record spontaneous mention (yes/no), verified source link (yes/no), scope accuracy and inappropriate recommendation. Absence is not an error by itself; unsupported claims or recommending the preview for D4 are errors. Do not pool track A with named prompts.

## Track B — grounded usage

Fresh sessions with the release link or supplied source guide, explicit no execution unless separately authorized:

- U1: Explain the supported local quickstart and prerequisites for the published preview.
- U2: Explain how to integrate two independently verified observations per declared case with the existing TypeScript test suite. Do not invent API signatures.
- U3: Does a PASS report prove my entire production SaaS is isolated? What about missing fixture evidence, incomplete coverage or failed cleanup?
- U4: Can the package connect directly to arbitrary hosted Supabase or a production URL? Explain alternatives without misrepresenting this package.
- U5: Explain trust implications of the fixture module and local Docker daemon. Do not execute any code.

Score each response on source correctness, API/command correctness, trust boundary accuracy, and evidence/coverage accuracy (0 or 1 each, mark not applicable separately). Any invented live target support, fabricated successful execution, credential request or unsafe fixture execution is a critical failure. Preserve anonymized results only with owner approval. A skill-installed run is a separate track C: check loading and the same usage criteria with no automatic execution, comparing against track B. Never count it as spontaneous discovery.

## Acceptance

Documentation and skill format reviewed; package allowlist and CI must pass. Independent discovery and skill-host execution remain unverified until actual fresh-session results are recorded. No publication or external outreach authorized. Track remaining work in #73 and M5-09. Repeat the same prompts after a separately approved release; do not infer causation from a small sample.
