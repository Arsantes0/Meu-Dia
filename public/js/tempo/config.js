// Constantes da página de Tempo.
import { MESES_ABREV, DIAS_LONGO } from "../lib/datas.js";
export const PROD = ["Estudo", "Leitura", "Atividade física"]; // entram nos totais e sequências
export const CATS = [...PROD, "Tela", "Assistir"]; // Tela: tem limite máximo e fica fora dos totais · Assistir: gasto do banco (fora dos totais e sequências)
/** Vale para registros do Tempo: Tela (limite) e Assistir (gasto do banco) não são tempo produtivo. */
export const ehProdutivo = (categoria) => categoria !== "Tela" && categoria !== "Assistir";
export const COR = { "Estudo": "var(--c-estudo)", "Leitura": "var(--c-leitura)", "Atividade física": "var(--c-atividade)", "Tela": "var(--c-tela)", "Assistir": "var(--c-assistir)" };
export const METAS_PADRAO = { "Estudo": 60, "Leitura": 15, "Atividade física": 45, "Tela": 120 };
export const DIAS_BUSCA = 400; // histórico carregado do Notion

export const MESES = MESES_ABREV; // vocabulário canônico em lib/datas.js

export const ESTADO = { ok: { t: "Em dia", g: "✓", pill: "ok" }, atrasada: { t: "Abaixo da meta", g: "▼", pill: "warn" }, folga: { t: "Folga", g: "–", pill: "none" }, andamento: { t: "Em andamento", g: "…", pill: "none" } };

export const JAN_DISP = 28, JAN_LAC = 90, JAN_TELA = 90, MIN_CORR = 21, NOMES3 = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]; // indexado pelo dia do calendário (0 = domingo); usado também na exportação
export const NOMES_SEM = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]; // indexado por dsem (0 = segunda)

// V203: a ordem volta a ser Hoje primeiro; Progresso fica em segundo (abre pelo link de metas).
export const ABAS = [["hoje", "Hoje"], ["metas", "Progresso"]];  // "ajustes" abre pelo botão no topo
export const NOMES_DIA = DIAS_LONGO; // vocabulário canônico em lib/datas.js
