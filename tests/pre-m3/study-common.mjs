const layers = ["postgres", "http"];
const forms = {
  A: { tenants: ["a", "b"], resourceType: "documents", addedType: "attachments" },
  B: { tenants: ["x", "y"], resourceType: "reports", addedType: "exports" },
};

export function studyModel(form, stage = 0) {
  const definition = forms[form];
  if (!definition || ![0, 1, 2].includes(stage)) {
    throw new TypeError("Unknown study form or stage.");
  }
  const [a, b] = definition.tenants;
  const actors = [a + "1", a + "2", b + "1"];
  const resources = actors.map((id) => id + "-item");
  if (stage > 0) resources.push(actors[0] + "-added");
  const actorTenant = new Map(actors.map((id) => [id, id[0]]));
  const resourceTenant = new Map(resources.map((id) => [id, id[0]]));
  const owner = new Map(resources.map((id) => [id, id.split("-")[0]]));
  const mappings = {
    postgresActors: new Map(actors.map((id) => [id, "role_" + id])),
    httpActors: new Map(actors.map((id) => [id, "identity_" + id])),
    postgresResources: new Map(resources.map((id, index) => [id, "row_" + (index + 1)])),
    httpResources: new Map(
      resources.map((id) => [
        id,
        "/" + (id.endsWith("-added") ? definition.addedType : definition.resourceType) + "/" + id,
      ]),
    ),
  };
  const target = actors[2] + "--" + resources[0];
  return { actors, resources, actorTenant, resourceTenant, owner, mappings, target };
}

function own(item) {
  return item.expected === "allow" && item.actorTenant === item.resourceTenant;
}

function read(fixture, layer, item) {
  try {
    return fixture.observe(layer, item.actor, item.resource);
  } catch {
    return { kind: "error" };
  }
}

// Shared fixture plumbing, not shared outcome classification.
function observations(fixture, cases, layer) {
  return new Map(cases.map((item) => [item.id, read(fixture, layer, item)]));
}

function controlPassed(cases, observed, item) {
  const valid = cases.filter((candidate) => {
    const value = observed.get(candidate.id);
    return (
      own(candidate) &&
      value.kind === "observed" &&
      value.identityVerified === true &&
      value.fixtureVerified === true &&
      value.access === "allow"
    );
  });
  return (
    valid.some((candidate) => candidate.actor === item.actor) &&
    valid.some((candidate) => candidate.resource === item.resource)
  );
}

// Study-specific preflight: require explicit, unique mappings and complete cases.
// Applied equally to both workflows; not part of the production API.
export function verifyInput(fixture, cases) {
  for (const [name, ids] of [
    ["postgresActors", fixture.actors],
    ["httpActors", fixture.actors],
    ["postgresResources", fixture.resources],
    ["httpResources", fixture.resources],
  ]) {
    const map = fixture.mappings[name];
    if (
      map.size !== ids.length ||
      ids.some((id) => !map.has(id) || typeof map.get(id) !== "string" || !map.get(id)) ||
      new Set(map.values()).size !== ids.length
    ) {
      throw new TypeError("Invalid study mapping.");
    }
  }
  const expectedIds = fixture.actors.flatMap((actor) =>
    fixture.resources.map((resource) => actor + "--" + resource),
  );
  if (
    cases.length !== expectedIds.length ||
    new Set(cases.map((item) => item.id)).size !== expectedIds.length ||
    cases.some(
      (item) =>
        !expectedIds.includes(item.id) ||
        item.id !== item.actor + "--" + item.resource ||
        fixture.actorTenant.get(item.actor) !== item.actorTenant ||
        fixture.resourceTenant.get(item.resource) !== item.resourceTenant ||
        item.action !== "read" ||
        !["allow", "deny"].includes(item.expected),
    )
  ) {
    throw new TypeError("Invalid study case matrix.");
  }
  for (const [resource, actor] of fixture.owner) {
    if (!cases.some((item) => item.actor === actor && item.resource === resource && own(item))) {
      throw new TypeError("Missing own-item study control.");
    }
  }
}

export { layers, own, observations, controlPassed };
