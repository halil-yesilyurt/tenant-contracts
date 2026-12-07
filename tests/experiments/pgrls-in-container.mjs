import assert from "node:assert/strict";
import process from "node:process";
import { Client } from "pg";
import { PgrlsTestClient, PgrlsTestAssertionError, pgDriver } from "pgrls-test";

// This file executes only inside the verified disposable database container.
const [fault, marker] = process.argv.slice(2);
assert.ok(["none", "postgres", "missing", "control", "identity", "execution"].includes(fault));
assert.match(marker, /^[a-f0-9-]{36}$/);
const pg = new Client({
  host: "/var/run/postgresql",
  port: 5432,
  database: "postgres",
  user: "study_runner",
  connectionTimeoutMillis: 3000,
  statement_timeout: 3000,
  query_timeout: 5000,
});
await pg.connect();
const client = new PgrlsTestClient(pgDriver(pg));
const result = [];
try {
  for (const actor of ["a", "b"]) {
    const role = "actor_" + actor;
    for (const tenant of ["a", "b"]) {
      const id = actor + "-" + (actor === tenant ? "own" : "cross");
      const resource = "r" + tenant;
      const expected = actor === tenant;
      if (fault === "missing" && tenant === "b") {
        result.push([id, { kind: "missing-fixture" }]);
        continue;
      }
      if (fault === "execution" && actor === "b") {
        await assert.rejects(
          client.transaction(async () => {
            await client.asRole(role, { claims: { sub: actor } }, async () => {
              await client.fetchAll("SELECT * FROM nonexistent_interop_relation");
            });
          }),
          (error) => error.code === "42P01" || error.cause?.code === "42P01",
        );
        const [restored] = await client.fetchAll("SELECT current_user::text AS role");
        assert.equal(restored.role, "study_runner");
        result.push([id, { kind: "error" }]);
        continue;
      }
      const actualRole = fault === "identity" && actor === "b" ? "actor_a" : role;
      await client.transaction(async () => {
        await client.asRole(actualRole, { claims: { sub: actor } }, async () => {
          const [fact] = await client.fetchAll(`
            SELECT current_user::text AS role, session_user::text AS session,
              NOT (rolsuper OR rolbypassrls) AS ordinary,
              NOT pg_has_role(current_user, relowner, 'MEMBER') AS nonowner,
              NOT pg_has_role(session_user, relowner, 'MEMBER') AS session_nonowner,
              relrowsecurity AND relforcerowsecurity AS rls,
              (SELECT run FROM interop_marker) AS marker,
              current_database() AS db,
              current_setting('request.jwt.claims', true)::jsonb ->> 'sub' AS actor
            FROM pg_roles CROSS JOIN pg_class
            WHERE rolname=current_user AND pg_class.oid='public.interop_items'::regclass
          `);
          assert.ok(fact);
          const identityVerified =
            fact.role === role &&
            fact.session === "study_runner" &&
            fact.ordinary === true &&
            fact.nonowner === true &&
            fact.session_nonowner === true &&
            fact.rls === true &&
            fact.marker === marker &&
            fact.db === "postgres" &&
            fact.actor === actor;
          // Query is constructed exclusively from the closed synthetic IDs above.
          const query = "SELECT id, tenant FROM interop_items WHERE id = '" + resource + "'";
          const rows = await client.fetchAll(query);
          assert.ok(rows.length <= 1);
          if (rows.length) assert.deepEqual(rows[0], { id: resource, tenant });
          const actual = rows.length === 1;
          let matched = true;
          try {
            if (expected) await client.assertVisible(query);
            else await client.assertInvisible(query);
          } catch (error) {
            if (!(error instanceof PgrlsTestAssertionError)) throw error;
            matched = false;
          }
          assert.equal(matched, actual === expected);
          result.push([
            id,
            {
              kind: "observed",
              identityVerified,
              fixtureVerified: true,
              access: actual ? "allow" : "deny",
            },
          ]);
        });
      });
      const [restored] = await client.fetchAll("SELECT current_user::text AS role");
      assert.equal(restored.role, "study_runner");
    }
  }
} finally {
  try {
    await client.close();
  } finally {
    await pg.end();
  }
}
process.stdout.write(JSON.stringify(result));
