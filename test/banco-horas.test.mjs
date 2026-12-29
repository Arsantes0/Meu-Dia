import test from "node:test";
import assert from "node:assert/strict";
import { calcBanco, ordemParaZerar } from "../public/js/tempo/banco-horas.js";
import { limpaConfig } from "../src/configuracao.js";
import { CATEGORIAS } from "../src/colunas.js";

const banco = { desde: "2026-12-28", taxa: { Estudo: 30, Leitura: 60, "Atividade física": 0 } };

test("ganha pelas taxas, gasta com Assistir e ignora dias antes do início", () => {
  const mp = {
    "2026-12-27": { Estudo: 600 },
    "2026-12-28": { Estudo: 61, "Atividade física": 45 },
    "2026-12-29": { Estudo: 61, Leitura: 10, Assistir: 90 },
  };
  assert.deepEqual(calcBanco(mp, banco, "2026-12-29"), { paraZerar: { Estudo: 38, Leitura: 19 }, saldo: -19, ganho: 71, gasto: 90, ganhoHoje: 41, gastoHoje: 90, semAssistir: 1 });
});

test("saldo zero não ativa o marcador", () => {
  const mp = { "2026-12-29": { Estudo: 60, Assistir: 30 } };
  assert.deepEqual(calcBanco(mp, { desde: "2026-12-29", taxa: {} }, "2026-12-29"), { paraZerar: {}, saldo: 0, ganho: 30, gasto: 30, ganhoHoje: 30, gastoHoje: 30, semAssistir: 0 });
});

test("taxas em zero deixam o marcador sem opções", () => {
  const mp = { "2026-12-29": { Estudo: 120, Assistir: 90 } };
  assert.deepEqual(calcBanco(mp, { desde: "2026-12-29", taxa: { Estudo: 0, Leitura: 0, "Atividade física": 0 } }, "2026-12-29"), { paraZerar: {}, saldo: -90, ganho: 0, gasto: 90, ganhoHoje: 0, gastoHoje: 90, semAssistir: 0 });
});

test("opções vêm da de menos minutos para a de mais", () => {
  assert.deepEqual(ordemParaZerar({ Estudo: 38, Leitura: 19 }), [["Leitura", 19], ["Estudo", 38]]);
  // empate segue a ordem usual das categorias (PROD)
  assert.deepEqual(ordemParaZerar({ "Atividade física": 38, Estudo: 38 }), [["Estudo", 38], ["Atividade física", 38]]);
});

test("configuração guarda o banco e descarta o desativado", () => {
  assert.deepEqual(limpaConfig({ banco }).banco, banco);
  assert.equal(limpaConfig({ banco: {} }).banco, undefined);
  assert.throws(() => limpaConfig({ banco: { desde: "2026-12-28", taxa: { Estudo: 500 } } }));
});

test("semana anterior não conta: o saldo não carrega entre semanas", () => {
  const mp = {
    "2026-12-21": { Estudo: 600, Assistir: 600 }, // semana passada: ignorada
    "2026-12-28": { Estudo: 60 },                  // segunda-feira desta semana
    "2026-12-29": { Estudo: 60 },
  };
  const x = calcBanco(mp, { desde: "2026-12-21", taxa: {} }, "2026-12-29");
  assert.equal(x.ganho, 60);       // só o que foi feito nesta semana (segunda a domingo)
  assert.equal(x.gasto, 0);
  assert.equal(x.saldo, 60);
  assert.equal(x.semAssistir, 1);  // segunda sem lançamento (hoje não conta)
});

test("Tela alta com Assistir zero não desconta nada", () => {
  const mp = { "2026-12-29": { Estudo: 60, Tela: 200, Assistir: 0 } };
  assert.deepEqual(calcBanco(mp, { desde: "2026-12-29", taxa: {} }, "2026-12-29"), { paraZerar: {}, saldo: 30, ganho: 30, gasto: 0, ganhoHoje: 30, gastoHoje: 0, semAssistir: 0 });
});

test("dia sem Assistir conta em semAssistir e não desconta", () => {
  const mp = { "2026-12-28": { Estudo: 60 }, "2026-12-29": { Estudo: 60 } };
  const x = calcBanco(mp, { desde: "2026-12-28", taxa: {} }, "2026-12-29");
  assert.equal(x.gasto, 0);
  assert.equal(x.semAssistir, 1); // ontem sem lançamento de Assistir
});

test("categoria Assistir é válida na API (e desconhecida não)", () => {
  assert.ok(CATEGORIAS.includes("Assistir"));
  assert.ok(CATEGORIAS.includes("Tela"));
  assert.equal(CATEGORIAS.filter((c) => c === "Assistir").length, 1);
  assert.ok(!CATEGORIAS.includes("Desconhecida"));
});
