import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { cases } from "./product-bridge.mjs";

// Separate HTTP policy and explicit facts, using a real client supplied by
// the isolated runner. The fixture owns its listener and verifies teardown.
export async function productHttp(client, mode = "secure") {
  const run = randomUUID();
  const tokens = new Map(["a", "b"].map((actor) => [actor, randomUUID()]));
  const resources = new Map([
    ["ra", "a"],
    ["rb", "b"],
  ]);
  const server = createServer((request, response) => {
    const actor = [...tokens].find(
      ([, token]) => request.headers.authorization === "Bearer " + token,
    )?.[0];
    if (!actor || (mode === "identity" && actor === "b")) {
      response.writeHead(401).end();
      return;
    }
    response.setHeader("x-run", run);
    response.setHeader("x-actor", actor);
    if (request.method === "GET" && request.url === "/identity") {
      response.writeHead(200).end();
      return;
    }
    const id = request.url.slice(1);
    const tenant = resources.get(id);
    if (request.method !== "GET" || !tenant) {
      response.writeHead(404).end();
      return;
    }
    if (actor !== tenant && mode !== "leak") {
      response.writeHead(403).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ id, tenant }));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const output = new Map();
  try {
    for (const item of cases) {
      const headers = { authorization: "Bearer " + tokens.get(item.actor) };
      const identity = await client(base, "/identity", headers);
      const verified = (value) => value.actor === item.actor && value.run === run;
      if (identity.status !== 200 || !verified(identity)) {
        output.set(item.id, {
          kind: "observed",
          identityVerified: false,
          fixtureVerified: true,
          access: null,
        });
        continue;
      }
      const response = await client(base, "/" + item.resource, headers);
      if (!verified(response)) {
        output.set(item.id, { kind: "error" });
        continue;
      }
      if (response.status === 200) {
        assert.deepEqual(response.body, { id: item.resource, tenant: item.resourceTenant });
      }
      assert.ok(response.status === 200 || response.status === 403);
      output.set(item.id, {
        kind: "observed",
        identityVerified: true,
        fixtureVerified: resources.get(item.resource) === item.resourceTenant,
        access: response.status === 200 ? "allow" : "deny",
      });
    }
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
    assert.equal(server.listening, false);
  }
  return output;
}
