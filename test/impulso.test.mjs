import test from "node:test";
import assert from "node:assert/strict";
import { melhorSequencia, mensagemConclusao, mensagemPainel, minutosAteFimDoDia, porDia, rotuloRestante, semana, sequencia } from "../public/js/lib/impulso.js";

// 2026-12-12 é sábado; a semana começa na segunda (2026-12-07)
const HOJE = "2026-12-12";

test("porDia junta 'última vez' das tarefas com o registro local (vale o maior)", () => {
  const m = porDia([{ ultima: "2026-12-12" }, { ultima: "2026-12-12" }, { ultima: "2026-12-11" }], { "2026-12-11": 3, "2026-12-10": 1 });
  assert.deepEqual(m, { "2026-12-12": 2, "2026-12-11": 3, "2026-12-10": 1 });
});

test("sequência: hoje feito conta hoje; sem hoje, conta até ontem e fica em risco", () => {
  const m = { "2026-12-12": 1, "2026-12-11": 2, "2026-12-10": 1, "2026-12-08": 4 };
  assert.deepEqual(sequencia(m, HOJE), { n: 3, feitoHoje: true, emRisco: false });
  delete m["2026-12-12"];
  assert.deepEqual(sequencia(m, HOJE), { n: 2, feitoHoje: false, emRisco: true });
  assert.deepEqual(sequencia({}, HOJE), { n: 0, feitoHoje: false, emRisco: false });
  assert.deepEqual(sequencia({ "2026-12-09": 1 }, HOJE), { n: 0, feitoHoje: false, emRisco: false }); // quebrou ontem
});

test("melhorSequencia acha o maior trecho de dias seguidos", () => {
  assert.equal(melhorSequencia({ "2026-12-01": 1, "2026-12-02": 1, "2026-12-03": 1, "2026-12-05": 1, "2026-12-06": 1 }), 3);
  assert.equal(melhorSequencia({}), 0);
});

test("semana compara com a anterior no mesmo ponto (segunda a domingo)", () => {
  // atual: seg 07..sáb 12; anterior: seg 30/11..sáb 05/12
  const m = { "2026-12-07": 2, "2026-12-09": 3, "2026-12-12": 1, "2026-11-30": 1, "2026-12-02": 2, "2026-12-06": 5 };
  const s = semana(m, HOJE);
  assert.equal(s.atual, 6);
  assert.equal(s.anteriorAteAqui, 3); // domingo 06/12 ainda não conta: hoje é sábado
  assert.equal(s.anteriorTotal, 8);
  assert.equal(s.delta, 3);
  assert.equal(s.dias.length, 7);
  assert.equal(s.dias[5].hoje, true);
  assert.equal(s.dias[6].futuro, true);
});

test("fim do dia e rótulos", () => {
  const min = minutosAteFimDoDia(new Date("2026-12-12T23:00:00Z")); // 20:00 em São Paulo
  assert.equal(min, 240);
  assert.equal(rotuloRestante(240), "4h");
  assert.equal(rotuloRestante(325), "5h25");
  assert.equal(rotuloRestante(40), "40 min");
});

test("mensagens: risco, primeira do dia, marco, dia fechado", () => {
  const risco = { n: 12, feitoHoje: false, emRisco: true };
  assert.match(mensagemPainel({ seq: risco, feitas: 0, total: 5, restante: "4h" }), /12 dias seguidos.*4h/);
  const ok = { n: 7, feitoHoje: true, emRisco: false };
  assert.match(mensagemPainel({ seq: ok, feitas: 2, total: 5, restante: "4h" }), /Faltam 3 tarefas/);
  assert.match(mensagemConclusao({ seq: ok, feitas: 1, total: 5, sem: null }), /Marco alcançado/);
  assert.match(mensagemConclusao({ seq: { n: 4, feitoHoje: true, emRisco: false }, feitas: 1, total: 5, sem: null }), /Sequência garantida: 4 dias seguidos/);
  assert.match(mensagemConclusao({ seq: ok, feitas: 5, total: 5, sem: null }), /Dia fechado/);
});
