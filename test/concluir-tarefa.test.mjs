// E1 · O planejamento pós-conclusão precisa ser igual ao do servidor e estável.
import test from "node:test";
import assert from "node:assert/strict";
import { aposConclusao } from "../public/js/lib/concluir-tarefa.js";

const HOJE = "2026-12-18";

test("única: conclui e marca Feito, sem nova data", () => {
  const r = aposConclusao({ repete: "", ciclo: 0, venc: "2026-12-10" }, HOJE);
  assert.deepEqual(r, { ultima: HOJE, status: "Feito" });
});

test("ciclo fixo: vence em X dias a partir de hoje", () => {
  const r = aposConclusao({ repete: "", ciclo: 30, venc: null }, HOJE);
  assert.equal(r.ultima, HOJE);
  assert.equal(r.status, "A fazer");
  assert.equal(r.venc, "2027-01-17"); // 18/12 + 30 dias
});

test("recorrente: mantém 'A fazer' e última = hoje", () => {
  const r = aposConclusao({ repete: "1,3,5", ciclo: 0, venc: "2026-12-20" }, HOJE);
  assert.equal(r.ultima, HOJE);
  assert.equal(r.status, "A fazer");
  assert.ok(r.venc && r.venc > HOJE, "a próxima ocorrência deve cair no futuro");
});

test("vencimento futuro: recalcúla a partir do próprio vencimento", () => {
  const r = aposConclusao({ repete: "1,3,5", ciclo: 0, venc: "2026-12-22" }, HOJE);
  assert.equal(r.status, "A fazer");
  assert.ok(r.venc >= "2026-12-22", "feita antes do vencimento preserva a referência futura");
});
