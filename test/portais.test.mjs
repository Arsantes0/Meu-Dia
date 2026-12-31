import test from "node:test";
import assert from "node:assert/strict";
import { agir, avaliar, gerar, nivel } from "../public/js/lib/portais.js";
import { limpaConfig } from "../src/configuracao.js";

const e = (...l) => ({ l });
const p = (i, a, d, m, x = {}) => ({ i, a, d, m, ...x });

test("prêmio, multa proporcional, soma por área e dia aberto", () => {
  const r = avaliar(e(p("1", "Estudo", "2026-12-28", 120), p("2", "Estudo", "2026-12-28", 60), p("3", "Leitura", "2026-12-30", 60)), { "2026-12-28": { Estudo: 150 } }, "2026-12-30", "2026-12-01");
  assert.equal(r.min, 60 - 15);
  assert.equal(r.xp, 150);
});
test("Tela, fuga e teto semanal", () => {
  const r = avaliar(e(p("1", "Tela", "2026-12-28", 120, { v: 40 }), p("2", "Estudo", "2026-12-28", 600), p("3", "Leitura", "2026-12-29", 60, { f: 1 })), { "2026-12-28": { Tela: 180 } }, "2026-12-29", "2026-12-01");
  assert.equal(r.min, -300);
});
test("Sistema abre de hoje em diante, uma vez por semana, respeitando folga", () => {
  const a = gerar({}, {}, "2026-12-28");
  assert.equal(a.l.length, 8); // reino em 50 = Sombras
  assert.equal(gerar(a, {}, "2026-12-30"), a);
  const folga = [0, 0, 0, 0, 0, 0, 0];
  assert.equal(gerar({}, { dias: { Estudo: folga, Leitura: folga, "Atividade física": folga, Tela: folga } }, "2026-12-28").l.length, 0);
});
test("cancelar no dia é fuga; remarcar só uma vez; níveis", () => {
  const base = e(p("1", "Estudo", "2026-12-30", 60), p("2", "Estudo", "2026-12-31", 60));
  assert.equal(agir(base, { acao: "cancelar", id: "1" }, {}, "2026-12-30").l[0].f, 1);
  const r = agir(base, { acao: "remarcar", id: "2", d: "2027-01-01" }, {}, "2026-12-30");
  assert.throws(() => agir(r, { acao: "remarcar", id: "2", d: "2027-01-02" }, {}, "2026-12-30"));
  assert.deepEqual(nivel(330), { n: 3, resta: 80, pede: 200 });
});
test("a configuração preserva os portais", () => {
  assert.deepEqual(limpaConfig({ portais: { q: 3, l: [] } }).portais, { q: 3, l: [] });
});

test("estabilidade define quantidade, elite e invasão", () => {
  assert.equal(gerar({}, {}, "2027-01-04", 70).l.length, 7);
  const elite = gerar({}, {}, "2027-01-04", 90).l;
  assert.equal(elite.filter((x) => x.o).length, 1);
  assert.equal(elite.length, 7);
  const crise = gerar({}, {}, "2027-01-04", 10).l;
  assert.equal(crise.length, 10);
  assert.throws(() => agir({ l: crise }, { acao: "cancelar", id: crise.find((x) => x.inv).i }, {}, "2027-01-04"));
});
test("reino reage, semana sem vitória desgasta e o nível cai fora da janela", () => {
  const um = e(p("1", "Estudo", "2026-10-05", 120));
  const venceu = avaliar(um, { "2026-10-05": { Estudo: 120 } }, "2026-10-06", "2026-01-01");
  assert.equal(venceu.reino.Saber, 56);
  assert.equal(venceu.xp, 120);
  const depois = avaliar(um, { "2026-10-05": { Estudo: 120 } }, "2026-12-30", "2026-01-01");
  assert.equal(depois.xp, 0);
  assert.equal(depois.recorde, 2);
  const perdeu = avaliar(um, {}, "2026-10-12", "2026-01-01");
  assert.equal(perdeu.reino.Saber, 37);
  assert.equal(perdeu.reino.Defesa, 45);
});
test("Sistema também abre portal de Tela, com limite e valor", () => {
  const tela = gerar({}, { metas: { Tela: 180 } }, "2026-12-28").l.filter((x) => x.a === "Tela");
  assert.ok(tela.length >= 1);
  assert.ok(tela.every((x) => x.v === 30 && x.m >= 5));
});
