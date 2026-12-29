import test from "node:test";
import assert from "node:assert/strict";
import { etagDe } from "../src/util.js";

// WebCrypto só virou global no Node 19; onde o runner ainda é Node 18 é preciso trazê-lo da
// biblioteca padrão antes de calcular o digest (mesmo padrão já usado no v123.test.mjs).
if (!globalThis.crypto) {
  const { webcrypto } = await import("node:crypto");
  globalThis.crypto = webcrypto;
}

test("etagDe gera ETag determinística no formato \"hexadecimal\"", async () => {
  const e1 = await etagDe("{\"a\":1}");
  const e2 = await etagDe("{\"a\":1}");
  const e3 = await etagDe("{\"a\":2}");
  assert.match(e1, /^"[0-9a-f]{24}"$/);
  assert.equal(e1, e2, "mesmo conteúdo => mesmo ETag");
  assert.notEqual(e1, e3, "conteúdo diferente => ETag diferente");
});

test("etagDe distingue entrada vazia e não vazia", async () => {
  const vazio = await etagDe("");
  const outro = await etagDe("x");
  assert.notEqual(vazio, outro);
});
