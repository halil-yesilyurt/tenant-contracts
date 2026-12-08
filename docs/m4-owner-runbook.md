# Owner acceptance runbook

Refs #47, #49. Use this after selecting the exact candidate with successful CI. Record the commit and package SHA-256; any change to shipped content requires a new pack comparison. Existing WSL baseline evidence is not lost. Do not run against existing application databases, hosted services, or external endpoints. Keep Docker Desktop running and use Ubuntu WSL2 with Node 24 and the local daemon. Never prune or stop unrelated containers.

## A. Consolidated technical validation

Run in a temporary isolated source checkout of the exact revision (set REV to the approved 40-character commit and fetch its branch first). Keep the work directory for the pilot. Use a new npm cache for the install.

```bash
cd ~/projects/tenant-contracts
git fetch origin
# Set REV to the frozen candidate SHA before running the following.
WORK=$(mktemp -d)
git clone --no-hardlinks --no-checkout . "$WORK/source"
cd "$WORK/source"
git checkout --detach "$REV"
git rev-parse HEAD
node --version
docker --host unix:///var/run/docker.sock version --format '{{.Server.Version}}'
export npm_config_cache="$WORK/npm-cache"
npm ci --ignore-scripts
npm run check
npm audit --audit-level=high
npm run test:integration
npm run pack:check
node scripts/check-junit.mjs
npm pack --ignore-scripts --pack-destination "$WORK"
sha256sum "$WORK/tenant-contracts-0.0.0.tgz"
```

Stop on any failure; retain sanitized output. The live fixture uses only its own disposable resources. Record Node/Docker versions, exact revision, counts, package SHA, and output status. No credentials or full host metadata.

## B. First-use (P01)

Use only the candidate's [installation instructions](installation.md) in an empty consumer directory. Replace the tarball path with the actual local tarball created in A. Use a fresh consumer npm cache, then run help, init, validate and live run with the installed CLI. Record what was unclear, actual active seconds and machine wait seconds, commands and report summary. This is guided maintainer acceptance if assisted, never an independent or unassisted participant.

## C. Maintainer tasks

Retain the original contract; use separate copies. For the trusted fixture wrapper, use a new local .mjs file in the installed consumer:
```js
import { createFixture as owned } from "./node_modules/tenant-contracts/examples/local-fixture.mjs";
export const createFixture = () => owned("secure", 4);
```

P02: independently expand the contract to four tenants (a–d, actor-a through actor-d and resource-a through resource-d), and run with this wrapper. Consult the shipped API reference for the declaration format. P03: use the offline example in the shipped API reference, add an actor and role to the same tenant, and create matching synthetic evidence; distinguish offline declarations from live tests. P04: on a copy of the two-tenant declaration, change a cross-tenant expectation and run with the default secure fixture. Record the actual result and why.

P05–P08: use the same installed consumer, original two-tenant declaration, and only built-in owned fault modes (database-regression, http-regression, missing-resource, http-authentication). Create a local trusted wrapper that calls owned(mode) with the selected literal. Run the CLI with the wrapper and record the exit code, case, layer, reason, observed access and next diagnostic step before checking the worksheet rubric. For a nonzero exit, do not use a command chain that masks the status.

P09: run one secure and one intentional regression with --junit, redirect to separate XML files, inspect counts and shell exit codes. P10: use the documented offline producer example with explicit raw observations and independently known synthetic cleanup; consult the ecosystem guide. Actual pgTAP/pgrls-test/Playwright/Vitest compatibility is separately verified in CI. P11: compare the prior private baseline 5bc36cb and current packed candidate in separate consumers using the same documented API/CLI example; report whether changes were needed. P12: create a malformed declaration in a separate file, validate it, record exit code and diagnostic; do not attempt target execution with invalid input.

For each task use the [pilot worksheet](m4-maintainer-pilot-worksheet.md). Actual owner editing and diagnosis matter; copying precomputed answers is not human evidence. If a task is blocked by unsupported scope, record the block, do not weaken controls. Compare ordinary workflow maintenance using the earlier private export procedure where feasible; mark not run otherwise. No independent developer count changes.

## D. Owner-only release settings (not an instruction to publish)

Review repository Settings and Security for visibility (keep private), branch protection/rulesets availability, Actions permissions, Dependabot/secret scanning alerts, private vulnerability reporting, and any historical logs or artifacts not covered by the engineering review. Report enabled/disabled/unavailable and counts only; never reveal tokens, passwords, OTPs or recovery codes. Confirm npm account identity, scope control and 2FA status on npmjs.com without creating/publishing a package. Official trademark result lists and legal uncertainty remain separate. Any change to public visibility, name, classification, manifest, or publication needs explicit approval.
