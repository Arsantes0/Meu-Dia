// Testes da montagem PURA da Trilha de Hoje (public/js/foco/trilha.js) — Fases 6–7 · Projeto Foco.
import assert from "node:assert/strict";
import { test } from "node:test";
import { montarTrilha, contarGrupos, GRUPOS } from "../public/js/foco/trilha.js";

const HOJE = "2026-12-14";

test("fila única: tarefas → rotinas → revisões, cada grupo ordenado pela urgência do calendário", () => {
  const dados = {
    tarefas: { tarefas: [
      { id: "t1", nome: "Tarefa atrasada", status: "A fazer", venc: "2026-12-09" },
      { id: "t2", nome: "Tarefa de hoje", status: "A fazer", venc: "2026-12-14" },
      { id: "t3", nome: "Tarefa futura", status: "A fazer", venc: "2026-12-20" },     // fora (futura)
      { id: "t4", nome: "Tarefa feita", status: "Feito", venc: "2026-12-01" },        // fora (feita)
      { id: "r1", nome: "Rotina A", status: "A fazer", ciclo: 7, ultima: "2026-12-05" }, // executada há 9 dias
      { id: "r2", nome: "Rotina B", status: "A fazer", repete: "sexta" },               // nunca executada
      { id: "r3", nome: "Rotina em dia", status: "A fazer", ciclo: 1, ultima: HOJE },    // feita hoje
    ]},
    estudo: { assuntos: [
      { id: "rev1", titulo: "Revisão antiga", prox: "2026-12-10" },
      { id: "rev2", nome: "Revisão de hoje", prox: "2026-12-14" }, // alias de nome
      { id: "rev3", titulo: "Futura", prox: "2026-12-20" },         // fora (futura)
    ]},
  };
  const fila = montarTrilha(dados, HOJE);
  assert.deepEqual(fila.map((x) => x.id), ["t1", "t2", "r2", "r1", "rev1", "rev2"]);
  assert.equal(fila[0].det, "vencida desde 09/12");
  assert.equal(fila[1].det, "vence hoje");
  assert.equal(fila[2].det, "sem execução registrada");
  assert.equal(fila[3].det, "executada há 9 dias");
  assert.equal(fila[4].det, "atrasada desde 10/12");
  assert.equal(fila[5].det, "revisão vence hoje");
});

test("deduplicação: itens recorrentes pertencem apenas ao grupo Rotinas", () => {
  const dados = {
    tarefas: { tarefas: [
      { id: "c1", nome: "Recorrente atrasada", status: "A fazer", ciclo: 1, venc: "2026-12-08", ultima: "2026-12-08" },
      { id: "c2", nome: "Comum vencida", status: "A fazer", venc: "2026-12-08" },
    ]},
    estudo: { assuntos: [] },
  };
  const fila = montarTrilha(dados, HOJE);
  const tipos = fila.map((x) => `${x.tipo}:${x.id}`);
  assert.ok(!tipos.includes("tarefa:c1")); // recorrente NÃO aparece como tarefa
  assert.ok(tipos.includes("rotina:c1"));
  assert.ok(tipos.includes("tarefa:c2"));
  const ids = fila.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, "não pode haver duplicata na fila");
});

test("estado vazio: nada pendente devolve fila vazia e contagens zeradas", () => {
  assert.deepEqual(montarTrilha({}, HOJE), []);
  assert.deepEqual(montarTrilha(null, HOJE), []);
  const c = contarGrupos([]);
  assert.deepEqual(c, { tarefa: 0, rotina: 0, revisao: 0, livro: 0 });
});

test("revisões: nomes suportam aliases e fallback", () => {
  const dados = { estudo: { assuntos: [
    { id: "a1", titulo: "Pela titula" },          // título preferido
    { id: "a2", nome: "Pelo nome" },              // alias usado
    { id: "a3" },                                 // nem um, nem outro → fallback
  ].map((a) => ({ ...a, prox: "2026-12-12" })) }};
  const fila = montarTrilha(dados, HOJE);
  assert.deepEqual(fila.map((x) => x.nome), ["Pela titula", "Pelo nome", "(revisão)"]);
  assert.deepEqual(GRUPOS, ["tarefa", "rotina", "revisao", "livro"]);
});

test("contagens por grupo refletem a fila montada", () => {
  const dados = {
    tarefas: { tarefas: [
      { id: "x1", nome: "A", status: "A fazer", venc: "2026-12-13" },
      { id: "y1", nome: "R", status: "A fazer", ciclo: 7, ultima: "2026-12-01" },
    ]},
    estudo: { assuntos: [{ id: "z1", titulo: "Z", prox: "2026-12-13" }] },
  };
  const c = contarGrupos(montarTrilha(dados, HOJE));
  assert.deepEqual(c, { tarefa: 1, rotina: 1, revisao: 1, livro: 0 });
});

test("leitura: livros parados entram como grupo final da fila (nada se perde com a mudança)", () => {
  const dados = {
    tempo: {
      livros: [
        { id: "l1", titulo: "Duna", status: "Lendo" },              // sem nenhuma sessão → topo
        { id: "l2", titulo: "Nova", status: "Lendo" },              // última sessão recente → fora
        { id: "l3", titulo: "Parado", status: "Lendo" },            // 20 dias sem sessão → atrasado
      ],
      sessoes: [
        { livro: "l2", data: "2026-12-10" },                        // recente (4 dias) — não conta
        { livro: "l3", data: "2026-11-23" },                        // há 20 dias (fimDia = 13/12)
      ],
    },
  };
  const fila = montarTrilha(dados, HOJE);
  assert.deepEqual(fila.map((x) => x.id), ["l1", "l3"]);
  assert.equal(fila[0].det, "sem nenhuma sessão registrada");
  assert.equal(fila[1].det, "sem registro há 20 dias");
  assert.ok(fila.every((x) => x.tipo === "livro"));
});
