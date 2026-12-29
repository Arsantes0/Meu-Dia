import test from "node:test";
import assert from "node:assert/strict";
import { etagDe } from "../src/util.js";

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
