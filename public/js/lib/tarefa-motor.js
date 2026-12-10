// Motor de regras canônicas das tarefas — compartilhado por Tarefas e Casa.
// Puro (sem DOM nem estado global): recebe o objeto "hoje" e as margens de tolerância.
import { dias } from "./datas.js";
import { rotuloRepete as rotuloRepeteBase } from "./repeticao.js";

export const feitaHoje = (t, hoje) => t.ultima === hoje;
export const concluida = (t, hoje) => feitaHoje(t, hoje) || t.status === "Feito";

// Situação de uma tarefa frente à data de hoje. "leve" = quantos dias de atraso ainda contam como tom ameno.
export function situacao(t, hoje, leve = 7) {
  if (t.status === "Feito") return { cls: "m-ok", texto: "Feita", restantes: null, passados: null, pct: 100 };
  if (!t.venc) return { cls: "m-none", texto: "Sem data", restantes: null, passados: null, pct: 0 };
  const restantes = dias(hoje, t.venc);
  const passados = t.ultima ? dias(t.ultima, hoje) : null;
  const pct = t.ciclo && passados != null ? Math.min(100, Math.max(4, Math.round((passados / t.ciclo) * 100))) : restantes < 0 ? 100 : 4;
  // Tarefa que vence hoje ainda é pendente: "em dia" só quando falta pelo menos um dia.
  if (restantes > 0) return { cls: "m-ok", texto: "Em dia", restantes, passados, pct };
  if (restantes === 0) return { cls: "m-warn", texto: "Pendente", restantes, passados, pct: 100 };
  return { cls: -restantes <= leve ? "m-warn" : "m-bad", texto: -restantes <= leve ? "Pendente" : "Pendente há mais tempo", restantes, passados, pct: 100 };
}

export const atrasada = (t, hoje, leve = 7) => t.status !== "Feito" && ["m-warn", "m-bad"].includes(situacao(t, hoje, leve).cls);
export const emBreve = (t, hoje, limite = 3) => { const r = situacao(t, hoje).restantes; return r != null && r >= 0 && r <= limite; };

// Nomes canônicos de ciclos (mesma tabela usada pelas duas páginas).
export const NOME_CICLO = { 1: "diária", 7: "semanal", 15: "quinzenal", 30: "mensal", 90: "trimestral", 180: "semestral", 365: "anual" };
export const nomeCiclo = (c) => NOME_CICLO[c] || `a cada ${c} dias`;
export const rotuloRepete = (t) => rotuloRepeteBase(t, nomeCiclo);

export const ORDEM_PRIO = { Alta: 0, Média: 1, Baixa: 2 };
// Ordenação canônica: quem vence antes primeiro; empate pela prioridade.
export const urgencia = (a, b, hoje) => ((situacao(a, hoje).restantes ?? 1e9) - (situacao(b, hoje).restantes ?? 1e9)) || ((ORDEM_PRIO[a.prioridade] ?? 3) - (ORDEM_PRIO[b.prioridade] ?? 3));
