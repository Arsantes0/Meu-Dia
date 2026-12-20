// Faixa típica (Fase 11 · Projeto Foco) — bandas de referência por sinal:
// média ± 1 desvio-padrão AMOSTRAL das últimas 8 SEMANAS FECHADAS (seg–dom), calculadas sobre
// os MESMOS mapas diários usados pelo Pulso (via somaSinal). A semana corrente (parcial,
// segunda→hoje) é comparada contra essa faixa e devolve leitura honesta em linguagem simples.
// Regra anti-invenção: exige ao menos 4 semanas com ATIVIDADE no período; abaixo disso o item
// vem marcado como sem base e o componente NÃO desenha faixa nenhuma ("diz que ainda não há base").

import { somaDias } from "../lib/datas.js";
import { SINAIS, somaSinal } from "./pulso.js";

export const MIN_SEMANAS_BASE = 4; // histórico mínimo para desenhar a faixa

// Sinais da Faixa típica: os mesmos do Pulso, mas com Estudo (min) no lugar de Tarefas.
export const SINAIS_TIPICA = SINAIS.map((s) => (s.id === "tarefas" ? { id: "estudo", nome: "Estudo", unidade: "min", classe: "area-estudo" } : s));
const num = (x) => Number(x) || 0;
const media = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function desvioPadrao(xs, m) {
  if (xs.length < 2) return 0;
  const variancia = xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1);
  return Math.sqrt(variancia);
}

/** Um item por sinal (sempre os 4, na ordem de SINAIS_TIPICA: Foco, Páginas, Estudo, Pedal). */
export function faixasTipicas(dados, hoje) {
  const dowHoje = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7; // segunda = 0
  const iniSemana = somaDias(hoje, -dowHoje);
  return SINAIS_TIPICA.map((s) => {
    // Histórico: somas semanais das 8 últimas semanas FECHADAS [seg..dom] anteriores à corrente.
    const hist = [];
    for (let k = 8; k >= 1; k--) {
      const ini = somaDias(iniSemana, -7 * k);
      hist.push(num(somaSinal(dados, s.id, ini, somaDias(ini, 6))));
    }
    const nAtivas = hist.filter((v) => v > 0).length;
    const atual = num(somaSinal(dados, s.id, iniSemana, hoje));
    const base = { id: s.id, nome: s.nome, un: s.unidade, cor: s.classe, atual, nSemana: nAtivas };
    if (nAtivas < MIN_SEMANAS_BASE) {
      return { ...base, semBase: true, motivo: `só ${nAtivas} de ${MIN_SEMANAS_BASE} semanas-base com registro` };
    }
    const m = media(hist);
    const sd = desvioPadrao(hist, m);
    const inf = Math.max(0, m - sd);
    const sup = m + sd;
    const desvioPct = m > 0 ? Math.round(((atual - m) / m) * 100) : null;
    let posicao;
    if (atual > sup) posicao = "acima";
    else if (atual < inf) posicao = "abaixo";
    else posicao = "dentro";
    return {
      ...base,
      semBase: false,
      media: m,
      sd,
      inf,
      sup,
      desvioPct,
      posicao,
      escalaLo: Math.max(0, m - 2 * sd),            // janela visual exibida (2σ cobre casos típicos)
      escalaHi: Math.max(m + 2 * sd, m * 1.001),     // garante vão > 0 quando o histórico é uniforme
      semanaIni: iniSemana,
    };
  });
}

/** Frase curta e humana para o estado do sinal (usada no cartão). */
export function frasePosicao(item) {
  if (item.semBase) return `Ainda não há base suficiente: precisa de ${MIN_SEMANAS_BASE} semanas com registro para desenhar a faixa.`;
  const nomes = { dentro: "Na faixa", acima: "Acima da faixa", abaixo: "Abaixo da faixa" };
  const pct = item.desvioPct === null ? "" : ` (${item.desvioPct > 0 ? "+" : ""}${item.desvioPct}% vs média)`;
  return `${nomes[item.posicao]}${pct}.`;
}
