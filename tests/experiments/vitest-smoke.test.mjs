import { describe, expect, it } from "vitest";
import { validateContract } from "../../dist/contract.js";
import { reportEvidence } from "../../dist/evidence-report.js";
import { summarizeRun } from "../../dist/run-summary.js";
import { withFixture } from "../integration/fixture.mjs";
import { comparePair } from "../integration/comparison.mjs";

const contract = validateContract(
  [
    ["own-a", "actor-a", "a", "resource-a", "a", "allow"],
    ["own-b", "actor-b", "b", "resource-b", "b", "allow"],
    ["cross-a-b", "actor-a", "a", "resource-b", "b", "deny"],
    ["cross-b-a", "actor-b", "b", "resource-a", "a", "deny"],
  ].map(([id, actor, actorTenant, resource, resourceTenant, expected]) => ({
    id,
    actor,
    actorTenant,
    resource,
    resourceTenant,
    action: "read",
    expected,
  })),
);

describe("isolated Vitest consumer experiment", () => {
  it("verifies both layers and equivalent ordinary diagnostics", async () => {
    const pair = await withFixture("secure", (fixture) =>
      comparePair(fixture, contract, "contract"),
    );
    expect(pair.diagnosticsMatch).toBe(true);
    expect(pair.results).toHaveLength(8);
    expect(
      summarizeRun(
        pair.results.map((item) => item.status),
        "succeeded",
      ).status,
    ).toBe("PASS");
  }, 150000);

  it("retains database-only regression evidence", async () => {
    const pair = await withFixture("database-regression", (fixture) => {
      return comparePair(fixture, contract, "baseline");
    });
    expect(pair.diagnosticsMatch).toBe(true);
    expect(
      summarizeRun(
        pair.results.map((item) => item.status),
        "succeeded",
      ).status,
    ).toBe("FAIL");
    expect(
      reportEvidence(contract, pair.results).filter((item) => item.accessDisagreement),
    ).toHaveLength(2);
  }, 150000);
});
