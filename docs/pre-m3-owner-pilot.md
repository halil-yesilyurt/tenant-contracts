# Owner pilot and handoff (P3-04)

This is the **unscored local usability pilot**, not an independent participant session, not permission to distribute files and not a release. The owner is familiar with the project and cannot count toward the three independent participants. Automated correctness and external producer experiments are already verified; do not repeat the entire CI suite for the pilot.

## 1. Prepare on Linux

Use Linux x86-64 with Node.js 24 and local Docker at the Unix socket. On Windows, a WSL2 Linux distribution with Docker Desktop Linux-container integration may work if the socket and all fixture checks pass; WSL is not an independently verified supported platform. Do not relax fixture checks or point to a remote Docker daemon.

From the existing repository clone in the Linux shell:

```bash
git status --short
git fetch origin main
git switch main
git pull --ff-only origin main
git rev-parse HEAD
node --version
docker --host unix:///var/run/docker.sock version
```

Stop if the working tree is not clean, the fast-forward fails, Node is not v24, or Docker is unavailable. Do not reset or discard existing work. Record the revision. Build and pull the existing pinned fixture image:

```bash
npm ci --ignore-scripts
npm run build
docker --host unix:///var/run/docker.sock pull postgres:18.7-trixie@sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328
```

Keep the checkout path in `ROOT` and create two private exports. These commands must be run in the same Bash session from the repository root; stop on any command failure.

```bash
ROOT="$PWD"
O=$(node --input-type=module -e 'import {exportPack} from "./tests/pre-m3/export-pack.mjs"; console.log(await exportPack("A","O"))')
E=$(node --input-type=module -e 'import {exportPack} from "./tests/pre-m3/export-pack.mjs"; console.log(await exportPack("B","E"))')
printf 'Ordinary: %s\nEvidence: %s\n' "$O" "$E"
```

Review the actual exported file lists with `find "$O" "$E" -type f | sort`. Both packs contain only synthetic materials. Do not upload or send them; the owner still needs to authorize synthetic-only distribution separately. Run preparation of diagnostic reports before timing, as these maintainer-only commands can pull the pinned image:

```bash
cd "$ROOT"
node --input-type=module -e 'import {diagnosticExercise} from "./tests/pre-m3/diagnostic-grader.mjs"; console.log(JSON.stringify(await diagnosticExercise("A","O","postgres"),null,2))' > "$O/diagnostic.json"
node --input-type=module -e 'import {diagnosticExercise} from "./tests/pre-m3/diagnostic-grader.mjs"; console.log(JSON.stringify(await diagnosticExercise("B","E","http"),null,2))' > "$E/diagnostic.json"
```

This generates two sanitized reports in each pack for the owner pilot only. Their contents are not part of the original export allowlist. A facilitator must separately review actual participant exports and diagnostic files before distribution.

## 2. Run the same tasks in both workflows

Start with the ordinary pack (`cd "$O"`), then repeat with the evidence pack (`cd "$E"`). Read its README and edit only its own submission.json. Do not use the repository's maintainer answer keys or automated dry-run edits.

| Stage | Command | Expected secure outcome |
| --- | --- | --- |
| Initial | `node run.mjs 0` | 9 cases, 18 observations, PASS |
| Add protected resource | `node run.mjs 1` | 12 cases, 24 observations, PASS |
| Change owner-only permission | `node run.mjs 2` | 12 cases, 24 observations, PASS |

Keep a snapshot after each completed edit: `cp submission.json stage1.json` and `cp submission.json stage2.json` after the corresponding stage. Use the README instructions, not the other pack's data. For diagnosis, read diagnostic.json: identify the unexpected allow in the primary report and a missing-fixture case in the secondary report (A: a1--b1-item, HTTP; B: x1--y1-item, HTTP). Record case ID, layer, expected and observed access, status/reason and next inspection step. Unknown access is not a denial.

Record whether the instructions are understandable, setup problems, active time (optional for this unscored pilot), test wait, edit friction, diagnosis clarity and any misleading output. Do not change the frozen thresholds or claim that a favorable owner pilot proves demand. If a run fails, retain the error and stop; do not bypass safety guards.

## 3. Check local outcomes and report

Return to the repository, validate both edited snapshots against the existing independent reference (without another Docker run), and inspect remaining fixture containers:

```bash
cd "$ROOT"
node --input-type=module -e 'import {readFile} from "node:fs/promises"; import {validateSubmission} from "./tests/pre-m3/pack-grader.mjs"; for(const [form,workflow,dir] of [["A","O",process.argv[1]],["B","E",process.argv[2]]]) for(const stage of [1,2]) {const input=JSON.parse(await readFile(dir+"/stage"+stage+".json","utf8")); console.log(form,workflow,stage,validateSubmission(form,stage,workflow,input).length)}' "$O" "$E"
docker --host unix:///var/run/docker.sock ps -a --filter label=tenant-contracts.fixture
```

Expected grader lines: A O 1 12, A O 2 12, B E 1 12, B E 2 12. No leftover containers from this pilot; if others exist, identify their ownership rather than deleting them indiscriminately. This check validates expected mappings/cases, not the human diagnostic answers. Retain exports locally until feedback is captured.

Return the following non-sensitive result (do not send credentials, host paths, environment dumps or unrelated files):

- Revision and Linux/WSL environment; Node and Docker versions.
- O stages 0/1/2: pass/fail, case count; E stages 0/1/2: pass/fail, case count.
- Independent reference check: pass/fail; pilot leftover containers: yes/no.
- Diagnostic answers for both packs, setup or instruction problems, which workflow was easier and why.
- Separate owner authorization: may reviewed synthetic-only materials be shared with independent volunteers? yes/no. This does not authorize private repository access, npm publication or public visibility.

## 4. Remaining human gate

After the owner pilot, fix only demonstrated blockers, record deviations, review exact synthetic exports and freeze revision and grader before collecting measured data. Recruit at least three independent developers with the required SQL/RLS and HTTP testing experience, preferably four. Use the existing [session kit](pre-m3-participant-session.md) and [fixed thresholds](pre-m3-validation.md). The owner may recruit volunteers directly or explicitly authorize a defined outreach channel and materials; no invitations are sent by this change.

If independent sessions cannot be obtained, document that the positive product gate remains unproven. Do not fabricate participants or count the owner or automated runs. No further speculative engineering is necessary to prepare this gate. A positive decision still requires actual evidence and owner agreement. Keep #19 open until that decision; #5 is a separate release gate.
