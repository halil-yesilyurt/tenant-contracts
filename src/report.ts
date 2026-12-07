import { reportSource } from "./declaration.js";
import type { DeclarationEvaluation, MatrixCoverage } from "./declaration.js";
import type { Access, CaseResult, Reason } from "./contract.js";
import type { RunSummary } from "./run-summary.js";

export interface ReportCase {
  readonly caseId: string;
  readonly actor: string;
  readonly actorTenant: string;
  readonly role: string;
  readonly resource: string;
  readonly resourceTenant: string;
  readonly expected: Access;
  readonly postgres: CaseResult;
  readonly http: CaseResult;
  readonly statusDisagreement: boolean;
  readonly accessDisagreement: boolean;
}

export interface ReportV1 {
  readonly schemaVersion: 1;
  readonly cases: readonly ReportCase[];
  readonly coverage: MatrixCoverage;
  readonly summary: RunSummary;
}

const guidance: Readonly<Record<Reason, string>> = Object.freeze({
  "expectation-matched": "Declared access expectation matched.",
  "expectation-violated": "Review the access policy and declared expectation.",
  "identity-unverified": "Verify effective actor and target identity.",
  "fixture-unverified": "Verify independent resource existence and ownership.",
  "positive-control-failed": "Restore verified own-tenant positive controls.",
  "adapter-error": "Inspect the trusted adapter locally; do not treat errors as denial.",
  "unsupported-observation": "Provide supported evidence for this case and layer.",
  "invalid-evidence": "Check the producer evidence shape and required facts.",
});

function layerResult(value: CaseResult): CaseResult {
  return Object.freeze({
    caseId: value.caseId,
    layer: value.layer,
    expected: value.expected,
    observed: value.observed,
    status: value.status,
    reason: value.reason,
  });
}

/** Report only an original immutable evaluation; arbitrary report JSON is not evidence. */
export function createReport(result: DeclarationEvaluation): ReportV1 {
  const source = reportSource(result);
  const actors = new Map(source.actors.map((item) => [item.id, item]));
  const cases = new Map(source.cases.map((item) => [item.id, item]));
  return Object.freeze({
    schemaVersion: 1,
    cases: Object.freeze(
      result.cases.map((row) => {
        const item = cases.get(row.caseId);
        const actor = item && actors.get(item.actor);
        if (!item || !actor) {
          throw new TypeError("Invalid report provenance.");
        }
        return Object.freeze({
          caseId: item.id,
          actor: item.actor,
          actorTenant: item.actorTenant,
          role: actor.role,
          resource: item.resource,
          resourceTenant: item.resourceTenant,
          expected: item.expected,
          postgres: layerResult(row.postgres),
          http: layerResult(row.http),
          statusDisagreement: row.statusDisagreement,
          accessDisagreement: row.accessDisagreement,
        });
      }),
    ),
    coverage: source.coverage,
    summary: result.summary,
  });
}

export type ReportFormat = "terminal" | "json" | "junit";

function terminal(report: ReportV1): string {
  const { summary, coverage } = report;
  const lines = [
    summary.status +
      " | declared coverage " +
      coverage.declaredPairs +
      "/" +
      coverage.possiblePairs,
    "Cleanup: " + summary.cleanup,
    "PASS=" +
      summary.counts.PASS +
      " FAIL=" +
      summary.counts.FAIL +
      " INCONCLUSIVE=" +
      summary.counts.INCONCLUSIVE +
      " ERROR=" +
      summary.counts.ERROR,
  ];
  if (!coverage.complete) {
    lines.push("Coverage gaps: " + coverage.gaps.length + " (not tested; no access claim).");
    for (const gap of coverage.gaps) {
      lines.push("  untested actor=" + gap.actor + " resource=" + gap.resource);
    }
  }
  if (summary.cleanup !== "succeeded") {
    lines.push("Verify fixture teardown before accepting any result.");
  }
  for (const row of report.cases) {
    lines.push(
      row.caseId +
        " actor=" +
        row.actor +
        " tenant=" +
        row.actorTenant +
        " role=" +
        row.role +
        " resource=" +
        row.resource +
        " tenant=" +
        row.resourceTenant +
        " expected=" +
        row.expected,
    );
    for (const result of [row.postgres, row.http]) {
      lines.push(
        "  " +
          result.layer +
          " " +
          result.status +
          " observed=" +
          (result.observed ?? "unknown") +
          " reason=" +
          result.reason,
      );
      if (result.status !== "PASS") {
        lines.push("    " + guidance[result.reason]);
      }
    }
    if (row.statusDisagreement || row.accessDisagreement) {
      lines.push(
        "  disagreement: status=" + row.statusDisagreement + " access=" + row.accessDisagreement,
      );
    }
  }
  return lines.join("\n") + "\n";
}

function xml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

// Inconclusive is an error, not a skip: CI must not interpret missing facts as green.
function junit(report: ReportV1): string {
  const { counts, cleanup } = report.summary;
  const errors = counts.ERROR + counts.INCONCLUSIVE + (cleanup === "succeeded" ? 0 : 1);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<testsuite name="tenant-contracts" tests="' +
      (report.cases.length * 2 + 1) +
      '" failures="' +
      counts.FAIL +
      '" errors="' +
      errors +
      '" skipped="0">',
    "  <properties>",
    '    <property name="schemaVersion" value="1"/>',
    '    <property name="coverageComplete" value="' + report.coverage.complete + '"/>',
    '    <property name="declaredPairs" value="' + report.coverage.declaredPairs + '"/>',
    '    <property name="possiblePairs" value="' + report.coverage.possiblePairs + '"/>',
    "  </properties>",
  ];
  for (const row of report.cases) {
    for (const result of [row.postgres, row.http]) {
      lines.push(
        '  <testcase classname="' +
          xml("tenant-contracts." + result.layer) +
          '" name="' +
          xml(row.caseId) +
          '">',
      );
      if (result.status !== "PASS") {
        const tag = result.status === "FAIL" ? "failure" : "error";
        lines.push(
          "    <" +
            tag +
            ' type="' +
            xml(result.status) +
            '" message="' +
            xml(result.reason) +
            '">' +
            xml(guidance[result.reason]) +
            "</" +
            tag +
            ">",
        );
      }
      lines.push("  </testcase>");
    }
  }
  lines.push('  <testcase classname="tenant-contracts.lifecycle" name="cleanup">');
  if (cleanup !== "succeeded") {
    lines.push('    <error type="ERROR" message="cleanup-' + xml(cleanup) + '"/>');
  }
  lines.push("  </testcase>", "</testsuite>");
  return lines.join("\n") + "\n";
}

export function formatReport(result: DeclarationEvaluation, format: ReportFormat): string {
  const report = createReport(result);
  switch (format) {
    case "json":
      return JSON.stringify(report, null, 2) + "\n";
    case "terminal":
      return terminal(report);
    case "junit":
      return junit(report);
    default:
      throw new TypeError("Unsupported report format.");
  }
}

export function exitCode(result: DeclarationEvaluation): 0 | 1 | 2 | 3 {
  reportSource(result);
  const codes = { PASS: 0, FAIL: 1, INCONCLUSIVE: 2, ERROR: 3 } as const;
  return codes[result.summary.status];
}
