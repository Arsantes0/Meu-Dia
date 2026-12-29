import test from "node:test";
import assert from "node:assert/strict";
import { areasDaRota } from "../src/notion.js";

test("rotas de gravação mapeiam às áreas certas de cache", () => {
  assert.deepEqual(areasDaRota("/api/registro"), ["reg"]);
  assert.deepEqual(areasDaRota("/api/registro/abc123"), ["reg"]);
  assert.deepEqual(areasDaRota("/api/leitura/livros"), ["leitura"]);
  assert.deepEqual(areasDaRota("/api/pedal"), ["pedal"]);
  assert.deepEqual(areasDaRota("/api/tarefas/dados"), ["tarefas"]);
  assert.deepEqual(areasDaRota("/api/estudo/sessao"), ["estudo", "reg"]);
});

test("rotas sem mapa devolvem nulo (limpeza total conservadora)", () => {
  assert.equal(areasDaRota("/api/config"), null);
  assert.equal(areasDaRota("/api/sugestao/imagem"), null);
  assert.equal(areasDaRota("/api/auth"), null);
});
