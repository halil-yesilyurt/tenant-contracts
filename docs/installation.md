# Install and first run (experimental preview)

After confirming this version is available in the registry, install with `npm install tenant-contracts@0.1.0-alpha.4 --ignore-scripts`. The `next` tag also selects the experimental preview. No stable version has been released. The source-based offline instructions below remain available.

Prerequisites: authorized source checkout, Node 24 (see .nvmrc), npm, Linux x64 with a trusted local Docker daemon at /var/run/docker.sock for live fixtures. No npm account, token or remote database is necessary.

From the checkout:

```sh
npm ci --ignore-scripts
npm run build
npm pack --ignore-scripts
```

This creates a versioned tarball locally (the source version is 0.1.0-alpha.4). In a new empty directory (replace the path to the local tarball):

```sh
npm init -y
npm install --offline --ignore-scripts --no-audit --no-fund /absolute/path/tenant-contracts-0.1.0-alpha.4.tgz
./node_modules/.bin/tenant-contracts --help
./node_modules/.bin/tenant-contracts init > contract.json
./node_modules/.bin/tenant-contracts validate contract.json
./node_modules/.bin/tenant-contracts run contract.json --trusted-fixture node_modules/tenant-contracts/examples/local-fixture.mjs --json
```

Expect four declared pairs, eight layer observations, PASS and cleanup succeeded. The first live run may pull the pinned PostgreSQL image; the local tarball installation itself is offline. This synthetic example has two independent authorization boundaries and independent fixture inventory; it is not a production application. It creates/removes only its own labeled disposable container and closes its own HTTP listener. No prune.

## CLI reference

init prints a declaration; validate prints coverage; run requires an explicit trusted fixture module; evaluate takes contract.json and a raw evidence bundle with observations and cleanup. --help and --version; run accepts --jobs 1–8; run/evaluate accept --json or --junit. Exit 0 pass/valid, 1 fail, 2 inconclusive, 3 error, 4 invalid input. Use the exit status in CI; do not bypass it. See [reporting](reporting.md) and [CI integration](ecosystem.md).

## Supported scope

| Environment | Candidate status |
| --- | --- |
| Linux x64 / Node 24 / local Docker | automated CI target, PostgreSQL 18 pinned image |
| WSL2 Ubuntu / Node 24 | automated owner WSL2 baseline passed (Node 24.23.0, Docker 29.9.3); optimized private baseline accepted; published preview hash and clean registry installation verified |
| Native Windows, macOS, ARM64, other Node versions | not validated for live candidate |
| Pure ESM API / Node 24 | clean consumer TypeScript and JS smoke in CI on Linux |
| PostgreSQL 18 | fixed synthetic schema, local isolated container |
| HTTP | literal 127.0.0.1 and explicit safe paths, fixed identity/body protocol |
| Supabase Auth/PostgREST/hosted projects | not verified or authorized |

## Troubleshooting

- Invalid declaration/matrix: validate IDs, explicit expectations, positive controls and exactly one fact per case/layer.
- ERROR / identity-unverified: check ordinary effective/session role, RLS, target marker, and HTTP identity; never weaken the identity gate.
- INCONCLUSIVE: verify independent resource existence and own-tenant control; do not reinterpret 404 or a missing row as sufficient evidence.
- Docker error: ensure a local Docker daemon is reachable and pinned image can be pulled. Do not switch to a shared/remote daemon or prune unrelated containers.
- Cleanup failure: inspect only the owned synthetic run through trusted orchestration; do not accept a PASS or force-remove unrelated resources.
- Module resolution: use ESM, Node 24 and the root package export. Build before pack. Do not import unpublished private internals.
- Credentials: do not put secrets in IDs or output logs; never run untrusted fixture modules.

Run npm run pack:check in the source checkout to reproduce isolated installation, content allowlist, TypeScript compile, runtime and installed CLI checks. This verifies the checkout's artifact, not the immutable registry artifact. For exact published bytes and the installed Node example, see the [alpha.3 publication record](https://github.com/halil-yesilyurt/tenant-contracts/blob/main/docs/m5-alpha-3-publication.md).
