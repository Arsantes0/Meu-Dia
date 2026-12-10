// Regras e consultas sobre as tarefas carregadas (situação, atraso, ciclo).
import { ATRASO_LEVE, EM_BREVE, MIN_MANUT, TIPOS_SUGERIDOS } from "./config.js";
import { D } from "./estado.js";
import { dias } from "../lib/datas.js";
import { situacao as sitM, atrasada as atrasadaM, emBreve as emBreveM, nomeCiclo as nomeCicloM, rotuloRepete as rotuloRepeteM } from "../lib/tarefa-motor.js";

export const porId = (id) => D.tarefas.find((t) => t.id === id);
export const troca = (id, nova) => { D.tarefas = D.tarefas.map((t) => (t.id === id ? nova : t)); };
export const ehManut = (t) => t.ciclo >= MIN_MANUT;
export const ehRotina = (t) => t.ciclo > 0 && t.ciclo < MIN_MANUT;
export const feitaHoje = (t) => t.ultima === D.hoje;
// Regras padronizadas no motor compartilhado (Tarefas e Casa usam a mesma lógica).
export const situacao = (t) => sitM(t, D.hoje, ATRASO_LEVE);
export const atrasada = (t) => atrasadaM(t, D.hoje, ATRASO_LEVE);
export const emBreve = (t) => emBreveM(t, D.hoje, EM_BREVE);
export const nomeCiclo = nomeCicloM; // nomes canônicos no motor compartilhado
export const rotuloRepete = rotuloRepeteM; // inclui "toda quinta", "a cada 2 semanas · seg"…
export const noMeuDia = (t) => t.meuDia === D.hoje;
export const temColuna = () => !D.tarefas.length || D.tarefas.some((t) => t.meuDia !== undefined);

// Lista de tipos para os formulários: sugestões fixas primeiro, depois as já usadas.
export const tiposFormulario = () => {
  const base = [...new Set(D.tarefas.map((t) => t.tipo).filter(Boolean))];
  const outros = base.filter((x) => !TIPOS_SUGERIDOS.includes(x)).sort((a, b) => a.localeCompare(b, "pt-BR"));
  return [...TIPOS_SUGERIDOS, ...outros];
};
