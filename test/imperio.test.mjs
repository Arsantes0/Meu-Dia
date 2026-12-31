import test from "node:test";
import assert from "node:assert/strict";
import { avancar, calendario, crescer, limpaImperio } from "../public/js/lib/imperio.js";
import { somaDias } from "../public/js/lib/datas.js";
import { avaliar } from "../public/js/lib/portais.js";

const DESDE = "2026-01-01";
const crise = { Saber: 10, Cultura: 10, Defesa: 10, Ordem: 10 };

test("crise seguida zera a população em 11 meses", () => {
  const pops = [1000];
  while (pops.at(-1) > 0 && pops.length < 30) pops.push(crescer(pops.at(-1), 20));
  assert.equal(pops.length - 1, 11);
  assert.deepEqual([pops[2], pops[4], pops[8]], [715, 485, 146]);
});
test("Mês 1 começa na semana atual, sem contar o passado", () => {
  const i = avancar({ l: [] }, {}, "2026-12-30", DESDE);
  assert.deepEqual([i.prox, i.mes, i.pop, i.tes], ["2026-12-28", 0, 1000, 0]);
});
test("cada semana encerrada é um mês, com tesouro e sem repetir", () => {
  const e = { l: [{ i: "a", a: "Estudo", d: "2026-12-29", m: 60 }] };
  e.imp = avancar(e, {}, "2026-12-29", DESDE);
  const mp = { "2026-12-29": { Estudo: 60 } };
  e.imp = avancar(e, mp, "2027-01-04", DESDE);
  assert.deepEqual([e.imp.mes, e.imp.pop, e.imp.tes], [1, 1015, 60]);
  assert.deepEqual(avancar(e, mp, "2027-01-10", DESDE), e.imp);
});
test("semana pausada não passa o tempo", () => {
  const e = { l: [], pausas: [["2027-01-01", null]] };
  e.imp = avancar(e, {}, "2027-01-04", DESDE);
  e.imp = avancar(e, {}, "2027-01-25", DESDE);
  assert.equal(e.imp.mes, 0);
});
test("construção depois de 4 meses com o indicador em 70", () => {
  const e = { l: [], arq: { ate: "2026-12-27", reino: { Saber: 75, Cultura: 50, Defesa: 50, Ordem: 50 } } };
  e.imp = avancar(e, { "2026-12-28": { Leitura: 10 } }, "2027-01-04", DESDE);
  const mp = Object.fromEntries(["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"].map((d) => [d, { Leitura: 10 }]));
  e.imp = avancar(e, mp, "2027-02-01", DESDE);
  assert.deepEqual([e.imp.mes, e.imp.obras], [4, ["Escola"]]);
});
test("população zero: novo reino, ruínas, recorde e indicadores em 50", () => {
  const e = { l: [], arq: { ate: "2026-12-27", reino: crise } };
  e.imp = { ...avancar(e, {}, "2027-01-04", DESDE), pop: 40, tes: 900, rec: 900, obras: ["Muralha"] };
  e.imp = avancar(e, {}, "2027-01-11", DESDE);
  assert.deepEqual([e.imp.mes, e.imp.pop, e.imp.tes, e.imp.rec, e.imp.ruinas], [0, 1000, 0, 900, ["Muralha"]]);
  assert.equal(e.imp.quedas.length, 1);
  assert.equal(avaliar(e, {}, "2027-01-12", DESDE).estabilidade, 50);
  assert.deepEqual(limpaImperio(e.imp).ruinas, ["Muralha"]);
});
test("abandono: cada semana vazia tira 10 e o reino acaba caindo", () => {
  const e = { l: [] };
  e.imp = avancar(e, {}, "2026-12-28", DESDE);
  e.imp = avancar(e, {}, "2027-01-11", DESDE);
  assert.equal(avaliar(e, {}, "2027-01-12", DESDE).estabilidade, 30);
  let semanas = 2;
  for (let d = "2027-01-18"; !e.imp.quedas.length && semanas < 30; d = somaDias(d, 7), semanas++) e.imp = avancar(e, {}, d, DESDE);
  assert.equal(semanas, 12);
});
const portal = (i, d, x = {}) => ({ i, a: "Estudo", d, m: 60, ...x });
const comecar = (...l) => { const e = { l }; e.imp = avancar({ l: [] }, {}, "2026-12-28", DESDE); return e; };

test("portais: vitória na hora, fuga, falha só no dia seguinte e sem contar duas vezes", () => {
  const e = comecar(portal("a", "2026-12-29"), portal("b", "2026-12-29", { a: "Leitura", f: 1 }), portal("c", "2026-12-29", { a: "Atividade física" }));
  const mp = { "2026-12-29": { Estudo: 60, "Atividade física": 30 } };
  e.imp = avancar(e, mp, "2026-12-29", DESDE);
  assert.deepEqual([e.imp.pop, e.imp.tes, Object.keys(e.imp.vistos)], [995, 50, ["a", "b"]]);
  assert.equal(avancar(e, mp, "2026-12-29", DESDE).v, e.imp.v);
  e.imp = avancar(e, mp, "2026-12-30", DESDE);
  assert.deepEqual([e.imp.pop, e.imp.vistos.c], [985, ["d", -10, 0]]);
  e.imp = avancar(e, { "2026-12-29": { Estudo: 60, "Atividade física": 60 } }, "2026-12-30", DESDE);
  assert.deepEqual([e.imp.pop, e.imp.tes, e.imp.vistos.c[0]], [1005, 100, "v"]);
});
test("portais: invasão perdida pesa mais e pode zerar o reino", () => {
  const e = comecar(portal("x", "2026-12-29", { inv: 1, a2: "Leitura", m2: 15 }), portal("y", "2026-12-30", { f: 1 }));
  e.imp.pop = 40;
  e.imp = avancar(e, {}, "2026-12-30", DESDE);
  assert.deepEqual([e.imp.pop, e.imp.mes, e.imp.quedas.length, e.imp.vistos.y[0]], [1000, 0, 1, "-"]);
  assert.equal(limpaImperio(e.imp).vistos.x[1], -40);
});
test("calendário: 12 meses fazem um ano", () => {
  assert.deepEqual(calendario(0), { ano: 1, mes: 1 });
  assert.deepEqual(calendario(12), { ano: 2, mes: 1 });
});
test("portal antigo marcado \"-\" passa a contar uma única vez", () => {
  const e = comecar(portal("velho", "2026-12-20"));
  e.imp.vistos = { velho: ["-", 0, 0] };
  const mp = { "2026-12-20": { Estudo: 60 } };
  e.imp = avancar(e, mp, "2026-12-29", DESDE);
  assert.deepEqual([e.imp.pop, e.imp.tes, e.imp.vistos.velho], [1010, 50, ["v", 10, 50]]);
  assert.deepEqual(avancar(e, mp, "2026-12-29", DESDE), e.imp);
});
