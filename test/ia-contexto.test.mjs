import test from "node:test";
import assert from "node:assert/strict";
import { calendario, portalDoPlano, tarefaDoPlano } from "../src/rotas/ia.js";

test("calendário nomeia os dias e vira o ano", () => {
  assert.deepEqual(calendario("2026-12-31", 2), [{ data: "2026-12-31", dia: "quinta" }, { data: "2027-01-01", dia: "sexta" }]);
});

test("plano: atraso em dias e Tela como limite", () => {
  assert.equal(tarefaDoPlano({ nome: "a", venc: "2026-12-30" }, "2027-01-01").diasDeAtraso, 2);
  assert.deepEqual(portalDoPlano({ a: "Tela", m: 90 }), { area: "Tela", nome: "", limiteDeTela: 90 });
});
