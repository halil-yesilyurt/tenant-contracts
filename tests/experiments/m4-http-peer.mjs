import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { request } from "playwright-core";
import { collectHttpObservations, compileContract } from "../../dist/index.js";

const modes = ["secure", "leak", "identity", "missing", "control"];
const authorization = "local-disposable-synthetic";

function workload(size) {
  const tenants = "abcdefgh".slice(0, size).split("");
  const actors = tenants.map((tenant) => ({ id: "actor-" + tenant, tenant, role: "member" }));
  const resources = tenants.map((tenant) => ({ id: "resource-" + tenant, tenant }));
  const rows = compileContract({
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
  return { actors, resources, rows };
}

async function withFixture(size, mode, work) {
  assert.ok(modes.includes(mode));
  const { actors, resources, rows } = workload(size);
  const run = randomUUID();
  const credentials = actors.map(({ id, tenant }) => ({ id, tenant, token: randomUUID() }));
  const inventory = resources.filter((item) => mode !== "missing" || item.tenant !== "b");
  const server = createServer((req, res) => {
    const actor = credentials.find((item) => req.headers.authorization === "Bearer " + item.token);
    if (!actor || (mode === "identity" && actor.tenant === "b")) {
      res.writeHead(401).end();
      return;
    }
    res.setHeader("x-fixture-actor", actor.id);
    res.setHeader("x-fixture-run", run);
    if (req.method !== "GET") {
      res.writeHead(405).end();
      return;
    }
    if (req.url === "/identity") {
      res.writeHead(200).end();
      return;
    }
    const row = inventory.find((item) => req.url === "/documents/" + item.id);
    if (!row) {
      res.writeHead(404).end();
      return;
    }
    if (
      (actor.tenant !== row.tenant && mode !== "leak") ||
      (mode === "control" && actor.tenant === "b")
    ) {
      res.writeHead(403).end();
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(row));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const config = {
    authorization,
    origin,
    run,
    actors: credentials,
    fixture: { origin, run, resources: inventory },
    endpoints: {
      identityPath: "/identity",
      resources: resources.map((item) => ({ id: item.id, path: "/documents/" + item.id })),
    },
    timeoutMs: 5000,
  };
  try {
    return await work(rows, config);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
    assert.equal(server.listening, false);
  }
}

// Independent, sequential Playwright producer for the fixed, trusted tiny-body
// fixture. Not a general hardened transport: Playwright buffers response bodies.
async function playwright(rows, config) {
  const contexts = new Map();
  const observations = [];
  const resources = new Map(config.fixture.resources.map((item) => [item.id, item.tenant]));
  const paths = new Map(config.endpoints.resources.map((item) => [item.id, item.path]));
  const ownActors = new Set();
  const ownResources = new Set();
  const identityFailure = {
    kind: "observed",
    access: null,
    identityVerified: false,
    fixtureVerified: true,
    positiveControlPassed: false,
  };
  try {
    for (const actor of config.actors) {
      contexts.set(
        actor.id,
        await request.newContext({
          baseURL: config.origin,
          extraHTTPHeaders: { authorization: "Bearer " + actor.token },
          timeout: config.timeoutMs,
        }),
      );
    }
    for (const row of rows) {
      let evidence = { kind: "error" };
      if (resources.get(row.resource) !== row.resourceTenant) {
        evidence = { kind: "missing-fixture" };
      } else {
        const context = contexts.get(row.actor);
        const get = (path) =>
          context.get(path, { maxRedirects: 0, maxRetries: 0, failOnStatusCode: false });
        const verified = (response) =>
          response.headers()["x-fixture-actor"] === row.actor &&
          response.headers()["x-fixture-run"] === config.run;
        try {
          const identity = await get(config.endpoints.identityPath);
          let identityVerified;
          try {
            identityVerified = identity.status() === 200 && verified(identity);
          } finally {
            await identity.dispose();
          }
          if (!identityVerified) {
            evidence = identityFailure;
          } else {
            const response = await get(paths.get(row.resource));
            try {
              if (response.status() === 401 || !verified(response)) {
                evidence = identityFailure;
              } else if (response.status() === 403 || response.status() === 200) {
                const access = response.status() === 403 ? "deny" : "allow";
                if (access === "allow") {
                  const body = await response.body();
                  assert.ok(body.length <= 16384);
                  assert.equal(response.headers()["content-type"], "application/json");
                  const actual = JSON.parse(body.toString("utf8"));
                  assert.equal(actual.id, row.resource);
                  assert.equal(actual.tenant, row.resourceTenant);
                }
                evidence = {
                  kind: "observed",
                  access,
                  identityVerified: true,
                  fixtureVerified: true,
                  positiveControlPassed: false,
                };
              }
            } finally {
              await response.dispose();
            }
          }
        } catch {
          evidence = { kind: "error" };
        }
      }
      observations.push({ caseId: row.id, layer: "http", evidence });
      if (
        row.expected === "allow" &&
        row.actorTenant === row.resourceTenant &&
        evidence.kind === "observed" &&
        evidence.access === "allow" &&
        evidence.identityVerified
      ) {
        ownActors.add(row.actor);
        ownResources.add(row.resource);
      }
    }
    for (const [index, observation] of observations.entries()) {
      if (observation.evidence.kind === "observed") {
        const row = rows[index];
        observation.evidence = {
          ...observation.evidence,
          positiveControlPassed: ownActors.has(row.actor) && ownResources.has(row.resource),
        };
      }
    }
    return observations;
  } finally {
    const cleanup = await Promise.allSettled(
      [...contexts.values()].map((context) => context.dispose()),
    );
    assert.ok(cleanup.every((result) => result.status === "fulfilled"));
  }
}

async function compare(rows, config, first) {
  const methods = {
    candidate: () => collectHttpObservations(rows, config, { concurrency: 1 }),
    playwright: () => playwright(rows, config),
  };
  const metrics = {};
  let reference;
  for (const method of [first, first === "candidate" ? "playwright" : "candidate"]) {
    const start = performance.now();
    const facts = await methods[method]();
    metrics[method + "Ms"] = performance.now() - start;
    if (reference) assert.deepEqual(facts, reference);
    reference = facts;
  }
  assert.equal(reference.length, rows.length);
  return { first, ...metrics, facts: reference };
}

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const middle = Math.floor(sorted.length / 2);
  return {
    n: values.length,
    medianMs: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
    varianceMs2: values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
  };
}

const workloads = [];
for (const size of [2, 4, 8]) {
  const result = await withFixture(size, "secure", async (rows, config) => {
    const samples = [];
    for (let index = 0; index < 10; index += 1) {
      const { facts, ...sample } = await compare(
        rows,
        config,
        index % 2 === 0 ? "candidate" : "playwright",
      );
      assert.ok(
        facts.every((item, i) => {
          const evidence = item.evidence;
          return (
            evidence.kind === "observed" &&
            evidence.access === rows[i].expected &&
            evidence.identityVerified &&
            evidence.fixtureVerified &&
            evidence.positiveControlPassed
          );
        }),
      );
      samples.push(sample);
    }
    return {
      cases: rows.length,
      requestsPerMethod: rows.length * 2,
      firstPairs: samples.slice(0, 2),
      warmPairs: samples.slice(2),
      candidate: stats(samples.slice(2).map((sample) => sample.candidateMs)),
      playwright: stats(samples.slice(2).map((sample) => sample.playwrightMs)),
    };
  });
  workloads.push(result);
}
for (const mode of modes.slice(1)) {
  await withFixture(2, mode, async (rows, config) => {
    const { facts } = await compare(rows, config, "playwright");
    const cross = facts.find((item) => item.caseId === "a-b").evidence;
    const own = facts.find((item) => item.caseId === "b-b").evidence;
    if (mode === "leak") assert.equal(cross.access, "allow");
    if (mode === "identity") assert.equal(own.identityVerified, false);
    if (mode === "missing") assert.equal(cross.kind, "missing-fixture");
    if (mode === "control") assert.equal(cross.positiveControlPassed, false);
  });
}
process.stdout.write(
  "M4_HTTP_PEER " +
    JSON.stringify({
      schemaVersion: 1,
      node: process.version,
      scope:
        "Sequential HTTP collection, fixed trusted loopback tiny bodies, equal facts, no DB or general security ranking",
      workloads,
      exactObservationParity: true,
      faultModes: modes.slice(1),
      cleanup: "verified",
    }) +
    "\n",
);
