import test from "node:test";
import assert from "node:assert/strict";
import { agir, alvosDeMeta, tarefasPendentes } from "../public/js/lib/portais.js";

const cfg = { banco: { desde: "2027-01-01" } };
const hoje = "2027-01-01";
const sync = (e, alvos, d = hoje) => agir(e, { acao: "sync", est: 70, alvos }, cfg, d);

test("alvo do dia: maior ritmo entre mês e ano, sem contar o feito hoje", () => {
  const periodo = { Estudo: { mes: 1240, ano: 36500 }, Leitura: { mes: 310 } };
  const a = alvosDeMeta(periodo, { [hoje]: { Estudo: 500 } }, hoje);
  assert.deepEqual(a, { Estudo: { m: 100, p: "ano" }, Leitura: { m: 10, p: "mes" } });
  assert.deepEqual(alvosDeMeta({ Leitura: { mes: 100 } }, { "2027-01-01": { Leitura: 100 } }, "2027-01-02").Leitura, { m: 0, p: "mes" });
});

test("área com meta troca o sorteio por um portal diário, sem duplicar", () => {
  const e = sync({ l: [] }, { Estudo: { m: 42, p: "mes" } });
  assert.deepEqual(e.l.filter((p) => p.a === "Estudo").map((p) => [p.i, p.m, p.mt]), [["m2027-01-01-0", 45, "mes"]]);
  assert.ok(e.l.some((p) => p.a !== "Estudo"));
  assert.equal(sync(e, { Estudo: { m: 90, p: "ano" } }).l.length, e.l.length);
});

test("teto é o dobro da meta do dia; meta cumprida não abre portal", () => {
  assert.equal(sync({ l: [] }, { Estudo: { m: 900, p: "ano" } }).l.find((p) => p.mt).m, 120);
  assert.equal(sync({ l: [] }, { Estudo: { m: 0, p: "mes" } }).l.filter((p) => p.a === "Estudo").length, 0);
});

test("sem metas de mês ou ano o sorteio segue como antes", () => {
  assert.deepEqual(sync({ l: [] }, {}), sync({ l: [] }, undefined));
});

test("tarefas pendentes: vencidas, de hoje e do Meu dia", () => {
  const t = [{ nome: "a", venc: "2026-12-30" }, { nome: "b", venc: hoje }, { nome: "c", meuDia: hoje },
    { nome: "d", venc: "2027-01-05" }, { nome: "e", venc: hoje, status: "Feito" }, { nome: "f", meuDia: hoje, ultima: hoje }];
  assert.deepEqual(tarefasPendentes(t, hoje).map((x) => x.nome), ["a", "b", "c"]);
});
