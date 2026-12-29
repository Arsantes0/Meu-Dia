import test from "node:test";
import assert from "node:assert/strict";
import { calcBanco } from "../public/js/tempo/banco-horas.js";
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

test("configuração guarda o banco e descarta o desativado", () => {
  assert.deepEqual(limpaConfig({ banco }).banco, banco);
  assert.equal(limpaConfig({ banco: {} }).banco, undefined);
  assert.throws(() => limpaConfig({ banco: { desde: "2026-12-28", taxa: { Estudo: 500 } } }));
});
