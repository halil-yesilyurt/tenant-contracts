import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import test from "node:test";
import { request } from "playwright-core";
import { classifyEvidence, validateContract } from "../../dist/contract.js";
import { reportEvidence } from "../../dist/evidence-report.js";
import { summarizeRun } from "../../dist/run-summary.js";
import { pgrlsObservations } from "./pgrls-producer.mjs";

const cases = validateContract([
  {
    id: "a-own",
    actor: "a",
    actorTenant: "a",
    resource: "ra",
    resourceTenant: "a",
    action: "read",
    expected: "allow",
  },
  {
    id: "a-cross",
    actor: "a",
    actorTenant: "a",
    resource: "rb",
    resourceTenant: "b",
    action: "read",
    expected: "deny",
  },
  {
    id: "b-own",
    actor: "b",
    actorTenant: "b",
    resource: "rb",
    resourceTenant: "b",
    action: "read",
    expected: "allow",
  },
  {
    id: "b-cross",
    actor: "b",
    actorTenant: "b",
    resource: "ra",
    resourceTenant: "a",
    action: "read",
    expected: "deny",
  },
]);

// An independent HTTP assertion producer: Playwright APIRequestContext against a
// loopback service. No M2 adapter or prototype classification for raw facts.
async function httpObservations(fault) {
  const marker = randomUUID();
  const tokens = new Map(["a", "b"].map((actor) => [actor, randomUUID()]));
  const resources = new Map(
    fault === "missing"
      ? [["ra", "a"]]
      : [
          ["ra", "a"],
          ["rb", "b"],
        ],
  );
  const server = createServer((request, response) => {
    const actor = [...tokens].find(
      ([, token]) => request.headers.authorization === "Bearer " + token,
    )?.[0];
    if (!actor || request.method !== "GET") {
      response.writeHead(401).end();
      return;
    }
    response.setHeader("x-run", marker);
    response.setHeader("x-actor", fault === "identity" && actor === "b" ? "a" : actor);
    if (request.url === "/identity") {
      response.writeHead(200).end();
      return;
    }
    const resource = request.url.slice(1);
    const tenant = resources.get(resource);
    if (!tenant) {
      response.writeHead(404).end();
      return;
    }
    const allow =
      (fault === "http" || actor === tenant) &&
      !(fault === "control" && actor === "b" && resource === "rb");
    if (!allow) {
      response.writeHead(403).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ id: resource, tenant }));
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
  const observations = new Map();
  const contexts = new Map();
  try {
    for (const actor of ["a", "b"]) {
      contexts.set(
        actor,
        await request.newContext({
          baseURL: base,
          extraHTTPHeaders: { authorization: "Bearer " + tokens.get(actor) },
          timeout: 3000,
        }),
      );
    }
    if (fault === "transport") await close();
    for (const item of cases) {
      if (resources.get(item.resource) !== item.resourceTenant) {
        observations.set(item.id, { kind: "missing-fixture" });
        continue;
      }
      let identity;
      let response;
      try {
        const context = contexts.get(item.actor);
        const options = { maxRedirects: 0, maxRetries: 0, failOnStatusCode: false };
        identity = await context.get("/identity", options);
        response = await context.get("/" + item.resource, options);
      } catch {
        observations.set(item.id, { kind: "error" });
        continue;
      }
      const verified = (value) =>
        value.headers()["x-run"] === marker && value.headers()["x-actor"] === item.actor;
      const identityVerified =
        identity.status() === 200 && verified(identity) && verified(response);
      if (!identityVerified) {
        await response.dispose();
        observations.set(item.id, {
          kind: "observed",
          identityVerified: false,
          fixtureVerified: true,
          access: null,
        });
        continue;
      }
      let access;
      if (response.status() === 403) {
        await response.dispose();
        access = "deny";
      } else if (response.status() === 200) {
        assert.deepEqual(await response.json(), { id: item.resource, tenant: item.resourceTenant });
        access = "allow";
      } else {
        await response.dispose();
        observations.set(item.id, { kind: "error" });
        continue;
      }
      // Check actual access independently of candidate classification.
      const violated =
        (fault === "http" && item.actorTenant !== item.resourceTenant) ||
        (fault === "control" && item.id === "b-own");
      assert.equal(access === item.expected, !violated);
      observations.set(item.id, {
        kind: "observed",
        access,
        identityVerified,
        fixtureVerified: true,
      });
    }
  } finally {
    try {
      const disposed = await Promise.allSettled(
        [...contexts.values()].map((context) => context.dispose()),
      );
      assert.ok(disposed.every((item) => item.status === "fulfilled"));
    } finally {
      await close();
    }
  }
  return observations;
}

function classify(layer, raw) {
  assert.equal(raw.size, cases.length);
  const positive = cases.filter((item) => {
    const value = raw.get(item.id);
    return (
      item.expected === "allow" &&
      value.kind === "observed" &&
      value.identityVerified &&
      value.fixtureVerified &&
      value.access === "allow"
    );
  });
  return cases.map((item) =>
    classifyEvidence(item, layer, {
      ...raw.get(item.id),
      positiveControlPassed:
        positive.some((control) => control.actor === item.actor) &&
        positive.some((control) => control.resource === item.resource),
    }),
  );
}

test(
  "pgrls-test and Playwright actual producer observations retain verified evidence semantics",
  { timeout: 240000 },
  async () => {
    const secureSql = await pgrlsObservations("none");
    const faultySql = await pgrlsObservations("postgres");
    const missingSql = await pgrlsObservations("missing");
    const controlSql = await pgrlsObservations("control");
    const wrongIdentitySql = await pgrlsObservations("identity");
    const executionErrorSql = await pgrlsObservations("execution");
    const secureHttp = await httpObservations("none");
    for (const [raw, reason] of [
      [wrongIdentitySql, "identity-unverified"],
      [executionErrorSql, "adapter-error"],
    ]) {
      const affected = classify("postgres", raw).filter((row) => row.caseId.startsWith("b-"));
      assert.equal(affected.length, 2);
      assert.ok(
        affected.every(
          (row) => row.status === "ERROR" && row.reason === reason && row.observed === null,
        ),
      );
    }
    const scenarios = [
      [secureSql, secureHttp, "PASS", []],
      [faultySql, secureHttp, "FAIL", ["a-cross:postgres", "b-cross:postgres"]],
      [secureSql, await httpObservations("http"), "FAIL", ["a-cross:http", "b-cross:http"]],
      [missingSql, await httpObservations("missing"), "INCONCLUSIVE", []],
      [controlSql, await httpObservations("control"), "FAIL", ["b-own:postgres", "b-own:http"]],
      [secureSql, await httpObservations("identity"), "ERROR", []],
      [secureSql, await httpObservations("transport"), "ERROR", []],
      [wrongIdentitySql, secureHttp, "ERROR", []],
      [executionErrorSql, secureHttp, "ERROR", []],
    ];
    for (const [sql, http, status, expectedFailures] of scenarios) {
      const rows = [...classify("postgres", sql), ...classify("http", http)];
      assert.equal(
        summarizeRun(
          rows.map((row) => row.status),
          "succeeded",
        ).status,
        status,
      );
      assert.equal(reportEvidence(cases, rows).length, 4);
      assert.deepEqual(
        rows
          .filter((row) => row.status === "FAIL")
          .map((row) => row.caseId + ":" + row.layer)
          .sort(),
        [...expectedFailures].sort(),
      );
      assert.ok(
        rows
          .filter((row) => row.status === "ERROR" || row.status === "INCONCLUSIVE")
          .every((row) => row.observed === null),
      );
      assert.throws(() => reportEvidence(cases, rows.slice(1)));
      assert.throws(() => reportEvidence(cases, [...rows.slice(1), rows[1]]));
      assert.equal(
        summarizeRun(
          rows.map((row) => row.status),
          "not-verified",
        ).status,
        "ERROR",
      );
    }
  },
);
