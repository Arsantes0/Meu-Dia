// A1 · Invariante: registro central das chaves de localStorage/sessionStorage (congeladas).
// Renomear ou remover chave abandona dados já salvos nos aparelhos; chave nova precisa ser registrada de propósito:
//   npm run catalogar   → regrava test/fixtures/chaves-localstorage.json (revise o diff antes de commitar)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { RAIZ, varrerChaves } from "./_util/varredura.mjs";

const congelado = JSON.parse(readFileSync(resolve(RAIZ, "test/fixtures/chaves-localstorage.json"), "utf8"));
const atual = varrerChaves();

test("chaves: nenhuma chave registrada sumiu ou foi renomeada", () => {
  const sumiram = Object.keys(congelado.chaves).filter((k) => !(k in atual.chaves));
  assert.deepEqual(sumiram, [], "chave(s) saíram do código — dados antigos ficariam órfãos");
});

test("chaves: nenhuma chave nova fora do registro", () => {
  const novas = Object.keys(atual.chaves).filter((k) => !(k in congelado.chaves));
  assert.deepEqual(novas, [], "chave(s) nova(s): rode `npm run catalogar` e revise o diff");
});

test("chaves: o conjunto de arquivos que usa cada chave só muda de propósito", () => {
  for (const k of Object.keys(congelado.chaves)) assert.deepEqual(atual.chaves[k], congelado.chaves[k], k);
});

test("chaves: usos dinâmicos (não resolvidos estaticamente) estão catalogados", () => {
  assert.deepEqual(atual.dinamicas, congelado.dinamicas);
});

test("chaves: sem espaços/barras e com prefixo de área ou preferência", () => {
  for (const k of Object.keys(atual.chaves)) assert.match(k.replace(/^(local|sessao):/, ""), /^[a-z0-9_]+\*?$/, k);
});
