import test from "node:test";
import assert from "node:assert/strict";
import { calcBanco, ordemParaZerar } from "../public/js/tempo/banco-horas.js";
import { limpaConfig } from "../src/configuracao.js";

const banco = { desde: "2026-12-28", taxa: { Estudo: 30, Leitura: 60, "Atividade física": 0 } };

test("ganha pelas taxas, gasta com Tela e ignora dias antes do início", () => {
  const mp = {
    "2026-12-27": { Estudo: 600 },
    "2026-12-28": { Estudo: 61, "Atividade física": 45 },
    "2026-12-29": { Estudo: 61, Leitura: 10, Tela: 90 },
  };
  assert.deepEqual(calcBanco(mp, banco, "2026-12-29"), { paraZerar: { Estudo: 38, Leitura: 19 }, saldo: -19, ganho: 71, gasto: 90, ganhoHoje: 41, gastoHoje: 90, semTela: 1 });
});

test("saldo zero não ativa o marcador", () => {
  const mp = { "2026-12-29": { Estudo: 60, Tela: 30 } };
  assert.deepEqual(calcBanco(mp, { desde: "2026-12-29", taxa: {} }, "2026-12-29"), { paraZerar: {}, saldo: 0, ganho: 30, gasto: 30, ganhoHoje: 30, gastoHoje: 30, semTela: 0 });
});

test("taxas em zero deixam o marcador sem opções", () => {
  const mp = { "2026-12-29": { Estudo: 120, Tela: 90 } };
  assert.deepEqual(calcBanco(mp, { desde: "2026-12-29", taxa: { Estudo: 0, Leitura: 0, "Atividade física": 0 } }, "2026-12-29"), { paraZerar: {}, saldo: -90, ganho: 0, gasto: 90, ganhoHoje: 0, gastoHoje: 90, semTela: 0 });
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
