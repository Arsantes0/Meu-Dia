import test from "node:test";
import assert from "node:assert/strict";
import { premiar } from "../src/rotas/portais.js";

test("recompensa: cria, resgata uma vez com saldo e sobe a versão do reino", () => {
  const e = premiar({ imp: { tes: 100, v: 2 } }, { acao: "premio-criar", n: "Lanche", c: 60 });
  const r = premiar(e, { acao: "premio-resgatar", id: e.premios[0].i });
  assert.deepEqual([r.imp.tes, r.imp.v], [40, 3]);
  assert.throws(() => premiar(r, { acao: "premio-resgatar", id: e.premios[0].i }), /insuficientes/);
});
