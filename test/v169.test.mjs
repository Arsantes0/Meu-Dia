import assert from "node:assert/strict";
import test from "node:test";
import { saldoTela } from "../public/js/tempo/metas.js";
import { montar } from "../public/js/dados/montar.js";

test("Tela: dia sem registro não é zero", () => {
  const mp = { "2026-12-21": { Tela: 0 }, "2026-12-22": { Estudo: 30 } };
  const s = saldoTela(mp, "2026-12-21", "2026-12-23", "2026-12-21", "2026-12-23");
  assert.equal(s.dias, 1);
  assert.equal(s.falta, 1); // 22/12; hoje ainda não conta
});

test("exportação inclui o histórico de tarefas", () => {
  const historico = [{ t: "2026-12-23T01:00:00Z", a: "concluida", id: "1", nome: "Lavar" }];
  const r = montar({ tarefas: { tarefas: [], historico } }, { hoje: "2026-12-23", desde: null, areas: { tarefas: true }, geradoEm: "2026-12-23T15:00:00Z" });
  const t = r.tabelas.find((x) => x.chave === "tarefas_historico");
  assert.deepEqual(t.linhas[0].slice(0, 3), ["2026-12-22", "22:00", "concluida"]);
});
