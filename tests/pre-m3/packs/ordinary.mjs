// Private editable starting data. No answer key, generated expectations, or live credentials.
// Actor mapping: logical ID, tenant, PostgreSQL role, HTTP identity.
// Resource mapping: logical ID, tenant, owner, SQL table, row ID, HTTP route.
// Case tuple: ID, actor, actor tenant, resource, resource tenant, expected access.
export const packs = {
  A: {
    actors: [
      ["a1", "a", "role_a1", "identity_a1"],
      ["a2", "a", "role_a2", "identity_a2"],
      ["b1", "b", "role_b1", "identity_b1"],
    ],
    resources: [
      ["a1-item", "a", "a1", "study_base_items", "row_1", "/documents/a1-item"],
      ["a2-item", "a", "a2", "study_base_items", "row_2", "/documents/a2-item"],
      ["b1-item", "b", "b1", "study_base_items", "row_3", "/documents/b1-item"],
    ],
    cases: [
      ["a1--a1-item", "a1", "a", "a1-item", "a", "allow"],
      ["a1--a2-item", "a1", "a", "a2-item", "a", "allow"],
      ["a1--b1-item", "a1", "a", "b1-item", "b", "deny"],
      ["a2--a1-item", "a2", "a", "a1-item", "a", "allow"],
      ["a2--a2-item", "a2", "a", "a2-item", "a", "allow"],
      ["a2--b1-item", "a2", "a", "b1-item", "b", "deny"],
      ["b1--a1-item", "b1", "b", "a1-item", "a", "deny"],
      ["b1--a2-item", "b1", "b", "a2-item", "a", "deny"],
      ["b1--b1-item", "b1", "b", "b1-item", "b", "allow"],
    ],
  },
  B: {
    actors: [
      ["x1", "x", "role_x1", "identity_x1"],
      ["x2", "x", "role_x2", "identity_x2"],
      ["y1", "y", "role_y1", "identity_y1"],
    ],
    resources: [
      ["x1-item", "x", "x1", "study_base_items", "row_1", "/reports/x1-item"],
      ["x2-item", "x", "x2", "study_base_items", "row_2", "/reports/x2-item"],
      ["y1-item", "y", "y1", "study_base_items", "row_3", "/reports/y1-item"],
    ],
    cases: [
      ["x1--x1-item", "x1", "x", "x1-item", "x", "allow"],
      ["x1--x2-item", "x1", "x", "x2-item", "x", "allow"],
      ["x1--y1-item", "x1", "x", "y1-item", "y", "deny"],
      ["x2--x1-item", "x2", "x", "x1-item", "x", "allow"],
      ["x2--x2-item", "x2", "x", "x2-item", "x", "allow"],
      ["x2--y1-item", "x2", "x", "y1-item", "y", "deny"],
      ["y1--x1-item", "y1", "y", "x1-item", "x", "deny"],
      ["y1--x2-item", "y1", "y", "x2-item", "x", "deny"],
      ["y1--y1-item", "y1", "y", "y1-item", "y", "allow"],
    ],
  },
};
