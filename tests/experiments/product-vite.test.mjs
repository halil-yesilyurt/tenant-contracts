import { expect, test } from "vitest";
import { pgTapObservations } from "./pgtap-producer.mjs";
import { cases, checkProduct } from "./product-bridge.mjs";
import { productHttp } from "./product-http.mjs";

async function client(base, path, headers) {
  const response = await globalThis.fetch(base + path, {
    headers,
    redirect: "error",
    signal: globalThis.AbortSignal.timeout(3000),
  });
  try {
    return {
      status: response.status,
      actor: response.headers.get("x-actor"),
      run: response.headers.get("x-run"),
      body: response.status === 200 && path !== "/identity" ? await response.json() : null,
    };
  } finally {
    if (!response.bodyUsed) await response.body?.cancel();
  }
}

test("M3 product API accepts real pgTAP and Vitest producer facts", async () => {
  const sql = await pgTapObservations("none", cases);
  const http = await productHttp(client);
  expect(checkProduct(sql, http, "PASS").summary.counts.PASS).toBe(8);
  const faulty = await pgTapObservations("postgres", cases);
  const leak = checkProduct(faulty, http, "FAIL");
  expect(leak.cases.filter((row) => row.accessDisagreement)).toHaveLength(2);
  expect(
    checkProduct(sql, await productHttp(client, "identity"), "ERROR").summary.counts.ERROR,
  ).toBe(2);
}, 120000);
