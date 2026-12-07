import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { realpath } from "node:fs/promises";
import { fileURLToPath, URL } from "node:url";
import process from "node:process";
import {
  docker,
  waitForDatabase,
  verifyContainer,
  image,
  label,
} from "../integration/docker-fixture.mjs";

function seedSql(container, query) {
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

export async function pgrlsObservations(fault) {
  assert.ok(["none", "postgres", "missing", "control", "identity", "execution"].includes(fault));
  const run = randomUUID();
  const directory = "/tmp/tenant-producer-" + run;
  try {
    const container = await docker(
      [
        "run",
        "--detach",
        "--pull=always",
        "--rm",
        "--name",
        "tenant-pgrls-" + run,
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
    const predicate = fault === "postgres" ? "true" : "current_user::text = 'actor_' || tenant";
    const control = fault === "control" ? " AND tenant <> 'b'" : "";
    const rows = fault === "missing" ? "('ra','a')" : "('ra','a'),('rb','b')";
    await seedSql(
      container,
      `
      CREATE ROLE actor_a NOLOGIN NOSUPERUSER NOBYPASSRLS;
      CREATE ROLE actor_b NOLOGIN NOSUPERUSER NOBYPASSRLS;
      CREATE ROLE study_runner LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
      GRANT actor_a, actor_b TO study_runner;
      CREATE TABLE interop_marker(run text PRIMARY KEY);
      INSERT INTO interop_marker VALUES ('${run}');
      CREATE TABLE interop_items(id text PRIMARY KEY, tenant text NOT NULL);
      INSERT INTO interop_items VALUES ${rows};
      ALTER TABLE interop_items ENABLE ROW LEVEL SECURITY;
      ALTER TABLE interop_items FORCE ROW LEVEL SECURITY;
      CREATE POLICY read_items ON interop_items TO actor_a, actor_b USING ((${predicate})${control});
      GRANT SELECT ON interop_items, interop_marker TO actor_a, actor_b;
    `,
    );
    const seeded = JSON.parse(
      await seedSql(container, "SELECT json_agg(row_to_json(i) ORDER BY id) FROM interop_items i;"),
    );
    assert.deepEqual(
      seeded,
      fault === "missing"
        ? [{ id: "ra", tenant: "a" }]
        : [
            { id: "ra", tenant: "a" },
            { id: "rb", tenant: "b" },
          ],
    );
    const ordinary = JSON.parse(
      await seedSql(
        container,
        "SELECT row_to_json(r) FROM (SELECT NOT (rolsuper OR rolbypassrls OR rolinherit) AS safe, NOT pg_has_role(rolname, 'postgres', 'MEMBER') AS nonadmin FROM pg_roles WHERE rolname='study_runner') r;",
      ),
    );
    assert.deepEqual(ordinary, { safe: true, nonadmin: true });
    // No host mount or published port: copy only the CI Node runtime and the
    // audited isolated dependencies, then execute as the unprivileged OS user.
    await docker(["exec", container, "mkdir", "-m", "755", directory]);
    await docker(
      ["cp", await realpath(process.execPath), container + ":" + directory + "/node"],
      120000,
    );
    const modules = fileURLToPath(new URL("../../node_modules", import.meta.url));
    await docker(["cp", modules, container + ":" + directory + "/node_modules"], 120000);
    const script = fileURLToPath(new URL("./pgrls-in-container.mjs", import.meta.url));
    await docker(["cp", script, container + ":" + directory + "/runner.mjs"]);
    const output = await docker(
      [
        "exec",
        "--user",
        "postgres",
        container,
        directory + "/node",
        directory + "/runner.mjs",
        fault,
        run,
      ],
      30000,
    );
    const observations = new Map(JSON.parse(output));
    assert.equal(observations.size, 4);
    return observations;
  } finally {
    const filter = ["--filter", "label=" + label + "=" + run];
    const ids = await docker(["ps", "-aq", ...filter]);
    if (ids) await docker(["rm", "-fv", ...ids.split("\n")]);
    assert.equal(await docker(["ps", "-aq", ...filter]), "");
  }
}
