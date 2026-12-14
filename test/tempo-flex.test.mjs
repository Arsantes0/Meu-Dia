// Semana livre (meta flexível semanal) — regras puras do motor de metas do Tempo (item 5, Lote C).
import assert from "node:assert/strict";
import test from "node:test";

// Stubs mínimos antes de carregar os módulos (ls/localStorage/documento fora do escopo puro).
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.document = globalThis.document || {
  createElement: () => ({ style: { setProperty() {} }, dataset: {}, setAttribute() {}, appendChild() {}, addEventListener() {}, className: "", textContent: "" }),
  getElementById: () => null, querySelectorAll: () => [], querySelector: () => null, addEventListener() {},
  documentElement: { style: { setProperty() {}, removeProperty() {} } }, body: { appendChild() {}, classList: { contains: () => false } },
};

const { ehLivre, ehSemanal, minLivre, metaDia, saldoCat, seqInfo, taxa, cfgPayload } = await import("../public/js/tempo/metas.js");
const { S } = await import("../public/js/tempo/estado.js");

test("flags da semana livre", () => {
  S.freq = {}; S.semanas = { Estudo: 180 };
  assert.equal(ehLivre("Estudo"), true);
  assert.equal(ehSemanal("Estudo"), true);
  assert.equal(ehLivre("Leitura"), false);
  assert.equal(minLivre("Estudo"), 180);
});

test("metaDia ignora dias na semana livre", () => {
  S.freq = {}; S.diasMeta = {}; S.metas = { Estudo: 60 }; S.semanas = { Estudo: 180 };
  assert.equal(metaDia("Estudo", "2026-12-09"), 0); // sem exigência por dia
  S.semanas = {}; S.metas = { Leitura: 30 };
  assert.equal(metaDia("Leitura", "2026-12-09"), 30); // modo normal continua igual
});

test("saldoCat proporcional na semana livre", () => {
  const mp = { "2026-12-07": { Estudo: 60 }, "2026-12-08": { Estudo: 80 }, "2026-12-09": { Estudo: 70 } };
  S.freq = {}; S.semanas = { Estudo: 180 };
  const r = saldoCat(mp, "Estudo", "2026-12-07", "2026-12-13", "2026-12-01");
  assert.equal(r.feito, 210);
  assert.equal(r.meta, 180);
  assert.equal(r.saldo, 30);
  assert.equal(r.livre, true);
});

test("taxa conta semanas fechadas e ignora a corrente inacabada", () => {
  const feito = { "2026-12-07": { Estudo: 210 } }; // semana completa acima do alvo
  const pouco = { "2026-12-07": { Estudo: 50 } };  // semana completa abaixo do alvo
  S.freq = {}; S.semanas = { Estudo: 180 };
  const ok = taxa(feito, "Estudo", "2026-12-07", "2026-12-13", "2026-12-01", "2026-12-20");
  assert.deepEqual([ok.ok, ok.n, ok.pct], [1, 1, 100]);
  const ruim = taxa(pouco, "Estudo", "2026-12-07", "2026-12-13", "2026-12-01", "2026-12-20");
  assert.deepEqual([ruim.ok, ruim.n, ruim.pct], [0, 1, 28]); // 50 de 180 min = 28% (progresso conta, não vira 0%)
  const corrente = taxa(pouco, "Estudo", "2026-12-07", "2026-12-13", "2026-12-01", "2026-12-13");
  assert.equal(corrente.n, 0); // semana corrente ainda dá tempo: não entra na conta
});

test("seqInfo soma semanas seguidas atingidas", () => {
  const mp = {
    "2026-12-07": { Estudo: 210 }, "2026-12-08": { Estudo: 10 },
    "2026-12-14": { Estudo: 200 }, "2026-12-15": { Estudo: 10 },
    "2026-12-21": { Estudo: 50 }, // semana corrente, ainda dá tempo
  };
  S.freq = {}; S.semanas = { Estudo: 180 };
  const s = seqInfo(mp, "Estudo", "2026-12-07", "2026-12-23");
  assert.equal(s.atual, 2);
  assert.equal(s.un, "sem");
});

test("cfgPayload leva o campo semanas", () => {
  S.freq = {}; S.diasMeta = {}; S.periodo = {}; S.tol = 0;
  S.semanas = { Estudo: 180 };
  assert.deepEqual(cfgPayload().semanas, { Estudo: 180 });
  S.semanas = {};
  assert.deepEqual(cfgPayload().semanas, {}); // sem semana livre ativa: campo vazio (mas presente)
});

test("semana livre: taxa devolve minutos e progressoLivre mostra a semana em andamento", async () => {
  const { progressoLivre } = await import("../public/js/tempo/metas.js");
  S.freq = {}; S.semanas = { Atividade: 180 };
  const mp = { "2026-12-07": { Atividade: 100 }, "2026-12-09": { Atividade: 100 } };
  const fechada = taxa(mp, "Atividade", "2026-12-07", "2026-12-13", "2026-12-01", "2026-12-20");
  assert.deepEqual([fechada.ok, fechada.n, fechada.feito, fechada.alvo, fechada.livre], [1, 1, 200, 180, true]);
  // semana corrente sem bater o alvo: antes virava "—"; agora mostra o progresso
  const parcial = { "2026-12-08": { Atividade: 60 } };
  const p = progressoLivre(parcial, "Atividade", "2026-12-07", "2026-12-10");
  assert.deepEqual([p.feito, p.alvo, p.pct, p.andamento], [60, 180, 33, true]);
});

test("semana livre: quebras de sequência e minutos por semana (Análises)", async () => {
  const { quebrasSeq, minSemana } = await import("../public/js/tempo/metas.js");
  S.freq = {}; S.semanas = { Estudo: 180 };
  const mp = {
    "2026-11-23": { Estudo: 200 },            // semana 1: bateu
    "2026-11-30": { Estudo: 200 },            // semana 2: bateu
    "2026-12-07": { Estudo: 50 },             // semana 3: não bateu (quebra de 2)
    "2026-12-14": { Estudo: 10 },             // semana corrente (ainda dá tempo)
  };
  assert.equal(minSemana(mp, "Estudo", "2026-12-07", "2026-12-16"), 50);
  const q = quebrasSeq(mp, "Estudo", "2026-11-23", "2026-12-16");
  assert.equal(q.length, 1);
  assert.deepEqual([q[0].perdida, q[0].v, q[0].m, q[0].livre], [2, 50, 180, true]);
});
