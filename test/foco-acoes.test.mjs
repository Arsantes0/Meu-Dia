// Testes das ações da Trilha de Hoje (public/js/foco/acoes.js) — Fase 7 · Projeto Foco.
// Fábrica injetável → testes rodam sem DOM, com servidores simulados.
import assert from "node:assert/strict";
import { test } from "node:test";
import { criarAcoesFoco } from "../public/js/foco/acoes.js";

function mk({ respostas = {}, tarefas = [], revisoes = [] }) {
  const chamadas = [];
  const patches = [];
  const toasts = [];
  const acoes = criarAcoesFoco({
    getHoje: () => "2026-12-14",
    obterTarefa: (id) => tarefas.find((t) => t.id === id) || null,
    patchTarefa: async (id, changes, pedirSnap) => {
      const rec = tarefas.find((t) => t.id === id) || {};
      const antes = { ...rec };
      Object.assign(rec, changes);
      patches.push({ tipo: "tarefa", id, changes: { ...changes }, antes: { ...antes } });
      return pedirSnap ? { antes } : undefined;
    },
    patchRevisao: async (id, changes, pedirSnap) => {
      const rec = revisoes.find((r) => r.id === id) || {};
      const antes = { ...rec };
      Object.assign(rec, changes);
      patches.push({ tipo: "revisao", id, changes: { ...changes }, antes: { ...antes } });
      return pedirSnap ? { antes } : undefined;
    },
    aposAcao: () => {},
    toast: (msg, acao) => { toasts.push({ msg, acao }); },
    chamar: async (url, corpo, metodo) => {
      chamadas.push({ url, corpo, metodo });
      const r = respostas[url];
      if (typeof r === "function") return r(corpo);
      if (r instanceof Error) throw r;
      return r || {};
    },
  });
  return { chamadas, patches, toasts, tarefas, revisoes, acoes };
}

test("concluir: toca uma vez, pré-aplica a previsão local e usa o 'anterior' para desfazer", async () => {
  const s = mk({
    tarefas: [{ id: "t1", nome: "Item A", status: "A fazer", venc: "2026-12-14" }],
    respostas: { "/api/tarefas/concluir": { tarefa: { id: "t1", nome: "Item A", status: "Feito", ultima: "2026-12-14", venc: null }, anterior: { ultima: null, venc: "2026-12-14", status: "A fazer" } } },
  });
  const item = { id: "t1", tipo: "tarefa", nome: "Item A" };
  const ok = await s.acoes.concluir(item);
  assert.equal(ok, true);
  assert.equal(s.chamadas.length, 1);
  assert.equal(s.patches[0].changes.status, "Feito");       // prévia local imediata
  assert.equal(s.toasts[0].msg.startsWith("Concluída"), true);
  assert.equal(typeof s.toasts[0].acao.onClick, "function"); // “Desfazer” disponível
  // desfazer (pelo botão do aviso) devolve o estado original via /restaurar
  await s.toasts[0].acao.onClick();
  const resta = s.chamadas.find((c) => c.url.endsWith("/restaurar"));
  assert.ok(resta);
  assert.deepEqual(resta.corpo, { id: "t1", status: "A fazer", ultima: null, venc: "2026-12-14" });
  assert.equal(s.tarefas[0].status, "A fazer");
});

test("toque duplo: a segunda chamada simultânea é bloqueada (não grava duas vezes)", async () => {
  let resolverPend;
  const pend = new Promise((res) => { resolverPend = res; });
  const s = mk({
    tarefas: [{ id: "t1", nome: "X", status: "A fazer", venc: "2026-12-14" }],
    respostas: { "/api/tarefas/concluir": () => pend },
  });
  const item = { id: "t1", tipo: "tarefa", nome: "X" };
  const p1 = s.acoes.concluir(item);
  const p2 = s.acoes.concluir(item);             // mesmo clique repetido em <1ms>
  assert.equal(await p2, false, "duplo toque deve ser ignorado enquanto o primeiro está pendente");
  assert.equal(s.chamadas.length, 1, "uma única requisição gravada");
  resolverPend({ tarefa: { id: "t1", status: "Feito" }, anterior: { status: "A fazer", ultima: null, venc: "2026-12-14" } });
  assert.equal(await p1, true);
});

test("erro de rede: volta para o estado anterior e libera nova tentativa", async () => {
  const s = mk({
    tarefas: [{ id: "t1", nome: "Falha", status: "A fazer", venc: "2026-12-14", prioridade: "Alta" }],
    respostas: { "/api/tarefas/concluir": new Error("Sem conexão") },
  });
  const item = { id: "t1", tipo: "tarefa", nome: "Falha" };
  const ok = await s.acoes.concluir(item);
  assert.equal(ok, false);
  assert.equal(s.tarefas[0].status, "A fazer");                // rollback do preview
  assert.equal(s.tarefas[0].prioridade, "Alta");
  assert.match(s.toasts[0].msg, /Não foi possível concluir/);
  assert.equal(s.acoes.estaOcupado("tarefa:t1"), false);      // pode tentar de novo
});

test("rotina: a conclusão recalcula o vencimento pela recorrência (sem mexer na fila por fora)", async () => {
  const s = mk({
    tarefas: [{ id: "r1", nome: "Rotina", status: "A fazer", ciclo: 7, ultima: "2026-12-08", venc: "2026-12-10" }],
    respostas: { "/api/tarefas/concluir": { tarefa: { id: "r1", status: "A fazer", ultima: "2026-12-14", venc: "2026-12-21" }, anterior: { status: "A fazer", ultima: "2026-12-08", venc: "2026-12-10" } } },
  });
  await s.acoes.concluir({ id: "r1", tipo: "rotina", nome: "Rotina" });
  assert.equal(s.patches[0].changes.venc, "2026-12-21"); // hoje + ciclo de 7 dias
  assert.equal(s.patches[0].changes.ultima, "2026-12-14");
});

test("adiar tarefa: grava venc+1 e o desfazer devolve o vencimento original", async () => {
  const s = mk({
    tarefas: [{ id: "t1", nome: "Adiar", status: "A fazer", venc: "2026-12-14" }],
    respostas: { "/editar": { tarefa: { id: "t1", venc: "2026-12-15" } } },
  });
  await s.acoes.adiar({ id: "t1", tipo: "tarefa", nome: "Adiar" });
  assert.equal(s.chamadas[0].url, "/editar");
  assert.equal(s.chamadas[0].corpo.venc, "2026-12-15");
  await s.toasts[0].acao.onClick();                        // desfazer
  assert.equal(s.chamadas[1].corpo.venc, "2026-12-14");    // voltou ao dia original
});

test("revisão: marcar como feita usa PATCH acao=revisar e aplica o retorno do servidor", async () => {
  const s = mk({
    revisoes: [{ id: "rev1", titulo: "Cardiovascular", prox: "2026-12-12", intervalo: 3 }],
    respostas: { "/api/estudo/assunto": { assunto: { id: "rev1", titulo: "Cardiovascular", prox: "2026-12-17", revs: 4 } } },
  });
  const ok = await s.acoes.marcarRevisto({ id: "rev1", tipo: "revisao", nome: "Cardiovascular" });
  assert.equal(ok, true);
  assert.equal(s.chamadas[0].metodo, "PATCH");
  assert.deepEqual(s.chamadas[0].corpo, { id: "rev1", acao: "revisar" });
  assert.equal(s.revisoes[0].prox, "2026-12-17");          // atualiza local pelo retorno
  assert.match(s.toasts[0].msg, /Revisão registrada/);
});

test("adiar revisão: grava prox+1 e desfaz voltando ao prazo original", async () => {
  const s = mk({
    revisoes: [{ id: "rev1", titulo: "Cinemática", prox: "2026-12-12" }],
    respostas: { "/api/estudo/assunto": { assunto: { id: "rev1", prox: "2026-12-15" } } },
  });
  await s.acoes.adiarRevisao({ id: "rev1", tipo: "revisao", nome: "Cinemática" });
  assert.equal(s.chamadas[0].corpo.prox, "2026-12-15");
  await s.toasts[0].acao.onClick();                        // desfazer
  assert.equal(s.chamadas[1].corpo.prox, "2026-12-12");
  assert.equal(s.revisoes[0].prox, "2026-12-12");
});
