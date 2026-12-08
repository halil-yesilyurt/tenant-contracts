import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { collectPostgresObservations, compileContract } from "../dist/index.js";
import { createFixture } from "../examples/local-fixture.mjs";
import { installExtension } from "../tests/experiments/pgtap-producer.mjs";

function workload(size) {
  const tenants = "abcdefgh".slice(0, size).split("");
  const actors = tenants.map((tenant) => ({ id: "actor-" + tenant, tenant, role: "member" }));
  const resources = tenants.map((tenant) => ({ id: "resource-" + tenant, tenant }));
  return compileContract({
    tenants,
    actors,
    resources,
    expectations: actors.flatMap((actor) =>
      resources.map((resource) => ({
        id: actor.tenant + "-" + resource.tenant,
        actor: actor.id,
        resource: resource.id,
        expected: actor.tenant === resource.tenant ? "allow" : "deny",
      })),
    ),
  }).cases;
}

const error = () => ({ kind: "error" });
const identityFailure = () => ({
  kind: "observed",
  access: null,
  identityVerified: false,
  fixtureVerified: true,
  positiveControlPassed: false,
});

// Fixed synthetic identifiers only. Independently written evidence SQL; share
// the verified transport so Docker checks/process cost is matched, not skipped.
// pgTAP bookkeeping runs separately from the read-only evidence transaction.
function peerScript(config, actor, rows) {
  assert.match(config.run, /^[a-f0-9-]{36}$/);
  assert.equal(config.database, "postgres");
  assert.match(actor.role, /^actor_[a-h]$/);
  assert.ok(rows.length > 0 && rows.length <= 8);
  for (const row of rows) {
    assert.equal(row.actor, actor.id);
    assert.match(row.id, /^[a-h]-[a-h]$/);
    assert.match(row.resource, /^resource-[a-h]$/);
    assert.ok(["allow", "deny"].includes(row.expected));
  }
  const role = actor.role;
  return [
    "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;",
    "SET LOCAL search_path = pg_catalog, public;",
    "SET LOCAL row_security = on;",
    "SET LOCAL statement_timeout = 10000;",
    "SET LOCAL lock_timeout = 1000;",
    "SET LOCAL idle_in_transaction_session_timeout = 10000;",
    "SELECT COALESCE((",
    "SELECT current_user = '" + role + "' AND session_user = '" + role + "'",
    "AND current_database() = 'postgres'",
    "AND current_setting('transaction_read_only') = 'on'",
    "AND current_setting('row_security') = 'on'",
    "AND NOT (r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication)",
    "AND NOT EXISTS (SELECT FROM pg_roles p WHERE",
    "(p.rolsuper OR p.rolbypassrls OR p.rolcreaterole OR p.rolcreatedb OR p.rolreplication)",
    "AND pg_has_role(current_user, p.oid, 'MEMBER'))",
    "AND c.relkind = 'r' AND c.relrowsecurity AND c.relforcerowsecurity",
    "AND NOT pg_has_role(current_user, c.relowner, 'MEMBER') AND row_security_active(c.oid)",
    "AND (SELECT count(*) = 1 AND min(run) = '" + config.run + "' FROM public.fixture_marker)",
    "FROM pg_roles r, pg_class c WHERE r.rolname = current_user",
    "AND c.oid = 'public.documents'::regclass), false) AS verified",
    "\\gset",
    "\\if :verified",
    ...rows.flatMap((row, index) => [
      "SELECT json_build_object('caseId', '" +
        row.id +
        "', 'rows', COALESCE(json_agg(row_to_json(v)), '[]'::json)) AS fact" +
        index,
      "FROM (SELECT id, tenant FROM public.documents WHERE id = '" +
        row.resource +
        "' LIMIT 2) v",
      "\\gset",
      "\\echo FACT :fact" + index,
    ]),
    "ROLLBACK;",
    // pgTAP creates temporary bookkeeping objects. No application data
    // is read or written in this assertion-only transaction.
    "BEGIN;",
    "SET LOCAL search_path = pg_catalog, public;",
    "SET LOCAL statement_timeout = 10000;",
    "SELECT public.plan(" + rows.length + ");",
    ...rows.map(
      (row, index) =>
        "SELECT public.ok((jsonb_array_length(:'fact" +
        index +
        "'::jsonb -> 'rows') = 1) = " +
        (row.expected === "allow" ? "true" : "false") +
        ", 'case-" +
        row.id +
        "');",
    ),
    "SELECT * FROM public.finish();",
    "ROLLBACK;",
    "\\else",
    "\\echo IDENTITY_FAILED",
    "ROLLBACK;",
    "\\endif",
    "",
  ].join("\n");
}

async function peerBatch(config, actor, rows) {
  const signal = globalThis.AbortSignal.timeout(config.timeoutMs);
  const result = await config.transport({
    container: config.container,
    run: config.run,
    database: config.database,
    role: actor.role,
    script: peerScript(config, actor, rows),
    signal,
  });
  assert.equal(signal.aborted, false);
  assert.equal(result.cleanupVerified, true);
  assert.equal(typeof result.output, "string");
  assert.ok(result.output.length <= 16384);
  const lines = result.output.split("\n");
  if (lines.length === 1 && lines[0] === "IDENTITY_FAILED") {
    return rows.map(identityFailure);
  }
  const facts = lines.filter((line) => line.startsWith("FACT "));
  const tap = lines.filter((line) => /^(?:not )?ok \d+ - case-[a-h]-[a-h]$/.test(line));
  assert.equal(facts.length, rows.length);
  assert.equal(tap.length, rows.length);
  assert.ok(lines.includes("1.." + rows.length));
  return rows.map((row, index) => {
    const fact = JSON.parse(facts[index].slice(5));
    assert.equal(fact.caseId, row.id);
    assert.ok(Array.isArray(fact.rows) && fact.rows.length <= 1);
    if (fact.rows.length) {
      assert.deepEqual(fact.rows[0], { id: row.resource, tenant: row.resourceTenant });
    }
    const access = fact.rows.length ? "allow" : "deny";
    const expectedTap = (access === row.expected ? "ok " : "not ok ") + (index + 1);
    assert.equal(tap[index], expectedTap + " - case-" + row.id);
    return {
      kind: "observed",
      access,
      identityVerified: true,
      fixtureVerified: true,
      positiveControlPassed: false,
    };
  });
}

async function peer(rows, config) {
  const inventory = new Map(config.fixture.resources.map((item) => [item.id, item.tenant]));
  const raw = rows.map(() => ({ kind: "missing-fixture" }));
  const batches = config.actors
    .map((actor) => ({
      actor,
      entries: rows
        .map((row, index) => ({ row, index }))
        .filter(
          ({ row }) =>
            row.actor === actor.id && inventory.get(row.resource) === row.resourceTenant,
        ),
    }))
    .filter(({ entries }) => entries.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const batch = batches[next++];
      if (!batch) return;
      let facts;
      try {
        facts = await peerBatch(
          config,
          batch.actor,
          batch.entries.map(({ row }) => row),
        );
      } catch {
        facts = batch.entries.map(error);
      }
      batch.entries.forEach(({ index }, offset) => {
        raw[index] = facts[offset];
      });
    }
  }
  await Promise.all([worker(), worker()]);
  const actors = new Set();
  const resources = new Set();
  rows.forEach((row, index) => {
    const fact = raw[index];
    if (
      row.expected === "allow" &&
      row.actorTenant === row.resourceTenant &&
      fact.kind === "observed" &&
      fact.access === "allow" &&
      fact.identityVerified
    ) {
      actors.add(row.actor);
      resources.add(row.resource);
    }
  });
  return rows.map((row, index) => ({
    caseId: row.id,
    layer: "postgres",
    evidence:
      raw[index].kind === "observed"
        ? {
            ...raw[index],
            positiveControlPassed: actors.has(row.actor) && resources.has(row.resource),
          }
        : raw[index],
  }));
}

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const mid = Math.floor(sorted.length / 2);
  return {
    n: values.length,
    medianMs: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
    varianceMs2: values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
  };
}

async function run(size, mode = "secure") {
  const rows = workload(size);
  const fixture = createFixture(mode, size);
  const directory = await mkdtemp(join(tmpdir(), "tenant-m4-pgtap-"));
  const samples = [];
  let setupMs, extensionSetupMs, cleanupMs, previous;
  const start = performance.now();
  try {
    const config = (await fixture.open(new globalThis.AbortController().signal)).postgres;
    setupMs = performance.now() - start;
    const setup = performance.now();
    await installExtension(config.container, config.run, directory);
    extensionSetupMs = performance.now() - setup;
    for (let index = 0; index < (mode === "secure" ? 8 : 2); index += 1) {
      const first = index % 2 === 0 ? "candidate" : "pgtap";
      const pair = { first };
      for (const method of [first, first === "candidate" ? "pgtap" : "candidate"]) {
        let sessions = 0;
        const counted = {
          ...config,
          transport(request) {
            sessions += 1;
            return config.transport(request);
          },
        };
        const cpu = process.cpuUsage();
        const rss = process.memoryUsage().rss;
        const began = performance.now();
        const observations =
          method === "candidate"
            ? await collectPostgresObservations(rows, counted, { concurrency: 2 })
            : await peer(rows, counted);
        pair[method + "Ms"] = performance.now() - began;
        const usage = process.cpuUsage(cpu);
        pair[method + "CpuUs"] = usage.user + usage.system;
        pair[method + "RssBefore"] = rss;
        pair[method + "RssAfter"] = process.memoryUsage().rss;
        pair[method + "Sessions"] = sessions;
        if (previous) assert.deepEqual(observations, previous);
        previous = observations;
      }
      assert.equal(pair.candidateSessions, pair.pgtapSessions);
      samples.push(pair);
    }
    assert.equal(previous.length, rows.length);
    if (mode === "secure") {
      for (const [index, item] of previous.entries()) {
        assert.equal(item.evidence.kind, "observed");
        assert.equal(item.evidence.access, rows[index].expected);
        assert.equal(item.evidence.identityVerified, true);
        assert.equal(item.evidence.positiveControlPassed, true);
      }
    } else if (mode === "database-regression") {
      assert.equal(previous.find((item) => item.caseId === "a-b").evidence.access, "allow");
    } else if (mode === "missing-resource") {
      assert.equal(previous.find((item) => item.caseId === "a-b").evidence.kind, "missing-fixture");
    } else {
      const target = previous.find((item) => item.caseId === "b-a").evidence;
      assert.equal(target.identityVerified, false);
      assert.equal(target.access, null);
    }
  } finally {
    const began = performance.now();
    try {
      assert.equal(await fixture.close(), true);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
    cleanupMs = performance.now() - began;
  }
  return {
    cases: rows.length,
    mode,
    setupMs,
    extensionSetupMs,
    cleanupMs,
    firstPairs: samples.slice(0, 2),
    warmPairs: samples.slice(2),
    summary:
      mode === "secure"
        ? {
            candidate: stats(samples.slice(2).map((pair) => pair.candidateMs)),
            pgtap: stats(samples.slice(2).map((pair) => pair.pgtapMs)),
          }
        : null,
    exactObservationParity: true,
  };
}

const result = {
  schemaVersion: 1,
  node: process.version,
  pgTap: "1.3.4",
  scope:
    "Independent pgTAP collector, common verified Docker transport, same read-only target facts, extra TAP assertion bookkeeping; not a standalone transport or framework ranking.",
  workloads: [],
  faultModes: [],
};
for (const size of [2, 4, 8]) result.workloads.push(await run(size));
for (const mode of ["database-regression", "missing-resource", "privileged-role", "wrong-run"]) {
  result.faultModes.push(await run(2, mode));
}
result.nodePeakRssKiB = process.resourceUsage().maxRSS;
process.stdout.write("M4_DB_PEER " + JSON.stringify(result) + "\n");
