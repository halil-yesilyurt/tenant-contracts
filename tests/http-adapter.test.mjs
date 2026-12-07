import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { collectHttpObservations, defineContract } from "../dist/index.js";

const a = {
  id: "own-a",
  actor: "a",
  actorTenant: "a",
  resource: "doc-a",
  resourceTenant: "a",
  action: "read",
  expected: "allow",
};
const b = {
  ...a,
  id: "own-b",
  actor: "b",
  actorTenant: "b",
  resource: "doc-b",
  resourceTenant: "b",
};
const cross = { ...a, id: "cross", resource: "doc-b", resourceTenant: "b", expected: "deny" };
const contract = defineContract([a, b, cross]);

async function fixture(mode, operation) {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push([request.method, request.url]);
    const actor = request.headers.authorization === "Bearer token-a" ? "a" : "b";
    response.setHeader("x-fixture-actor", actor);
    response.setHeader("x-fixture-run", "run-test");
    if (request.url === "/v1/whoami") {
      response.writeHead(200).end();
      return;
    }
    const resource = request.url.slice("/v1/items/".length);
    const tenant = resource.slice(-1);
    if (actor === "a" && tenant === "b") {
      if (mode === "redirect") {
        response.writeHead(302, { location: "/unexpected" }).end();
        return;
      }
      if (mode === "wrong-identity") {
        response.setHeader("x-fixture-actor", "b");
      }
      if (mode === "timeout") {
        return;
      }
      if (mode === "missing") {
        response.writeHead(404).end();
        return;
      }
      if (mode === "authentication") {
        response.writeHead(401).end();
        return;
      }
      if (mode === "server-error") {
        response.writeHead(500).end("secret-marker");
        return;
      }
      if (!["leak", "oversized", "wrong-resource", "malformed"].includes(mode)) {
        response.writeHead(403).end();
        return;
      }
    }
    if (mode === "failed-control" && actor === "b") {
      response.writeHead(403).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    if (actor === "a" && tenant === "b") {
      if (mode === "oversized") {
        response.end(JSON.stringify({ id: resource, tenant, data: "x".repeat(17_000) }));
        return;
      }
      if (mode === "malformed") {
        response.end("{");
        return;
      }
      if (mode === "wrong-resource") {
        response.end(JSON.stringify({ id: "doc-a", tenant }));
        return;
      }
    }
    response.end(JSON.stringify({ id: resource, tenant }));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  try {
    await operation(
      {
        authorization: "local-disposable-synthetic",
        origin,
        run: "run-test",
        timeoutMs: mode === "timeout" ? 100 : 5000,
        actors: [
          { id: "a", tenant: "a", token: "token-a" },
          { id: "b", tenant: "b", token: "token-b" },
        ],
        endpoints: {
          identityPath: "/v1/whoami",
          resources: [
            { id: "doc-a", path: "/v1/items/doc-a" },
            { id: "doc-b", path: "/v1/items/doc-b" },
          ],
        },
        fixture: {
          origin,
          run: "run-test",
          resources: [
            { id: "doc-a", tenant: "a" },
            { id: "doc-b", tenant: "b" },
          ],
        },
      },
      requests,
    );
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
  }
}

function crossFact(observations) {
  return observations.find((item) => item.caseId === "cross").evidence;
}

test("local HTTP collector preserves verified denial and unexpected allow", async () => {
  for (const mode of ["secure", "leak"]) {
    await fixture(mode, async (config, requests) => {
      const result = await collectHttpObservations(contract, config);
      assert.equal(crossFact(result).access, mode === "secure" ? "deny" : "allow");
      assert.equal(crossFact(result).positiveControlPassed, true);
      assert.equal(requests.length, 6);
      assert.ok(requests.every(([method]) => method === "GET"));
      assert.ok(Object.isFrozen(result));
      assert.ok(result.every((item) => Object.isFrozen(item.evidence)));
      assert.ok(!JSON.stringify(result).includes("token-a"));
    });
  }
});

test("HTTP failures do not masquerade as access denials", async () => {
  for (const mode of [
    "redirect",
    "timeout",
    "missing",
    "server-error",
    "oversized",
    "wrong-resource",
    "malformed",
  ]) {
    await fixture(mode, async (config, requests) => {
      const result = await collectHttpObservations(contract, config);
      assert.deepEqual(crossFact(result), { kind: "error" });
      assert.ok(!requests.some(([, path]) => path === "/unexpected"));
      assert.ok(!JSON.stringify(result).includes("secret-marker"));
    });
  }
});

test("HTTP authentication and identity mismatches have no verified access", async () => {
  for (const mode of ["authentication", "wrong-identity"]) {
    await fixture(mode, async (config) => {
      const result = await collectHttpObservations(contract, config);
      assert.equal(crossFact(result).identityVerified, false);
      assert.equal(crossFact(result).access, null);
    });
  }
});

test("missing independent fixture and failed positive control are not passes", async () => {
  await fixture("secure", async (config, requests) => {
    config.fixture.resources.pop();
    const result = await collectHttpObservations(contract, config);
    assert.deepEqual(crossFact(result), { kind: "missing-fixture" });
    assert.equal(requests.length, 2);
  });
  await fixture("failed-control", async (config) => {
    const result = await collectHttpObservations(contract, config);
    assert.equal(crossFact(result).positiveControlPassed, false);
  });
});

test("invalid target or actor mapping is rejected before any network request", async () => {
  await fixture("secure", async (config, requests) => {
    for (const patch of [
      { authorization: false },
      { origin: "https://example.invalid" },
      { origin: config.origin + "/path" },
      { run: "wrong-run" },
      { timeoutMs: 0 },
      { endpoints: { ...config.endpoints, identityPath: "//remote.example/identity" } },
      { endpoints: { ...config.endpoints, identityPath: "/v1/../identity" } },
      { endpoints: { ...config.endpoints, identityPath: "/v1/%2fidentity" } },
      { endpoints: { ...config.endpoints, resources: [] } },
      {
        endpoints: {
          ...config.endpoints,
          resources: [{ id: "doc-a", path: "/v1/whoami" }],
        },
      },
      { actors: [config.actors[0]] },
      { actors: [config.actors[0], { ...config.actors[1], token: "token-a" }] },
    ]) {
      await assert.rejects(collectHttpObservations(contract, { ...config, ...patch }), {
        message: "Invalid or unauthorized HTTP adapter configuration.",
      });
    }
    assert.equal(requests.length, 0);
  });
});
