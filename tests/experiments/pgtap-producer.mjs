import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { lstat, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import {
  docker,
  waitForDatabase,
  verifyContainer,
  image,
  label,
} from "../integration/docker-fixture.mjs";

const digest = "sha256:bbb2d163534e0a016f3bdb3352c343486b9e304e9f6e7ada3b5836cdc7ce3463";
const extension = "ghcr.io/cnpg-extensions/pgtap@" + digest;
const names = ["pgtap.control", "pgtap--1.3.4.sql"];

function sql(container, role, query) {
  assert.ok(["postgres", "actor_a", "actor_b"].includes(role));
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

export async function installExtension(container, run, directory) {
  await docker(["pull", "--platform", "linux/amd64", extension], 120000);
  const source = await docker([
    "create",
    "--network",
    "none",
    "--label",
    label + "=" + run,
    "--entrypoint",
    "/unused",
    extension,
  ]);
  const [record] = JSON.parse(await docker(["inspect", source]));
  const digests = JSON.parse(
    await docker(["image", "inspect", "--format", "{{json .RepoDigests}}", record.Image]),
  );
  assert.ok(digests.includes(extension));
  assert.equal(record.State.Running, false);
  const share = "/usr/share/postgresql/18";
  await docker(["exec", container, "test", "-d", share + "/extension"]);
  // Copy only the extension's pinned control and SQL payload, not executables.
  for (const name of names) {
    const file = join(directory, name);
    await docker(["cp", source + ":/share/extension/" + name, file]);
    const info = await lstat(file);
    assert.ok(info.isFile() && !info.isSymbolicLink() && info.size < 2 * 1024 * 1024);
    await docker(["cp", file, container + ":" + share + "/extension/" + name]);
  }
  await sql(container, "postgres", "CREATE EXTENSION pgtap VERSION '1.3.4';");
  assert.equal(
    await sql(
      container,
      "postgres",
      "SELECT extversion FROM pg_extension WHERE extname = 'pgtap';",
    ),
    "1.3.4",
  );
}

// The assertion is executed by pgTAP, not by the candidate classifier.
// Emit explicit facts from the same SQL transaction and check the TAP assertion
// separately; never interpret arbitrary TAP output as access evidence.
export async function pgTapObservations(fault, cases) {
  assert.ok(["none", "postgres", "missing", "control", "identity", "execution"].includes(fault));
  assert.equal(cases.length, 4);
  for (const item of cases) {
    assert.ok(["a", "b"].includes(item.actor));
    assert.ok(["ra", "rb"].includes(item.resource));
    assert.equal(item.actorTenant, item.actor);
    assert.equal(item.resourceTenant, item.resource.slice(1));
    assert.ok(["allow", "deny"].includes(item.expected));
  }
  const run = randomUUID();
  const directory = await mkdtemp(join(tmpdir(), "tenant-pgtap-"));
  const results = new Map();
  try {
    const container = await docker(
      [
        "run",
        "--detach",
        "--pull=always",
        "--rm",
        "--name",
        "tenant-pgtap-" + run,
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
    await installExtension(container, run, directory);
    const predicate = fault === "postgres" ? "true" : "current_user::text = 'actor_' || tenant";
    const control = fault === "control" ? " AND tenant <> 'b'" : "";
    const rows = fault === "missing" ? "('ra','a')" : "('ra','a'),('rb','b')";
    await sql(
      container,
      "postgres",
      `
      CREATE ROLE actor_a LOGIN NOSUPERUSER NOBYPASSRLS;
      CREATE ROLE actor_b LOGIN NOSUPERUSER NOBYPASSRLS;
      CREATE TABLE interop_marker(run text PRIMARY KEY);
      INSERT INTO interop_marker VALUES ('${run}');
      CREATE TABLE interop_items(id text PRIMARY KEY, tenant text NOT NULL);
      INSERT INTO interop_items VALUES ${rows};
      ALTER TABLE interop_items ENABLE ROW LEVEL SECURITY;
      ALTER TABLE interop_items FORCE ROW LEVEL SECURITY;
      CREATE POLICY read_items ON interop_items TO actor_a,actor_b USING ((${predicate})${control});
      GRANT SELECT ON interop_items,interop_marker TO actor_a,actor_b;
    `,
    );
    const seeded = JSON.parse(
      await sql(
        container,
        "postgres",
        "SELECT json_agg(row_to_json(i) ORDER BY id) FROM interop_items i;",
      ),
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
    for (const item of cases) {
      assert.ok(["a", "b"].includes(item.actor) && ["ra", "rb"].includes(item.resource));
      if (!seeded.some((row) => row.id === item.resource && row.tenant === item.resourceTenant)) {
        results.set(item.id, { kind: "missing-fixture" });
        continue;
      }
      try {
        const role = "actor_" + item.actor;
        const expected = item.expected === "allow";
        const raw = await sql(
          container,
          fault === "identity" && item.actor === "b" ? "actor_a" : role,
          `
          BEGIN;
          ${fault === "execution" && item.actor === "b" ? "SELECT * FROM nonexistent_interop_relation;" : ""}
          SELECT plan(1);
          CREATE TEMP TABLE observed_fact AS SELECT
            current_user::text AS role, session_user::text AS session,
            NOT (rolsuper OR rolbypassrls) AS ordinary,
            NOT pg_has_role(current_user, relowner, 'MEMBER') AS nonowner,
            relrowsecurity AND relforcerowsecurity AS rls,
            (SELECT run FROM interop_marker) AS marker,
            current_database() AS db,
            EXISTS(SELECT FROM interop_items WHERE id = '${item.resource}' AND tenant = '${item.resourceTenant}') AS allowed
          FROM pg_roles CROSS JOIN pg_class
          WHERE rolname=current_user AND pg_class.oid='public.interop_items'::regclass;
          SELECT ok(allowed = ${expected}, 'access-check') FROM observed_fact;
          SELECT 'FACT:' || row_to_json(observed_fact)::text FROM observed_fact;
          SELECT * FROM finish();
          ROLLBACK;
        `,
        );
        const lines = raw.split("\n");
        const factLines = lines.filter((line) => line.startsWith("FACT:"));
        assert.equal(factLines.length, 1);
        const fact = JSON.parse(factLines[0].slice(5));
        const identityVerified =
          fact.role === role &&
          fact.session === role &&
          fact.ordinary === true &&
          fact.nonowner === true &&
          fact.rls === true &&
          fact.marker === run &&
          fact.db === "postgres";
        assert.equal(typeof fact.allowed, "boolean");
        const assertion = lines.filter((line) => /^(?:not )?ok 1 - access-check$/.test(line));
        assert.equal(assertion.length, 1);
        assert.ok(lines.includes("1..1"));
        assert.equal(assertion[0].startsWith("ok "), fact.allowed === expected);
        results.set(item.id, {
          kind: "observed",
          identityVerified,
          fixtureVerified: true,
          access: fact.allowed ? "allow" : "deny",
        });
      } catch {
        results.set(item.id, { kind: "error" });
      }
    }
  } finally {
    try {
      const filter = ["--filter", "label=" + label + "=" + run];
      const ids = await docker(["ps", "-aq", ...filter]);
      if (ids) await docker(["rm", "-fv", ...ids.split("\n")]);
      assert.equal(await docker(["ps", "-aq", ...filter]), "");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
  return results;
}
