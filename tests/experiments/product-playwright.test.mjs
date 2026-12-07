import assert from "node:assert/strict";
import test from "node:test";
import { request } from "playwright-core";
import { pgrlsObservations } from "./pgrls-producer.mjs";
import { checkProduct } from "./product-bridge.mjs";
import { productHttp } from "./product-http.mjs";

async function client(base, path, headers) {
  const context = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: headers,
    timeout: 3000,
  });
  try {
    const response = await context.get(path, {
      maxRedirects: 0,
      maxRetries: 0,
      failOnStatusCode: false,
    });
    try {
      return {
        status: response.status(),
        actor: response.headers()["x-actor"],
        run: response.headers()["x-run"],
        body: response.status() === 200 && path !== "/identity" ? await response.json() : null,
      };
    } finally {
      await response.dispose();
    }
  } finally {
    await context.dispose();
  }
}

test(
  "M3 product API accepts real pgrls-test and Playwright API facts",
  { timeout: 120000 },
  async () => {
    const sql = await pgrlsObservations("none");
    const http = await productHttp(client);
    assert.equal(checkProduct(sql, http, "PASS").summary.counts.PASS, 8);
    const faulty = await pgrlsObservations("postgres");
    assert.equal(checkProduct(faulty, http, "FAIL").summary.counts.FAIL, 2);
    const leak = checkProduct(sql, await productHttp(client, "leak"), "FAIL");
    assert.equal(leak.cases.filter((row) => row.accessDisagreement).length, 2);
    assert.equal(checkProduct(sql, http, "ERROR", "failed").summary.cleanup, "failed");
  },
);
