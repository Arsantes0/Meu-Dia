import assert from "node:assert/strict";
import { test } from "node:test";

// WebCrypto só virou global no Node 19
if (!globalThis.crypto) {
  const { webcrypto } = await import("node:crypto");
  globalThis.crypto = webcrypto;
}
const guarda = new Map();
globalThis.localStorage = { getItem: (k) => guarda.get(k) ?? null, setItem: (k, v) => guarda.set(k, String(v)), removeItem: (k) => guarda.delete(k) };

const chaves = [];
globalThis.fetch = async (url, opts = {}) => {
  const k = opts.headers?.["X-Idempotencia-Key"];
  if (k) chaves.push(k);
  return new Response(JSON.stringify({ ok: true, dias: {} }), { status: 200, headers: { "Content-Type": "application/json" } });
};

const { criaApi } = await import("../public/js/lib/api.js");
const { chamar } = criaApi({ chaveUltimaGravacao: "t", aoSessaoExpirada: () => {} });

// o Worker devolve a resposta memorizada (24 h) quando a chave se repete
test("duas ações iguais e bem-sucedidas usam chaves diferentes", async () => {
  await chamar("/api/tarefas/concluir", { id: "a" });
  await chamar("/api/tarefas/concluir", { id: "a" });
  assert.equal(chaves.length, 2);
  assert.notEqual(chaves[0], chaves[1]);
});
