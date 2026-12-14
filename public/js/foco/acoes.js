// Ações da Trilha de Hoje (Fase 7 · Projeto Foco) — concluir / adiar / revisar direto na fila.
// Fábrica recebe TODAS as dependências (chamar, patch*, toast, getHoje…), por isso é testável sem DOM.
// Regras: um toque nunca grava duas vezes (guarda por chave); ao concluir cabe “Desfazer”;
// adiar = vencimento +1 dia; revisão pode ser marcada como feita ou adiada (+1 dia).

import { somaDias } from "../lib/datas.js";
import { proximaDe } from "../lib/repeticao.js";
import { marcarExtra, registrar, desregistrar } from "../lib/impulso.js";

export function criarAcoesFoco(deps) {
  const { getHoje, chamar, patchTarefa, patchRevisao, obterTarefa = () => null, aposAcao = () => {}, toast = () => {} } = deps;
  const ocupado = new Set();   // chaves em ação (“tarefa:1”, “revisao:2”) — nenhum duplo toque grava 2×
  const anterior = new Map();  // id da tarefa → estado antes da conclusão (para desfazer)

  /** Previsão local (espelhando a regra do servidor) para UI imediata enquanto grava. */
  function previewConcluir(t, hoje) {
    const baseRep = t.venc && t.venc > hoje ? t.venc : hoje;
    if (t.repete) return { ultima: hoje, venc: proximaDe(t, baseRep), status: "A fazer" };
    if (t.ciclo > 0) return { ultima: hoje, venc: somaDias(hoje, Number(t.ciclo)), status: "A fazer" };
    return { ultima: hoje, status: "Feito" };
  }

  /** Conclui tarefa OU rotina (mesma rota; rotinas já são tarefas recorrentes). */
  async function concluir(item) {
    const chave = `${item.tipo}:${item.id}`;
    if (ocupado.has(chave)) return false;
    ocupado.add(chave);
    const tRaw = obterTarefa(item.id) || item; // cálculo usa os campos completos da tarefa
    const snap = await patchTarefa(item.id, previewConcluir(tRaw, getHoje()), true); // otimista
    try {
      const r = await chamar("/api/tarefas/concluir", { id: item.id });
      if (r.anterior) anterior.set(item.id, r.anterior);
      if (r.tarefa) await patchTarefa(item.id, r.tarefa);
      try { registrar(getHoje()); } catch {}
      try { window.registrarMarco?.("tarefas"); } catch {}
      toast(`Concluída: ${item.nome}`, { texto: "Desfazer", onClick: () => desfazer(item.id) });
      return true;
    } catch (e) {
      if (snap && snap.antes) await patchTarefa(item.id, snap.antes); // volta ao estado anterior
      toast("Não foi possível concluir agora. Tente outra vez.");
      return false;
    } finally {
      ocupado.delete(chave);
      aposAcao();
    }
  }

  /** Desfaz uma conclusão usando o estado guardado pelo servidor. */
  async function desfazer(id) {
    const chave = `undo:${id}`;
    if (ocupado.has(chave)) return false;
    const ant = anterior.get(id);
    if (!ant) { toast("O desfazer deste item não está disponível aqui."); return false; }
    ocupado.add(chave);
    const eraHoje = ant.ultima === getHoje(); // concluída hoje conta no placar do dia
    try {
      await chamar("/restaurar", { id, status: ant.status, ultima: ant.ultima, venc: ant.venc });
      await patchTarefa(id, { status: ant.status, ultima: ant.ultima, venc: ant.venc });
      if (eraHoje) { try { desregistrar(getHoje()); } catch {} }
      anterior.delete(id);
      toast("Conclusão desfeita — o item voltou para a fila.");
      return true;
    } catch (e) {
      toast("Não foi possível desfazer agora.");
      return false;
    } finally {
      ocupado.delete(chave);
      aposAcao();
    }
  }

  /** Adia (tarefas e rotinas): novo vencimento = amanhã. Com desfazer. */
  async function adiar(item) {
    const chave = `${item.tipo}:${item.id}`;
    if (ocupado.has(chave)) return false;
    ocupado.add(chave);
    const atual = await patchTarefa(item.id, { venc: somaDias(getHoje(), 1), status: "A fazer" }, true);
    const originalVenc = atual && atual.antes ? atual.antes.venc : null;
    try {
      const r = await chamar("/editar", { id: item.id, venc: somaDias(getHoje(), 1) });
      if (r.tarefa) await patchTarefa(item.id, r.tarefa);
      toast(`Adiada para amanhã: ${item.nome}`, {
        texto: "Desfazer",
        onClick: async () => {
          await chamar("/editar", { id: item.id, ...(originalVenc ? { venc: originalVenc } : { venc: null }) });
          await patchTarefa(item.id, originalVenc ? { venc: originalVenc } : { venc: null });
          toast("Voltou ao dia original.");
        },
      });
      return true;
    } catch (e) {
      if (atual && atual.antes) await patchTarefa(item.id, atual.antes);
      toast("Não foi possível adiar agora.");
      return false;
    } finally {
      ocupado.delete(chave);
      aposAcao();
    }
  }

  /** Marca a revisão como feita hoje (nota padrão “Bom” — ajuste fino fica na página Estudo). */
  async function marcarRevisto(item) {
    const chave = `revisao:${item.id}`;
    if (ocupado.has(chave)) return false;
    ocupado.add(chave);
    try {
      const r = await chamar("/api/estudo/assunto", { id: item.id, acao: "revisar" }, "PATCH");
      if (r.assunto) await patchRevisao(item.id, r.assunto);
      toast("Revisão registrada ✓ — próxima já agendada.");
      return true;
    } catch (e) {
      toast("Não foi possível registrar a revisão agora.");
      return false;
    } finally {
      ocupado.delete(chave);
      aposAcao();
    }
  }

  /** Adia uma revisão para amanhã (PATCH do prazo). Com desfazer. */
  async function adiarRevisao(item) {
    const chave = `revisao:${item.id}`;
    if (ocupado.has(chave)) return false;
    ocupado.add(chave);
    const atual = await patchRevisao(item.id, { prox: somaDias(getHoje(), 1) }, true);
    const originalProx = atual && atual.antes ? atual.antes.prox : null;
    try {
      const r = await chamar("/api/estudo/assunto", { id: item.id, prox: somaDias(getHoje(), 1) }, "PATCH");
      if (r.assunto) await patchRevisao(item.id, r.assunto);
      toast("Revisão adiada para amanhã.", {
        texto: "Desfazer",
        onClick: async () => {
          await chamar("/api/estudo/assunto", { id: item.id, ...(originalProx ? { prox: originalProx } : { prox: null }) }, "PATCH");
          await patchRevisao(item.id, originalProx ? { prox: originalProx } : { prox: null });
          toast("Voltou ao prazo original.");
        },
      });
      return true;
    } catch (e) {
      if (atual && atual.antes) await patchRevisao(item.id, atual.antes);
      toast("Não foi possível adiar a revisão agora.");
      return false;
    } finally {
      ocupado.delete(chave);
      aposAcao();
    }
  }

  return { concluir, desfazer, adiar, marcarRevisto, adiarRevisao, estaOcupado: (chave) => ocupado.has(chave) };
}
