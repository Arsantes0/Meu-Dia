import test from "node:test";
import assert from "node:assert/strict";

// o módulo do Tempo lê o estado salvo no aparelho: um localStorage vazio basta para o teste
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { blocoImpulso } = await import("../public/js/tempo/impulso.js");

const hoje = "2026-12-12"; // sábado
const base = { hoje, d0: "2026-11-01", iniAtual: "2026-12-07" };
const cats = [
  { c: "Estudo", v: 20, m: 60, k: "andamento", seq: { atual: 5, max: 9, un: "d" } },
  { c: "Leitura", v: 30, m: 30, k: "ok", seq: { atual: 3, max: 3, un: "d" } },
  { c: "Atividade física", v: 0, m: 0, k: "andamento", seq: { atual: 2, max: 4, un: "sem" }, sem: { n: 3, mn: 30, bateu: false, cnt: 1, faltam: 2, rest: 2 } },
];

test("lista só as sequências que ainda dependem de hoje", () => {
  const html = blocoImpulso({ ...base, cats, mp: {} });
  assert.match(html, /Estudo <span class="it-n">5 d<\/span>.*faltam 40 min hoje/);
  assert.match(html, /Atividade física <span class="it-n">2 sem<\/span>.*faltam 2 vezes/);
  assert.doesNotMatch(html, /Leitura/); // meta de hoje já batida
});

test("compara a semana com a anterior no mesmo ponto da semana", () => {
  const mp = { "2026-12-07": { Estudo: 60 }, "2026-12-12": { Estudo: 20 }, "2026-11-30": { Estudo: 30 }, "2026-12-01": { Estudo: 30 } };
  const html = blocoImpulso({ ...base, cats: [], mp });
  assert.match(html, /Produtivo na semana <b>1h20<\/b> · semana passada até aqui <b>1h00<\/b>/);
  assert.match(html, /it-delta sobe/);
});

test("sem nada a mostrar, não desenha nada; sem dados da semana passada na janela, não compara", () => {
  assert.equal(blocoImpulso({ ...base, cats: [], mp: {} }), "");
  const html = blocoImpulso({ ...base, d0: "2026-12-07", cats: [], mp: { "2026-12-08": { Estudo: 30 } } });
  assert.equal(html, "");
});
