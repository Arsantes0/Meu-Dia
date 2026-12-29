import { test } from "node:test";
import assert from "node:assert/strict";
import { compararSemanas, conclusoes } from "../public/js/lib/semana-tarefas.js";

const ev = (t, a = "concluida", id = "1") => ({ t, a, id });

test("reaberta anula a conclusão da mesma tarefa", () => {
  assert.equal(conclusoes([ev("2026-12-28T12:00:00Z"), ev("2026-12-28T13:00:00Z", "reaberta")]).length, 0);
});

test("compara até o mesmo dia, no fuso de São Paulo", () => {
  const r = compararSemanas([
    ev("2026-12-17T12:00:00Z", "criada"),
    ev("2026-12-22T12:00:00Z"), ev("2026-12-25T12:00:00Z"),
    ev("2026-12-28T02:00:00Z"), // domingo 23h em São Paulo: semana anterior
    ev("2026-12-28T12:00:00Z"), ev("2026-12-29T12:00:00Z"),
  ], "2026-12-29", () => "g");
  assert.deepEqual([r.atual, r.anterior, r.anteriorTotal, r.completa], [2, 1, 3, true]);
});

test("histórico que começa dentro da semana anterior não é comparável", () => {
  assert.equal(compararSemanas([ev("2026-12-22T12:00:00Z")], "2026-12-29", () => "g").completa, false);
});
