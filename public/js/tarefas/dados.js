// Regras e consultas sobre as tarefas carregadas (situação, atraso, ciclo).
import { ATRASO_LEVE, EM_BREVE, MIN_MANUT, TIPOS_SUGERIDOS } from "./config.js";
import { D } from "./estado.js";
import { dias } from "../lib/datas.js";

export const porId = (id) => D.tarefas.find((t) => t.id === id);
export const troca = (id, nova) => { D.tarefas = D.tarefas.map((t) => (t.id === id ? nova : t)); };
export const ehManut = (t) => t.ciclo >= MIN_MANUT;
export const ehRotina = (t) => t.ciclo > 0 && t.ciclo < MIN_MANUT;
export const feitaHoje = (t) => t.ultima === D.hoje;
export function situacao(t) {
  if (t.status === "Feito") return { cls: "m-ok", texto: "Feita", restantes: null, passados: null, pct: 100 };
  if (!t.venc) return { cls: "m-none", texto: "Sem data", restantes: null, passados: null, pct: 0 };
  const restantes = dias(D.hoje, t.venc);
  const passados = t.ultima ? dias(t.ultima, D.hoje) : null;
  const pct = t.ciclo && passados != null ? Math.min(100, Math.max(4, Math.round((passados / t.ciclo) * 100))) : restantes < 0 ? 100 : 4;
  if (restantes > 0) return { cls: "m-ok", texto: "Em dia", restantes, passados, pct };
  // Tarefa que vence hoje ainda é pendente: "em dia" só quando falta pelo menos um dia
  if (restantes === 0) return { cls: "m-warn", texto: "Pendente", restantes, passados, pct: 100 };
  return { cls: -restantes <= ATRASO_LEVE ? "m-warn" : "m-bad", texto: -restantes <= ATRASO_LEVE ? "Pendente" : "Pendente há mais tempo", restantes, passados, pct: 100 };
}
export const atrasada = (t) => ["m-warn", "m-bad"].includes(situacao(t).cls);
export const emBreve = (t) => { const r = situacao(t).restantes; return r != null && r >= 0 && r <= EM_BREVE; };
import { rotuloRepete as rotuloRepeteBase } from "../lib/repeticao.js";
export const nomeCiclo = (c) => (c === 1 ? "diária" : c === 7 ? "semanal" : c === 30 ? "mensal" : `a cada ${c} dias`);
export const rotuloRepete = (t) => rotuloRepeteBase(t, nomeCiclo); // inclui "toda quinta", "a cada 2 semanas · seg"…
export const noMeuDia = (t) => t.meuDia === D.hoje;
export const temColuna = () => !D.tarefas.length || D.tarefas.some((t) => t.meuDia !== undefined);

// Lista de tipos para os formulários: sugestões fixas primeiro, depois as já usadas.
export const tiposFormulario = () => {
  const base = [...new Set(D.tarefas.map((t) => t.tipo).filter(Boolean))];
  const outros = base.filter((x) => !TIPOS_SUGERIDOS.includes(x)).sort((a, b) => a.localeCompare(b, "pt-BR"));
  return [...TIPOS_SUGERIDOS, ...outros];
};
