import assert from "node:assert/strict";
import { test } from "node:test";
import { limpaSugestoes } from "../src/configuracao.js";

const ID = "0a1b2c3d-4e5f-6789-abcd-ef0123456789";

test("sugestões: guarda ids de imagem válidos (até 4, sem repetir) e a prioridade", () => {
  const out = limpaSugestoes([{ id: "a", texto: "Corrigir o foco", estado: "ativa", criado: "2026-12-13", prioridade: "alta",
    imgs: [ID, ID, "lixo", "<script>", "1a1b2c3d-4e5f-6789-abcd-ef0123456780", "2a1b2c3d-4e5f-6789-abcd-ef0123456780", "3a1b2c3d-4e5f-6789-abcd-ef0123456780", "4a1b2c3d-4e5f-6789-abcd-ef0123456780"] }]);
  assert.equal(out.length, 1);
  assert.equal(out[0].prioridade, "alta");
  assert.equal(out[0].imgs.length, 4);
  assert.equal(out[0].imgs[0], ID);
  assert.ok(out[0].imgs.every((i) => /^[0-9a-f-]{36}$/i.test(i)));
});

test("sugestões: sem imagens nem prioridade, o item continua enxuto", () => {
  const [x] = limpaSugestoes([{ id: "b", texto: "Só texto", prioridade: "urgente", imgs: "nada" }]);
  assert.equal(x.imgs, undefined);
  assert.equal(x.prioridade, undefined);
  assert.equal(x.estado, "ativa");
});
