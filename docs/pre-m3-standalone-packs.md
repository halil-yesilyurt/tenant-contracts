# Private standalone study packs (P3-02C)

Related to [Issue #19](https://github.com/halil-yesilyurt/tenant-contracts/issues/19) and [study protocol](pre-m3-validation.md). Not a production package, release, or authorization to distribute materials.

## Facilitator preparation

Build with the existing locked development setup: `npm ci --ignore-scripts && npm run build`. Run `npm run check` and `npm run test:integration` on the supported Linux/Docker environment.

The internal `exportPack(form, workflow)` function in `tests/pre-m3/export-pack.mjs` creates a fresh private temporary directory. It copies only a fixed file allowlist, one selected workflow, the selected form's initial submission, instructions and license. Ordinary packs do not contain candidate modules; candidate packs use three compiled prototype modules. Neither includes grader, dry-run solutions, Git history, npm lock/dependencies, credentials or repository URLs. No network distribution or upload occurs. The fixture source remains inspectable; participants must follow the timed-task rules and not consult implementation details as answers. Manually review the exact synthetic export before approving any sharing.

Example facilitator command, from repository root after build:

```sh
node --input-type=module -e 'import {exportPack} from "./tests/pre-m3/export-pack.mjs"; console.log(await exportPack("A", "O"));'
```

Use the assigned form/workflow only. The generated folder has no npm installation step; use Node.js 24 and local Docker. Run `node run.mjs 0` before editing. The pack README gives the resource addition and permission change tasks and stage commands. Keep setup time, active time and wait time separate. The facilitator retains the independent scoring reference; local passing output alone is not a grade.

## Diagnostic task

The maintainer-only diagnostic module generates two reports from actual disposable targets: a verified single-layer authorization regression and a missing fixture. It asserts expected results against a separate reference and returns only classified results. The facilitator assigns the regression layer according to the counterbalanced protocol and withholds the selection and reference. Supply the two reports without the fault labels; ask for the six rubric fields for the affected regression case and the nominated missing case, including unknown access where appropriate. The rubric checks the case, layer, expected access, observed access, status/reason and inspection step. A false PASS or fabricated known access for missing evidence is a critical failure. Free-text explanations still require human review. This diagnostic exercise uses sanitized output from real execution, not a participant independently starting a hidden faulty target.

## Validation and remaining boundaries

Automated checks inspect exact export file sets, absence of private repository URLs, initial data, both scoring paths, real clean-directory runs for A/O and B/E across all three maintenance stages, and actual diagnostic observations. The other form/workflow combinations are covered by existing private dry-run and export manifest tests. CI evidence must be checked at the exact head before asserting success.

The fixture and mapping preflight remain shared, mappings are constrained to the known synthetic model, and the study tasks change data definitions rather than arbitrary test implementation. The experiment cannot establish real-world maintenance savings without participant data. The external-tool producer experiments are complete in their defined scope (see [P3-03 evidence](pre-m3-interop.md)). No independent participant feedback, human timing, or owner agreement to distribute or start M3 has occurred. Before participant sessions, review the exported contents, run a human pilot, freeze the assignment and scoring reference, and obtain owner authorization for external distribution. The positive product gate and release gate remain open.

### Offline timed runs

The facilitator must pull the pinned image once before timing and account for setup separately. Exported runners use `--pull=never` and still verify the running image digest. A missing local image fails closed rather than contacting a registry. No fixture network isolation is weakened.
