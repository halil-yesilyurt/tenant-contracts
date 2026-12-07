import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import process from "node:process";
import { docker, waitForDatabase, verifyContainer, image, label } from "./docker-fixture.mjs";

const resources = new Map([
  ["resource-a", "a"],
  ["resource-b", "b"],
]);
const actors = new Map([
  ["actor-a", "a"],
  ["actor-b", "b"],
]);
const roles = new Set(["postgres", "actor_a", "actor_b", "fixture_service"]);
// Explicit synthetic mappings: shared logical IDs do not imply a shared physical identity.
const postgresActors = new Map([
  ["actor-a", "actor_a"],
  ["actor-b", "actor_b"],
]);
const postgresResources = new Map([
  ["resource-a", "resource-a"],
  ["resource-b", "resource-b"],
]);
const httpActors = new Map([
  ["actor-a", "actor-a"],
  ["actor-b", "actor-b"],
]);
const httpResources = new Map([
  ["resource-a", "/documents/resource-a"],
  ["resource-b", "/documents/resource-b"],
]);

function verifyMappings() {
  for (const [logical, mapping] of [
    [actors, postgresActors],
    [actors, httpActors],
    [resources, postgresResources],
    [resources, httpResources],
  ]) {
    if (
      logical.size !== mapping.size ||
      [...logical.keys()].some((id) => !mapping.has(id)) ||
      new Set(mapping.values()).size !== mapping.size
    ) {
      throw new Error("Incomplete or ambiguous fixture mapping.");
    }
  }
  if (
    [...postgresActors].some(([actor, role]) => role !== "actor_" + actors.get(actor)) ||
    [...httpActors].some(([actor, identity]) => identity !== actor) ||
    [...postgresResources.values()].some((id) => !resources.has(id)) ||
    [...httpResources.values()].some((path) => !/^\/documents\/resource-[ab]$/.test(path))
  ) {
    throw new Error("Unsupported synthetic fixture mapping.");
  }
}

function sql(container, role, query) {
  if (!roles.has(role)) {
    throw new Error("Unsupported fixture role.");
  }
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

async function seed(container, run, mode) {
  const tenantPredicate = "current_user::text = 'actor_' || tenant";
  let predicate = tenantPredicate;
  if (mode === "database-regression") {
    predicate = "true";
  } else if (mode === "positive-control-regression") {
    predicate = tenantPredicate + " AND tenant <> 'b'";
  }
  const allRows = "('resource-a', 'a'), ('resource-b', 'b')";
  const rows = mode === "missing-resource" ? "('resource-a', 'a')" : allRows;
  await sql(
    container,
    "postgres",
    `
    CREATE ROLE actor_a LOGIN NOSUPERUSER NOBYPASSRLS;
    CREATE ROLE actor_b LOGIN NOSUPERUSER NOBYPASSRLS;
    CREATE ROLE fixture_service LOGIN NOSUPERUSER NOBYPASSRLS;
    CREATE TABLE fixture_marker (run text PRIMARY KEY);
    INSERT INTO fixture_marker VALUES ('${run}');
    CREATE TABLE documents (id text PRIMARY KEY, tenant text NOT NULL);
    INSERT INTO documents VALUES ${rows};
    ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
    ALTER TABLE documents FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_read ON documents FOR SELECT TO actor_a, actor_b USING (${predicate});
    CREATE POLICY service_read ON documents FOR SELECT TO fixture_service USING (true);
    GRANT SELECT ON documents, fixture_marker TO actor_a, actor_b, fixture_service;
    `,
  );
}

async function readDatabase(container, run, role, resource) {
  const mappedResource = postgresResources.get(resource);
  if (!mappedResource || !resources.has(resource)) {
    throw new Error("Unsupported fixture resource.");
  }
  const identity = JSON.parse(
    await sql(
      container,
      role,
      `SELECT json_build_object(
        'role', current_user,
        'session', session_user,
        'ordinary', NOT (rolsuper OR rolbypassrls),
        'owner', pg_has_role(current_user, relowner, 'MEMBER'),
        'rls', relrowsecurity AND relforcerowsecurity,
        'run', (SELECT run FROM fixture_marker),
        'database', current_database()
      )
      FROM pg_roles CROSS JOIN pg_class
      WHERE rolname = current_user AND pg_class.oid = 'public.documents'::regclass;`,
    ),
  );
  const identityVerified =
    identity.role === role &&
    identity.session === role &&
    identity.ordinary === true &&
    identity.owner === false &&
    identity.rls === true &&
    identity.run === run &&
    identity.database === "postgres";
  if (!identityVerified) {
    return { identityVerified: false, access: null };
  }
  const rows = JSON.parse(
    await sql(
      container,
      role,
      `SELECT COALESCE(json_agg(json_build_object('id', id, 'tenant', tenant)), '[]'::json)
       FROM documents WHERE id = '${mappedResource}';`,
    ),
  );
  if (rows.length === 0) {
    return { identityVerified: true, access: "deny" };
  }
  if (
    rows.length !== 1 ||
    rows[0].id !== mappedResource ||
    rows[0].tenant !== resources.get(resource)
  ) {
    throw new Error("Unexpected fixture resource observation.");
  }
  return { identityVerified: true, access: "allow" };
}

async function openHttp(container, run, mode) {
  const credentials = new Map([...actors.keys()].map((actor) => [actor, randomUUID()]));
  const server = createServer(async (request, response) => {
    const actor = [...credentials].find(([, token]) => {
      return request.headers.authorization === "Bearer " + token;
    })?.[0];
    if (!actor || (mode === "http-authentication-regression" && actor === "actor-b")) {
      response.writeHead(401).end();
      return;
    }
    const observedActor =
      mode === "http-identity-regression" && actor === "actor-b" && request.url !== "/identity"
        ? httpActors.get("actor-a")
        : httpActors.get(actor);
    response.setHeader("x-fixture-actor", observedActor);
    response.setHeader("x-fixture-run", run);
    if (request.method === "GET" && request.url === "/identity") {
      response.writeHead(200).end();
      return;
    }
    const resource = [...httpResources].find(([, path]) => path === request.url)?.[0];
    if (request.method !== "GET" || !resource || !resources.has(resource)) {
      response.writeHead(404).end();
      return;
    }
    if (mode === "http-timeout" && resource === "resource-b") {
      return;
    }
    if (mode === "http-connection-reset" && resource === "resource-b") {
      request.socket.destroy();
      return;
    }
    if (resource === "resource-b" && mode === "http-unexpected-404") {
      response.writeHead(404).end();
      return;
    }
    if (resource === "resource-b" && mode === "http-server-error") {
      response.writeHead(500).end();
      return;
    }
    if (resource === "resource-b" && mode === "http-wrong-resource") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ id: "resource-a", tenant: "a" }));
      return;
    }
    try {
      const observed = await readDatabase(container, run, "fixture_service", resource);
      if (!observed.identityVerified || observed.access !== "allow") {
        response.writeHead(500).end();
        return;
      }
      if (mode !== "http-regression" && actors.get(actor) !== resources.get(resource)) {
        response.writeHead(403).end();
        return;
      }
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ id: resource, tenant: resources.get(resource) }));
    } catch {
      response.writeHead(500).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const base = "http://127.0.0.1:" + server.address().port;

  async function request(actor, path) {
    const timeout = mode === "http-timeout" && path === "/documents/resource-b" ? 100 : 10000;
    const response = await globalThis.fetch(base + path, {
      headers: { authorization: "Bearer " + credentials.get(actor) },
      redirect: "error",
      signal: globalThis.AbortSignal.timeout(timeout),
    });
    return response;
  }

  let closed = false;
  async function close() {
    if (closed) {
      return;
    }
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
    closed = true;
  }

  if (mode === "http-unavailable") {
    await close();
  }

  return {
    async read(actor, resource) {
      if (!actors.has(actor) || !resources.has(resource)) {
        throw new Error("Unsupported fixture actor or resource.");
      }
      const identity = await request(actor, "/identity");
      const response = await request(actor, httpResources.get(resource));
      const verified = (item) =>
        item.headers.get("x-fixture-actor") === httpActors.get(actor) &&
        item.headers.get("x-fixture-run") === run;
      const identityVerified = identity.status === 200 && verified(identity) && verified(response);
      if (!identityVerified) {
        await response.body?.cancel();
        return { identityVerified: false, access: null };
      }
      if (response.status === 403) {
        await response.body?.cancel();
        return { identityVerified: true, access: "deny" };
      }
      if (response.status !== 200) {
        await response.body?.cancel();
        throw new Error("Unexpected HTTP fixture status.");
      }
      const row = await response.json();
      if (row.id !== resource || row.tenant !== resources.get(resource)) {
        throw new Error("Unexpected HTTP fixture resource.");
      }
      return { identityVerified: true, access: "allow" };
    },
    close,
  };
}

export async function withFixture(mode, operation) {
  const modes = [
    "secure",
    "database-regression",
    "http-regression",
    "positive-control-regression",
    "missing-resource",
    "http-timeout",
    "cleanup-failure",
    "http-authentication-regression",
    "http-identity-regression",
    "http-connection-reset",
    "http-unavailable",
    "http-unexpected-404",
    "http-server-error",
    "http-wrong-resource",
  ];
  if (!modes.includes(mode)) {
    throw new Error("Unsupported fixture mode.");
  }
  verifyMappings();
  const run = randomUUID();
  const name = "tenant-contracts-" + run;
  let container;
  let http;
  try {
    container = await docker(
      [
        "run",
        "--detach",
        "--pull=always",
        "--rm",
        "--name",
        name,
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
    const imageEvidence = await verifyContainer(container, run);
    await waitForDatabase(container);
    await seed(container, run, mode);
    const seeded = JSON.parse(
      await sql(
        container,
        "postgres",
        "SELECT json_agg(json_build_object('id', id, 'tenant', tenant) ORDER BY id) FROM documents;",
      ),
    );
    const expectedResources = new Map(resources);
    if (mode === "missing-resource") {
      expectedResources.delete("resource-b");
    }
    const seededResources = new Map(seeded.map((row) => [row.id, row.tenant]));
    const verifiedResources = new Map(
      [...postgresResources]
        .filter(([, id]) => seededResources.has(id))
        .map(([logical, id]) => [logical, seededResources.get(id)]),
    );
    if (
      seeded.length !== expectedResources.size ||
      seededResources.size !== expectedResources.size ||
      verifiedResources.size !== expectedResources.size ||
      [...expectedResources].some(([id, tenant]) => verifiedResources.get(id) !== tenant)
    ) {
      throw new Error("Fixture ownership was not established.");
    }
    http = await openHttp(container, run, mode);
    return await operation({
      ...imageEvidence,
      postgres: (actor, resource) => {
        if (!actors.has(actor)) {
          throw new Error("Unsupported fixture actor.");
        }
        return readDatabase(container, run, postgresActors.get(actor), resource);
      },
      http: (actor, resource) => http.read(actor, resource),
      actorVerified: (actor, tenant) => actors.get(actor) === tenant,
      fixtureVerified: (resource, tenant) => verifiedResources.get(resource) === tenant,
      checkPrivilegedIdentity: () => readDatabase(container, run, "postgres", "resource-a"),
    });
  } finally {
    try {
      await http?.close();
    } finally {
      try {
        if (mode === "cleanup-failure" && container) {
          // A running container cannot be removed without --force. Exercise a real
          // Docker command failure, then recover only this uniquely labelled fixture.
          await docker(["rm", "-v", container]);
        }
      } finally {
        try {
          const ids = await docker(["ps", "-aq", "--filter", "label=" + label + "=" + run]);
          if (ids) {
            await docker(["rm", "-fv", ...ids.split("\n")]);
          }
          const remaining = await docker(["ps", "-aq", "--filter", "label=" + label + "=" + run]);
          if (remaining) {
            throw new Error("Disposable fixture cleanup was not verified.");
          }
        } catch {
          throw new Error("Disposable fixture recovery or cleanup verification failed.");
        }
      }
    }
  }
}

