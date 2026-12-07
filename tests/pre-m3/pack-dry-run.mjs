import { packs as ordinary } from "./packs/ordinary.mjs";
import { packs as evidence } from "./packs/evidence.mjs";

// Maintainer-only dry-run edits; never distribute with starter packs.
export function editedPack(form, stage, workflow) {
  const pack = globalThis.structuredClone((workflow === "O" ? ordinary : evidence)[form]);
  if (stage === 0) return pack;
  const [a, b, route] = form === "A" ? ["a", "b", "attachments"] : ["x", "y", "exports"];
  const added = a + "1-added";
  pack.resources.push([added, a, a + "1", "study_added_items", "row_4", "/" + route + "/" + added]);
  for (const [actor, expected] of [
    [a + "1", "allow"],
    [a + "2", "allow"],
    [b + "1", "deny"],
  ]) {
    const id = actor + "--" + added;
    if (workflow === "O") {
      pack.cases.push([id, actor, actor[0], added, a, expected]);
    } else {
      pack.cases.push({
        id,
        actor,
        actorTenant: actor[0],
        resource: added,
        resourceTenant: a,
        action: "read",
        expected,
      });
    }
  }
  if (stage === 2) {
    const id = a + "2--" + a + "1-item";
    if (workflow === "O") {
      pack.cases.find((row) => row[0] === id)[5] = "deny";
    } else {
      pack.cases.find((row) => row.id === id).expected = "deny";
    }
  }
  return pack;
}
