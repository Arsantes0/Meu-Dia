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
  assert.equal(r.min, -180);
});
test("Sistema abre de hoje em diante, uma vez por semana, respeitando folga", () => {
  const a = gerar({}, {}, "2026-12-28");
  assert.equal(a.l.length, 3);
  assert.equal(gerar(a, {}, "2026-12-30"), a);
  const folga = [0, 0, 0, 0, 0, 0, 0];
  assert.equal(gerar({}, { dias: { Estudo: folga, Leitura: folga, "Atividade física": folga } }, "2026-12-28").l.length, 0);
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
