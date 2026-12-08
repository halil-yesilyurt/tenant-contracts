import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { localDockerPsql } from "../src/local-psql.mjs";

const execute = promisify(execFile);
const socket = "unix:///var/run/docker.sock";
const image =
  "postgres:18.7-trixie@sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328";
const label = "tenant-contracts.fixture";
const authorization = "local-disposable-synthetic";

async function docker(args, timeout = 10000, env = process.env) {
  try {
    const { stdout } = await execute("docker", ["--host", socket, ...args], {
      timeout,
      maxBuffer: 1024 * 1024,
      env,
    });
    return stdout.trim();
  } catch {
    throw new Error("Disposable fixture operation failed.");
  }
}

function admin(container, query) {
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
    "postgres",
    "-d",
    "postgres",
    "-c",
    query,
  ]);
}

/** Self-contained synthetic example; never accepts external targets. */
export function createFixture(mode = "secure", size = 2) {
  if (
    ![
      "secure",
      "database-regression",
      "http-regression",
      "privileged-role",
      "owner-role",
      "rls-disabled",
      "wrong-run",
      "http-authentication",
      "cleanup-failure",
      "missing-resource",
    ].includes(mode)
  ) {
    throw new Error("Unsupported synthetic fixture mode.");
  }
  if (![2, 4, 8].includes(size) || (size !== 2 && mode !== "secure")) {
    throw new Error("Unsupported synthetic fixture size or mode.");
  }
  const run = randomUUID();
  let container;
  let server;
  let opened = false;
  let closed = false;
  const tenants = "abcdefgh".slice(0, size).split("");
  const actors = tenants.map((tenant) => ({
    id: "actor-" + tenant,
    tenant,
    role: "actor_" + tenant,
    token: randomUUID(),
  }));
  const expectedResources = tenants
    .filter((tenant) => mode !== "missing-resource" || tenant !== "b")
    .map((tenant) => ({ id: "resource-" + tenant, tenant }));

  return {
    async open(signal) {
      if (opened || closed || signal.aborted) {
        throw new Error("Invalid disposable fixture lifecycle.");
      }
      opened = true;
      // Do not cancel docker run midway; wait for a bounded result before teardown.
      container = await docker(
        [
          "run",
          "--detach",
          "--pull=always",
          "--rm",
          "--name",
          "tenant-contracts-" + run,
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
      if (!/^[a-f0-9]{64}$/.test(container)) {
        throw new Error("Invalid disposable container identifier.");
      }
      const [record] = JSON.parse(await docker(["inspect", container]));
      if (
        record.Id !== container ||
        record.Config.Labels[label] !== run ||
        record.Config.Image !== image ||
        record.HostConfig.NetworkMode !== "none" ||
        record.HostConfig.Privileged ||
        record.Mounts.some((mount) => mount.Type === "bind") ||
        Object.keys(record.HostConfig.PortBindings ?? {}).length !== 0
      ) {
        throw new Error("Unsafe disposable container.");
      }
      for (let attempt = 0; ; attempt += 1) {
        signal.throwIfAborted();
        try {
          await docker(["exec", container, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"]);
          break;
        } catch {
          if (attempt === 39) {
            throw new Error("Disposable database unavailable.");
          }
          await delay(500, undefined, { signal });
        }
      }
      signal.throwIfAborted();
      const predicate =
        mode === "database-regression" ? "true" : "current_user::text = 'actor_' || tenant";
      const seededRows = expectedResources
        .map(({ id, tenant }) => "('" + id + "', '" + tenant + "')")
        .join(", ");
      const roles = actors.map(({ role }) => role).join(", ");
      await admin(
        container,
        `
        ${actors.map(({ role }) => "CREATE ROLE " + role + " LOGIN NOSUPERUSER NOBYPASSRLS;").join("\n")}
        CREATE TABLE fixture_marker (run text PRIMARY KEY);
        INSERT INTO fixture_marker VALUES ('${run}');
        CREATE TABLE documents (id text PRIMARY KEY, tenant text NOT NULL);
        INSERT INTO documents VALUES ${seededRows};
        ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
        ALTER TABLE documents FORCE ROW LEVEL SECURITY;
        CREATE POLICY tenant_read ON documents FOR SELECT TO ${roles} USING (${predicate});
        GRANT SELECT ON documents, fixture_marker TO ${roles};
        `,
      );
      const resources = JSON.parse(
        await admin(
          container,
          "SELECT json_agg(json_build_object('id', id, 'tenant', tenant) ORDER BY id) FROM public.documents;",
        ),
      );
      if (
        !Array.isArray(resources) ||
        resources.length !== expectedResources.length ||
        resources.some(
          (row, index) =>
            row.id !== expectedResources[index].id ||
            row.tenant !== expectedResources[index].tenant,
        )
      ) {
        throw new Error("Independent fixture inventory did not match.");
      }
      // Fault injection only inside this owned synthetic fixture.
      const faults = {
        "privileged-role": "ALTER ROLE actor_b BYPASSRLS;",
        "owner-role": "ALTER TABLE public.documents OWNER TO actor_b;",
        "rls-disabled": "ALTER TABLE public.documents DISABLE ROW LEVEL SECURITY;",
        "wrong-run": "UPDATE public.fixture_marker SET run = 'wrong-run';",
      };
      if (Object.hasOwn(faults, mode)) {
        await admin(container, faults[mode]);
      }
      signal.throwIfAborted();
      server = createServer((request, response) => {
        const actor = actors.find(
          (item) => request.headers.authorization === "Bearer " + item.token,
        );
        if (!actor || (mode === "http-authentication" && actor.id === "actor-b")) {
          response.writeHead(401).end();
          return;
        }
        response.setHeader("x-fixture-actor", actor.id);
        response.setHeader("x-fixture-run", run);
        if (request.method !== "GET") {
          response.writeHead(405).end();
          return;
        }
        if (request.url === "/identity") {
          response.writeHead(200).end();
          return;
        }
        const row = resources.find((item) => request.url === "/documents/" + item.id);
        if (!row) {
          response.writeHead(404).end();
          return;
        }
        if (actor.tenant !== row.tenant && mode !== "http-regression") {
          response.writeHead(403).end();
          return;
        }
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify(row));
      });
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });
      const origin = "http://127.0.0.1:" + server.address().port;
      return {
        postgres: {
          authorization,
          container,
          run,
          database: "postgres",
          actors: actors.map(({ id, tenant, role }) => ({ id, tenant, role })),
          fixture: { container, run, database: "postgres", resources },
          timeoutMs: 10000,
          batchSize: 16,
          transport: localDockerPsql,
        },
        http: {
          authorization,
          origin,
          run,
          actors: actors.map(({ id, tenant, token }) => ({ id, tenant, token })),
          endpoints: {
            identityPath: "/identity",
            resources: tenants.map((tenant) => ({
              id: "resource-" + tenant,
              path: "/documents/resource-" + tenant,
            })),
          },
          fixture: { origin, run, resources },
          timeoutMs: 5000,
        },
      };
    },
    async metrics() {
      if (!opened || closed || !container) {
        throw new Error("Fixture is not running.");
      }
      const [record] = JSON.parse(await docker(["inspect", container]));
      if (record.Id !== container || record.Config.Labels[label] !== run) {
        throw new Error("Unverified fixture metrics identity.");
      }
      // cgroup v2 metrics are optional on hosts where they are not exposed.
      async function measure(path) {
        try {
          return await docker(["exec", container, "cat", path]);
        } catch {
          return null;
        }
      }
      const peak = await measure("/sys/fs/cgroup/memory.peak");
      const current = await measure("/sys/fs/cgroup/memory.current");
      const cpu = await measure("/sys/fs/cgroup/cpu.stat");
      const number = (value) =>
        value !== null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))
          ? Number(value)
          : null;
      return {
        memoryPeakBytes: number(peak),
        memoryCurrentBytes: number(current),
        cpuUsageMicroseconds: number(cpu?.match(/^usage_usec (\d+)$/m)?.[1] ?? null),
      };
    },
    async close() {
      if (closed) {
        return true;
      }
      try {
        if (server?.listening) {
          await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
            server.closeAllConnections();
          });
        }
      } finally {
        let cleanupFault = false;
        if (mode === "cleanup-failure" && container) {
          const [record] = JSON.parse(await docker(["inspect", container]));
          if (record.Id !== container || record.Config.Labels[label] !== run) {
            throw new Error("Unverified cleanup fault identity.");
          }
          try {
            await docker(["rm", "-v", container]);
          } catch {
            cleanupFault = true;
          }
        }
        const remaining = await docker([
          "ps",
          "-aq",
          "--no-trunc",
          "--filter",
          "label=" + label + "=" + run,
        ]);
        for (const id of remaining ? remaining.split("\n") : []) {
          if (!/^[a-f0-9]{64}$/.test(id)) {
            throw new Error("Invalid disposable cleanup identity.");
          }
          const [record] = JSON.parse(await docker(["inspect", id]));
          if (record.Id !== id || record.Config.Labels[label] !== run) {
            throw new Error("Unverified disposable cleanup identity.");
          }
          await docker(["rm", "-fv", id]);
        }
        if (await docker(["ps", "-aq", "--filter", "label=" + label + "=" + run])) {
          throw new Error("Disposable cleanup was not verified.");
        }
        if (mode === "cleanup-failure" && container) {
          throw new Error(
            cleanupFault ? "Cleanup fault recovered." : "Unexpected cleanup fault result.",
          );
        }
      }
      closed = true;
      return true;
    },
  };
}
