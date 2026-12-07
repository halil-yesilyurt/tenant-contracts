import { studyModel, layers } from "./study-common.mjs";
import { executeOrdinary } from "./ordinary-workflow.mjs";
import { executeEvidence } from "./evidence-workflow.mjs";

export { verifyInput } from "./study-common.mjs";

// Deterministic observation simulator, not a database or HTTP server.
export function scenario(form, stage = 0, fault = "none") {
  if (
    ![
      "none",
      "postgres",
      "http",
      "missing",
      "identity",
      "transport",
      "control",
      "cleanup",
    ].includes(fault)
  ) {
    throw new TypeError("Unknown synthetic fault.");
  }
  const model = studyModel(form, stage);
  const { actors, resources, actorTenant, resourceTenant, owner, mappings, target } = model;
  let reads = 0;
  return {
    actors,
    resources,
    actorTenant,
    resourceTenant,
    owner,
    mappings,
    target,
    cleanup: fault === "cleanup" ? "not-verified" : "succeeded",
    readCount: () => reads,
    observe(layer, actor, resource) {
      reads += 1;
      if (!layers.includes(layer) || !actorTenant.has(actor) || !resourceTenant.has(resource)) {
        throw new Error("Unknown synthetic observation.");
      }
      if (fault === "missing" && resource === resources[2]) {
        return { kind: "missing-fixture" };
      }
      if (fault === "transport" && layer === "http") {
        return { kind: "error" };
      }
      let allow = actorTenant.get(actor) === resourceTenant.get(resource);
      if (stage === 2 && resource === resources[0]) allow = actor === owner.get(resource);
      if (fault === layer && actor + "--" + resource === target) allow = true;
      if (fault === "control" && actor === actors[2] && resource === resources[2]) allow = false;
      return {
        kind: "observed",
        access: allow ? "allow" : "deny",
        identityVerified: !(fault === "identity" && actor === actors[2]),
        fixtureVerified: true,
        raw: "synthetic-private-marker",
      };
    },
  };
}

// Explicit reference expectation table; not derived from fixture policy.
export function expectations(fixture, stage) {
  const rows = [
    ["allow", "allow", "deny", "allow"],
    [stage === 2 ? "deny" : "allow", "allow", "deny", "allow"],
    ["deny", "deny", "allow", "deny"],
  ];
  return fixture.actors.flatMap((actor, i) =>
    fixture.resources.map((resource, j) => ({
      id: actor + "--" + resource,
      actor,
      actorTenant: fixture.actorTenant.get(actor),
      resource,
      resourceTenant: fixture.resourceTenant.get(resource),
      action: "read",
      expected: rows[i][j],
    })),
  );
}

export function executeStudy(fixture, input, workflow) {
  if (workflow === "O") return executeOrdinary(fixture, input);
  if (workflow === "E") return executeEvidence(fixture, input);
  throw new TypeError("Unknown study workflow.");
}
