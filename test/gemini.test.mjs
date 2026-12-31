import test from "node:test";
import assert from "node:assert/strict";
import { pedir } from "../src/rotas/cronica.js";

test("modelo sobrecarregado: tenta o outro uma vez", async (t) => {
  t.mock.method(console, "warn", () => {});
  const urls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    urls.push(url);
    if (urls.length === 1) return new Response("{}", { status: 503 });
    return new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "ok" }] } }] }));
  });
  assert.equal(await pedir({ GEMINI_API_KEY: "k" }, "i", {}, { rapido: true }), "ok");
  assert.match(urls[0], /flash-lite/);
  assert.match(urls[1], /3\.8-flash:/);
});
