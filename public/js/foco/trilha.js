// Trilha de Hoje (Fases 6–7 · Projeto Foco) — montagem PURA da fila única do dia.
// Regra de ordem (documentada e testada): grupos fixos [Tarefas e Casa → Rotinas → Revisões];
// dentro de cada grupo, pela urgência do calendário — tarefas pelo vencimento mais antigo,
// rotinas pela última execução mais antiga (nunca executadas primeiro), revisões pelo prazo mais antigo.
// Duplicação zero: itens recorrentes (ciclo/repete) pertencem SÓ ao grupo Rotinas;
// as tarefas comuns excluem esses campos e nunca repetem um item que já está na fila.

import { dias, fmt, somaDias } from "../lib/datas.js";
import { rotinaAtrasada } from "./analise.js";

export const GRUPOS = ["tarefa", "rotina", "revisao", "livro"]; // ordem fixa da fila

/** Monta a fila única a partir dos dados brutos das fontes (`dados` = D.dados da página). */
export function montarTrilha(dados, hoje) {
  dados = dados || {};
  const ta = (dados.tarefas && dados.tarefas.tarefas) || [];
  const ehRecorrente = (t) => Number(t.ciclo) > 0 || Boolean(t.repete);

  // 1) Tarefas comuns: vencidas ou vencendo hoje (recorrentes ficam fora — vão para Rotinas)
  const tarefas = ta
    .filter((t) => !ehRecorrente(t) && t.status !== "Feito" && t.venc && t.venc <= hoje)
    .map((t) => ({
      id: t.id, nome: t.nome, tipo: "tarefa",
      det: t.venc === hoje ? "vence hoje" : "vencida desde " + fmt(t.venc),
      href: "/tarefas", ord: t.venc,
    }))
    .sort((a, b) => a.ord.localeCompare(b.ord));

  // 2) Rotinas atrasadas (ou que vencem hoje)
  const rotinas = ta
    .filter((t) => ehRecorrente(t) && t.status !== "Feito" && (rotinaAtrasada(t, hoje) || (t.venc && t.venc === hoje)))
    .map((t) => ({
      id: t.id, nome: t.nome, tipo: "rotina",
      det: t.venc === hoje ? "vence hoje" : (t.ultima ? "executada há " + dias(t.ultima, hoje) + " dias" : "sem execução registrada"),
      href: "/tarefas#hoje?casa=1", ord: t.ultima || "0000-00-00",
    }))
    .sort((a, b) => a.ord.localeCompare(b.ord));

  // 3) Revisões aguardando (prazo vencido ou de hoje)
  const revisoes = ((dados.estudo && dados.estudo.assuntos) || [])
    .filter((a) => a.prox && a.prox <= hoje)
    .map((a) => ({
      id: a.id, nome: a.titulo || a.nome || a.nomeTema || "(revisão)", tipo: "revisao",
      det: a.prox === hoje ? "revisão vence hoje" : "atrasada desde " + fmt(a.prox),
      href: "/estudo", ord: a.prox,
    }))
    .sort((a, b) => a.ord.localeCompare(b.ord));

  // 4) Leitura: livros em andamento sem sessão recente (14+ dias) — herdam o lugar das antigas pendências,
  //    para que a fila única não perca nenhuma informação do painel removido.
  const ultPorLivro = {};
  (((dados.tempo && dados.tempo.sessoes) || [])).forEach((s) => {
    if (!s.livro) return;
    if (!ultPorLivro[s.livro] || s.data > ultPorLivro[s.livro]) ultPorLivro[s.livro] = s.data;
  });
  const fimDia = somaDias(hoje, -1);
  const livrosParados = (((dados.tempo && dados.tempo.livros) || []))
    .filter((l) => l.status === "Lendo")
    .map((l) => {
      const ult = ultPorLivro[l.id];
      if (!ult) return { id: l.id, nome: l.titulo || "(livro)", tipo: "livro", det: "sem nenhuma sessão registrada", href: "/leitura", ord: "0000-00-00" };
      if (dias(ult, fimDia) >= 14) return { id: l.id, nome: l.titulo || "(livro)", tipo: "livro", det: `sem registro há ${dias(ult, fimDia)} dias`, href: "/leitura", ord: ult };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => a.ord.localeCompare(b.ord));

  return [...tarefas, ...rotinas, ...revisoes, ...livrosParados];
}

/** Contagens por grupo — usadas no resumo do estado vazio/cheio. */
export function contarGrupos(itens) {
  const c = { tarefa: 0, rotina: 0, revisao: 0, livro: 0 };
  for (const it of itens || []) if (c[it.tipo] !== undefined) c[it.tipo]++;
  return c;
}
