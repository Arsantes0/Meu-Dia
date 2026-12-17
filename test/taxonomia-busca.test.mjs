import { test } from "node:test";
import assert from "node:assert/strict";
import { grupoDe, resumoGrupos, UMA_VEZ, ROTINA, MANUTENCAO } from "../public/js/lib/taxonomia.js";
import { passaBusca } from "../public/js/lib/busca-tarefa.js";

test("taxonomia classifica pelo ciclo", () => {
  assert.equal(grupoDe({ ciclo: 0 }), UMA_VEZ);
  assert.equal(grupoDe({ ciclo: 1 }), ROTINA);
  assert.equal(grupoDe({ ciclo: 6 }), ROTINA);
  assert.equal(grupoDe({ ciclo: 7 }), MANUTENCAO);
});

test("resumo por grupo ignora concluídas", () => {
  const r = resumoGrupos([{ ciclo: 0, status: "Feito" }, { ciclo: 3 }, { ciclo: 30 }]);
  assert.deepEqual(r, { "Uma vez só": 0, "Rotina": 1, "Manutenção": 1 });
});

test("busca de tarefas bate em qualquer campo textual", () => {
  const t = { nome: "Lavar banheiro", tipo: "Doméstica", comodos: ["Banheiro"], prioridade: "Alta" };
  assert.ok(passaBusca(t, "banheiro"));
  assert.ok(passaBusca(t, "domés"));
  assert.ok(!passaBusca(t, "alta"), "prioridade saiu da busca");
  assert.ok(passaBusca(t, "lavar"));
  assert.ok(!passaBusca(t, "quintal"));
  assert.ok(passaBusca(t, ""), "busca vazia aceita tudo");
});
