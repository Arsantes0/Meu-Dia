// Mapa do Ano (Fase 10 · Projeto Foco) — mosaico diário de intensidade. Motor PURO:
// recebe os dados baixados, devolve as células do ano civil (incluindo bissexto) com nível
// de intensidade relativo AO PRÓPRIO ANO do usuário (quartis dos dias com registro).
// Regra de acessibilidade: toda célula informa valor/unidade/data por `aria-label` e `title`,
// e o componente desenha sempre o número quando couber — nunca depende só de cor.

import { ehProdutivo } from "../tempo/config.js";

const num = (x) => Number(x) || 0;
const DIA_MS = 86400000;

export const AREAS_MAPA = [
  { id: "tempo", nome: "Tempo", un: "min", cor: "area-tempo", desc: "Minutos produtivos (sem Tela e Assistir)" },
  { id: "leitura", nome: "Leitura", un: "pág", cor: "area-leitura", desc: "Páginas lidas" },
  { id: "estudo", nome: "Estudo", un: "min", cor: "area-estudo", desc: "Minutos de estudo" },
  { id: "tarefas", nome: "Tarefas", un: "tarefa(s)", cor: "area-tarefas", desc: "Tarefas concluídas" },
  { id: "pedal", nome: "Pedal", un: "km", cor: "area-pedal", desc: "Km pedalados" },
];

/** Todas as datas do ano civil (AAAA-MM-DD), inclusivas — fevereiro com 29 dias vem naturalmente. */
export function diasDoAno(ano) {
  const out = [];
  let d = new Date(Date.UTC(ano, 0, 1));
  while (d.getUTCFullYear() === ano) {
    out.push(d.toISOString().slice(0, 10));
    d = new Date(d.getTime() + DIA_MS);
  }
  return out;
}

/** Agrega o valor diário bruto de cada área nas MESMAS definições usadas pelo painel. */
function mapaValores(dados, areaId) {
  const m = {};
  if (areaId === "tempo") {
    for (const r of ((dados.tempo && dados.tempo.registros) || [])) {
      if (!r.data || !ehProdutivo(r.categoria)) continue;
      m[r.data] = (m[r.data] || 0) + num(r.minutos);
    }
  } else if (areaId === "leitura") {
    for (const s of ((dados.tempo && dados.tempo.sessoes) || [])) {
      if (!s.data) continue;
      m[s.data] = (m[s.data] || 0) + num(s.paginas);
    }
  } else if (areaId === "estudo") {
    for (const s of ((dados.estudo && dados.estudo.sessoes) || [])) {
      if (!s.data) continue;
      m[s.data] = (m[s.data] || 0) + num(s.minutos);
    }
  } else if (areaId === "tarefas") {
    for (const t of ((dados.tarefas && dados.tarefas.tarefas) || [])) {
      if (!t.ultima) continue;
      m[t.ultima] = (m[t.ultima] || 0) + 1; // cada tarefa conta UMA vez, na última conclusão
    }
  } else if (areaId === "pedal") {
    for (const s of ((dados.pedal && dados.pedal.saidas) || [])) {
      if (!s.data) continue;
      m[s.data] = (m[s.data] || 0) + num(s.distancia);
    }
  }
  return m;
}

/** Quartil por posição (vizinho mais próximo), sobre valores JÁ ordenados. */
function quantil(sorted, q) {
  if (!sorted.length) return 0;
  const i = Math.max(0, Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

/** Limiares de intensidade calculados SÓ sobre dias positivos do ano. */
export function limiaresIntensidade(dados, areaId) {
  const vals = Object.values(mapaValores(dados, areaId)).filter((v) => v > 0).sort((a, b) => a - b);
  return {
    p25: quantil(vals, 0.25),
    p50: quantil(vals, 0.5),
    p75: quantil(vals, 0.75),
    max: vals.length ? vals[vals.length - 1] : 0,
  };
}

/** 0 = sem registro; 1..4 = faixas relativas aos quartis do próprio ano. */
export function nivelDia(v, lim) {
  if (!v) return 0;
  if (v >= lim.p75) return 4;
  if (v >= lim.p50) return 3;
  if (v >= lim.p25) return 2;
  return 1;
}

/** Valor formatado COM unidade — para títulos, leitores de tela e leitura em texto. */
export function rotuloValor(areaId, v) {
  const area = AREAS_MAPA.find((a) => a.id === areaId) || { un: "" };
  const n = num(v);
  const txt = areaId === "pedal" && n > 0 && n < 10
    ? n.toFixed(1).replace(".", ",")
    : String(Math.round(n));
  return txt + " " + area.un;
}

/** Descrição curta usada dentro da célula (sem unidade — ela aparece na legenda/contexto). */
export function valorCurto(v) {
  const n = num(v);
  if (n <= 0) return "";
  if (n >= 1000) return (Math.round(n / 100) / 10).toFixed(1).replace(".", ",") + "k";
  return n % 1 === 0 ? String(n) : n.toFixed(1).replace(".", ",");
}

/**
 * Monta o mosaico do ANO CIVIL que contém `hoje`.
 * @returns {{ ano, celulas:[{iso,valor,nivel,rotulo,diaLindo}], ativos, limite, blanks, melhor, area }}
 */
export function mapaAnual(dados, hoje, areaId) {
  const ano = Number(String(hoje).slice(0, 4));
  const datas = diasDoAno(ano);
  const m = mapaValores(dados || {}, areaId);
  const lim = limiaresIntensidade(dados || {}, areaId);
  let melhor = null;
  const celulas = datas.map((iso) => {
    const v = m[iso] || 0;
    const dia = new Date(iso + "T12:00:00Z");
    const diaLindo = dia.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });
    const c = {
      iso,
      valor: v,
      nivel: nivelDia(v, lim),
      rotulo: rotuloValor(areaId, v),
      diaLindo,
    };
    if (v > 0 && (!melhor || v > melhor.valor)) melhor = c;
    return c;
  });
  const ativos = celulas.filter((c) => c.valor > 0).length;
  const dowIni = (new Date(Date.UTC(ano, 0, 1)).getUTCDay() + 6) % 7; // segunda = 0 (coluna inicial)
  const area = AREAS_MAPA.find((a) => a.id === areaId) || AREAS_MAPA[0];
  return {
    ano,
    areaId,
    area,
    celulas,
    ativos,
    limite: lim,
    blanks: Array.from({ length: dowIni }, (_, i) => i),
    melhor,
  };
}
