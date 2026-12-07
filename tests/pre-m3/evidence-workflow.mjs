import { classifyEvidence, validateContract } from "../../dist/contract.js";
import { reportEvidence } from "../../dist/evidence-report.js";
import { summarizeRun } from "../../dist/run-summary.js";
import { layers, observations, controlPassed, verifyInput } from "./study-common.mjs";

export function executeEvidence(fixture, input) {
  verifyInput(fixture, input);
  const cases = validateContract(input);
  const results = layers.flatMap((layer) => {
    const observed = observations(fixture, cases, layer);
    return cases.map((item) =>
      classifyEvidence(item, layer, {
        ...observed.get(item.id),
        positiveControlPassed: controlPassed(cases, observed, item),
      }),
    );
  });
  return {
    report: reportEvidence(cases, results),
    overall: summarizeRun(
      results.map((item) => item.status),
      fixture.cleanup,
    ).status,
  };
}
