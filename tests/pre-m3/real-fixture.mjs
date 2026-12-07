import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import process from "node:process";
import {
  docker,
  waitForDatabase,
  verifyContainer,
  image,
  label,
} from "../integration/docker-fixture.mjs";
import { studyModel, verifyInput } from "./study-common.mjs";

// All SQL identifiers and values are generated from a closed synthetic model.
// The helpers reject anything outside the model before invoking Docker.
function literal(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]+$/.test(value)) {
    throw new TypeError("Invalid synthetic SQL literal.");
  }
  return "'" + value + "'";
}

function roleName(value) {
  if (!/^role_[abxy][12]$/.test(value)) throw new TypeError("Invalid study role.");
  return value;
}

function sql(container, role, query) {
  if (role !== "postgres") roleName(role);
  return docker([
    "exec",
    "-e",
    "PGOPTIONS=-c statement_timeout=3000 -c lock_timeout=1000",
    container,
    "psql",
    "-X",
    "-qAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    role,
    "-d",
    "postgres",
    "-c",
    query,
  ]);
}

function tableFor(resource) {
  return resource.endsWith("-added") ? "study_added_items" : "study_base_items";
}

function tablesFor(fixture) {
  return [...new Set(fixture.resources.map(tableFor))];
}

async function seed(container, run, fixture, stage, fault) {
  const roles = fixture.actors.map((actor) => roleName(fixture.mappings.postgresActors.get(actor)));
  const actorRows = fixture.actors.map(
    (actor) =>
      "(" +
      [fixture.mappings.postgresActors.get(actor), actor, fixture.actorTenant.get(actor)]
        .map(literal)
        .join(",") +
      ")",
  );
  const rowsFor = (table) =>
    fixture.resources
      .filter(
        (resource) =>
          tableFor(resource) === table &&
          !(fault === "missing" && resource === fixture.resources[2]),
      )
      .map(
        (resource) =>
          "(" +
          [
            fixture.mappings.postgresResources.get(resource),
            resource,
            fixture.resourceTenant.get(resource),
            fixture.owner.get(resource),
            resource.endsWith("-added") ? "added" : "base",
          ]
            .map(literal)
            .join(",") +
          ")",
      );
  const first = literal(fixture.resources[0]);
  const other = literal(fixture.actors[2]);
  const ownResource = literal(fixture.resources[2]);
  let policy = "(tenant = (SELECT tenant FROM study_actors WHERE role = current_user))";
  if (stage === 2) {
    policy +=
      " AND (logical <> " +
      first +
      " OR owner = (SELECT actor FROM study_actors WHERE role = current_user))";
  }
  policy = "(" + policy + ")";
  if (fault === "control") {
    policy =
      "(" +
      policy +
      ") AND NOT (logical = " +
      ownResource +
      " AND (SELECT actor FROM study_actors WHERE role = current_user) = " +
      other +
      ")";
  }
  const tables = tablesFor(fixture);
  const tableStatements = tables.flatMap((table) => {
    const rows = rowsFor(table);
    let tablePolicy =
      table === "study_base_items"
        ? policy
        : "(tenant = (SELECT tenant FROM study_actors WHERE role = current_user))";
    if (
      (fault === "postgres" && table === "study_base_items") ||
      (fault === "postgres-added" && table === "study_added_items")
    ) {
      const target = fault === "postgres" ? fixture.resources[0] : fixture.resources[3];
      tablePolicy +=
        " OR (logical = " + literal(target) + " AND current_user = " + literal(roles[2]) + ")";
    }
    return [
      "CREATE TABLE " +
        table +
        " (id text PRIMARY KEY, logical text UNIQUE, tenant text NOT NULL, owner text NOT NULL, kind text NOT NULL);",
      "INSERT INTO " + table + " VALUES " + rows.join(",") + ";",
      "ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY;",
      "ALTER TABLE " + table + " FORCE ROW LEVEL SECURITY;",
      "CREATE POLICY study_read ON " +
        table +
        " FOR SELECT TO " +
        roles.join(",") +
        " USING (" +
        tablePolicy +
        ");",
      "GRANT SELECT ON " + table + " TO " + roles.join(",") + ";",
    ];
  });
  await sql(
    container,
    "postgres",
    [
      ...roles.map((role) => "CREATE ROLE " + role + " LOGIN NOSUPERUSER NOBYPASSRLS;"),
      "CREATE TABLE study_marker (run text PRIMARY KEY);",
      "INSERT INTO study_marker VALUES (" + literal(run) + ");",
      "CREATE TABLE study_actors (role text PRIMARY KEY, actor text UNIQUE, tenant text NOT NULL);",
      "INSERT INTO study_actors VALUES " + actorRows.join(",") + ";",
      "GRANT SELECT ON study_marker, study_actors TO " + roles.join(",") + ";",
      ...tableStatements,
    ].join("\n"),
  );
  const actual = [];
  for (const table of tables) {
    const rows = JSON.parse(
      await sql(
        container,
        "postgres",
        "SELECT json_agg(row_to_json(i) ORDER BY id) FROM " + table + " i;",
      ),
    );
    for (const row of rows) {
      if (tableFor(row.logical) !== table) throw new Error("Unexpected study resource table.");
      actual.push(row);
    }
  }
  const actualActors = JSON.parse(
    await sql(container, "postgres", "SELECT json_agg(row_to_json(a)) FROM study_actors a;"),
  );
  if (
    actualActors.length !== fixture.actors.length ||
    fixture.actors.some(
      (actor) =>
        !actualActors.some(
          (row) =>
            row.actor === actor &&
            row.tenant === fixture.actorTenant.get(actor) &&
            row.role === fixture.mappings.postgresActors.get(actor),
        ),
    )
  ) {
    throw new Error("Study actor mappings not verified.");
  }
  const expected = fixture.resources.filter(
    (resource) => !(fault === "missing" && resource === fixture.resources[2]),
  );
  const verified = new Map(actual.map((row) => [row.logical, row]));
  if (
    actual.length !== expected.length ||
    verified.size !== expected.length ||
    expected.some((resource) => {
      const row = verified.get(resource);
      return (
        !row ||
        row.id !== fixture.mappings.postgresResources.get(resource) ||
        row.tenant !== fixture.resourceTenant.get(resource) ||
        row.owner !== fixture.owner.get(resource) ||
        row.kind !== (resource.endsWith("-added") ? "added" : "base")
      );
    })
  ) {
    throw new Error("Study fixture resources not verified.");
  }
  return verified;
}

async function readPostgres(container, run, fixture, actor, verified, table) {
  if (!tablesFor(fixture).includes(table)) throw new TypeError("Unknown study table.");
  const role = fixture.mappings.postgresActors.get(actor);
  const result = JSON.parse(
    await sql(
      container,
      role,
      `SELECT json_build_object(
        'role', current_user, 'session', session_user,
        'ordinary', NOT (rolsuper OR rolbypassrls),
        'owner', pg_has_role(current_user, relowner, 'MEMBER'),
        'rls', relrowsecurity AND relforcerowsecurity,
        'run', (SELECT run FROM study_marker),
        'database', current_database(),
        'actor', (SELECT actor FROM study_actors WHERE role = current_user),
        'tenant', (SELECT tenant FROM study_actors WHERE role = current_user),
        'rows', (SELECT COALESCE(json_agg(row_to_json(i)), '[]'::json) FROM ${table} i)
      ) FROM pg_roles CROSS JOIN pg_class
      WHERE rolname = current_user AND pg_class.oid = 'public.${table}'::regclass;`,
    ),
  );
  const identityVerified =
    result.role === role &&
    result.session === role &&
    result.ordinary === true &&
    result.owner === false &&
    result.rls === true &&
    result.run === run &&
    result.database === "postgres" &&
    result.actor === actor &&
    result.tenant === fixture.actorTenant.get(actor);
  const visible = new Set();
  for (const row of result.rows) {
    const expected = verified.get(row.logical);
    if (
      !expected ||
      tableFor(row.logical) !== table ||
      row.id !== expected.id ||
      row.owner !== expected.owner ||
      row.tenant !== expected.tenant ||
      row.kind !== expected.kind ||
      visible.has(row.logical)
    ) {
      throw new Error("Unexpected study SQL row.");
    }
    visible.add(row.logical);
  }
  return { identityVerified, visible };
}

async function openHttp(run, fixture, stage, fault, verified) {
  const credentials = new Map(fixture.actors.map((actor) => [actor, randomUUID()]));
  // Independent application policy over verified synthetic rows. It does not
  // delegate authorization to the database policy under test.
  const server = createServer((request, response) => {
    const actor = fixture.actors.find(
      (id) => request.headers.authorization === "Bearer " + credentials.get(id),
    );
    if (!actor || request.method !== "GET") {
      response.writeHead(401).end();
      return;
    }
    const identity =
      fault === "identity" && actor === fixture.actors[2]
        ? fixture.mappings.httpActors.get(fixture.actors[0])
        : fixture.mappings.httpActors.get(actor);
    response.setHeader("x-fixture-actor", identity);
    response.setHeader("x-fixture-run", run);
    if (request.url === "/identity") {
      response.writeHead(200).end();
      return;
    }
    const resource = fixture.resources.find(
      (id) => fixture.mappings.httpResources.get(id) === request.url,
    );
    const row = verified.get(resource);
    if (!row) {
      response.writeHead(404).end();
      return;
    }
    let allowed = fixture.actorTenant.get(actor) === row.tenant;
    if (stage === 2 && resource === fixture.resources[0]) allowed = actor === row.owner;
    if (
      (fault === "http" || fault === "http-added") &&
      actor + "--" + resource === fixture.target
    ) {
      allowed = true;
    }
    if (fault === "control" && actor === fixture.actors[2] && resource === fixture.resources[2]) {
      allowed = false;
    }
    if (!allowed) {
      response.writeHead(403).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ logical: resource, owner: row.owner, tenant: row.tenant }));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const base = "http://127.0.0.1:" + server.address().port;
  let closed = false;
  async function close() {
    if (closed) return;
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
    closed = true;
  }
  if (fault === "transport") await close();
  async function request(actor, path) {
    return globalThis.fetch(base + path, {
      headers: { authorization: "Bearer " + credentials.get(actor) },
      redirect: "error",
      signal: globalThis.AbortSignal.timeout(3000),
    });
  }
  return {
    close,
    async read(actor, resource) {
      const identity = await request(actor, "/identity");
      const response = await request(actor, fixture.mappings.httpResources.get(resource));
      const matches = (item) =>
        item.headers.get("x-fixture-actor") === fixture.mappings.httpActors.get(actor) &&
        item.headers.get("x-fixture-run") === run;
      const identityVerified = identity.status === 200 && matches(identity) && matches(response);
      if (!identityVerified) {
        await response.body?.cancel();
        return { kind: "observed", identityVerified: false, access: null, fixtureVerified: true };
      }
      if (response.status === 403) {
        await response.body?.cancel();
        return { kind: "observed", identityVerified: true, access: "deny", fixtureVerified: true };
      }
      if (response.status !== 200) {
        await response.body?.cancel();
        throw new Error("Unexpected study HTTP status.");
      }
      const body = await response.json();
      const row = verified.get(resource);
      if (body.logical !== resource || body.tenant !== row.tenant || body.owner !== row.owner) {
        throw new Error("Unexpected study HTTP resource.");
      }
      return { kind: "observed", identityVerified: true, access: "allow", fixtureVerified: true };
    },
  };
}

// Collect actual observations first, then expose only a sanitized synchronous
// snapshot to the two existing classifiers. Cleanup must succeed before return.
export async function collectRealStudy(form, stage, fault, cases, pull = "always") {
  if (!["always", "never"].includes(pull)) throw new TypeError("Invalid fixture pull policy.");
  if (
    ![
      "none",
      "postgres",
      "http",
      "missing",
      "identity",
      "transport",
      "control",
      "postgres-added",
      "http-added",
    ].includes(fault)
  ) {
    throw new TypeError("Unknown real study fault.");
  }
  const addedFault = fault === "postgres-added" || fault === "http-added";
  if (addedFault && stage === 0) throw new TypeError("Added resource is absent.");
  const fixture = studyModel(form, stage);
  if (addedFault) fixture.target = fixture.actors[2] + "--" + fixture.resources[3];
  verifyInput(fixture, cases);
  const run = randomUUID();
  let http;
  const observed = new Map();
  try {
    const container = await docker(
      [
        "run",
        "--detach",
        "--pull=" + pull,
        "--rm",
        "--name",
        "tenant-contracts-study-" + run,
        "--network",
        "none",
        "--memory",
        "512m",
        "--memory-swap",
        "512m",
        "--cpus",
        "1",
        "--pids-limit",
        "128",
        "--label",
        label + "=" + run,
        "-e",
        "POSTGRES_PASSWORD",
        image,
      ],
      120000,
      { ...process.env, POSTGRES_PASSWORD: randomUUID() },
    );
    await verifyContainer(container, run);
    await waitForDatabase(container);
    const verified = await seed(container, run, fixture, stage, fault);
    http = await openHttp(run, fixture, stage, fault, verified);
    for (const actor of fixture.actors) {
      const sqlResults = new Map();
      for (const table of tablesFor(fixture)) {
        try {
          sqlResults.set(
            table,
            await readPostgres(container, run, fixture, actor, verified, table),
          );
        } catch {
          sqlResults.set(table, null);
        }
      }
      for (const resource of fixture.resources) {
        const sqlResult = sqlResults.get(tableFor(resource));
        const key = actor + "--" + resource;
        if (!verified.has(resource)) {
          for (const layer of ["postgres", "http"]) {
            observed.set(layer + ":" + key, { kind: "missing-fixture" });
          }
          continue;
        }
        observed.set(
          "postgres:" + key,
          sqlResult
            ? {
                kind: "observed",
                access: sqlResult.visible.has(resource) ? "allow" : "deny",
                identityVerified: sqlResult.identityVerified,
                fixtureVerified: true,
              }
            : { kind: "error" },
        );
        try {
          observed.set("http:" + key, await http.read(actor, resource));
        } catch {
          observed.set("http:" + key, { kind: "error" });
        }
      }
    }
  } finally {
    try {
      await http?.close();
    } finally {
      const filter = ["--filter", "label=" + label + "=" + run];
      const ids = await docker(["ps", "-aq", ...filter]);
      if (ids) await docker(["rm", "-fv", ...ids.split("\n")]);
      if (await docker(["ps", "-aq", ...filter])) {
        throw new Error("Study fixture cleanup not verified.");
      }
    }
  }
  return {
    ...fixture,
    cleanup: "succeeded",
    observe(layer, actor, resource) {
      const value = observed.get(layer + ":" + actor + "--" + resource);
      if (!value) throw new Error("Study observation missing.");
      return { ...value };
    },
  };
}
