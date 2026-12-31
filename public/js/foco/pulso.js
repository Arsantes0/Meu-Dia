// Motor do Pulso (4 sinais vitais) — página Foco. Funções PURAS: recebem os dados já
// baixados e devolvem números/textos prontos para desenhar. Nada toca DOM ou storage.
//
// Sinais e fontes (definidos pelo Projeto Foco · Marco A):
//   foco     = minutos registrados no Tempo produtivos (sem "Tela" e "Assistir")
//              (mesma definição de "tempo produtivo" usada nas análises existentes);
//   páginas  = páginas somadas nas sessões de leitura (dados.tempo.sessoes);
//   pedal    = km somados nas saídas daquele dia.
//
// Janelas (decisão documentada no PROGRESSO):
//   * série de 14 dias = datas FECHADAS [hoje-14 .. hoje-1] — o dia corrente não entra,
//     senão a sparkline oscilaria com o parcial de hoje;
//   * semana = últimos 7 dias fechados [hoje-7 .. hoje-1]; anterior = [hoje-14 .. hoje-8];
//   * variação = % inteira sobre a semana anterior (null quando a anterior é zero — sem base).

import { ehProdutivo } from "../tempo/config.js";
import { somaDias } from "../lib/datas.js";

const num = (x) => Number(x) || 0;

/** Ordem canônica dos cartões. */
export const SINAIS = [
  { id: "foco", nome: "Foco", unidade: "min", classe: "area-tempo" },
  { id: "paginas", nome: "Páginas", unidade: "pág", classe: "area-leitura" },
  { id: "estudo", nome: "Estudo", unidade: "min", classe: "area-estudo" },
  { id: "pedal", nome: "Pedal", unidade: "km", classe: "area-pedal" },
];

// ---------- mapas internos: data -> valor diário ----------
function mapaTempo(dados) {
  const m = {};
  for (const r of ((dados.tempo && dados.tempo.registros) || [])) {
    if (!r.data || !ehProdutivo(r.categoria)) continue;
    m[r.data] = (m[r.data] || 0) + num(r.minutos);
  }
  return m;
}
function mapaPaginas(dados) {
  const m = {};
  for (const s of ((dados.tempo && dados.tempo.sessoes) || [])) {
    if (!s.data) continue;
    m[s.data] = (m[s.data] || 0) + num(s.paginas);
  }
  return m;
}
function mapaPedal(dados) {
  const m = {};
  for (const s of ((dados.pedal && dados.pedal.saidas) || [])) {
    if (!s.data) continue;
    m[s.data] = (m[s.data] || 0) + num(s.distancia);
  }
  return m;
}

// Minutos de estudo por dia: SOMA de todos os registros (Tempo "Estudo" + sessões do Estudo).
// A sessão "espelhada" já teve os minutos copiados pelo servidor para o Tempo: entra só por lá, para não contar duas vezes.
// Alimenta o Pulso, a Faixa típica, a Tendência e as metas (analise.js).
function mapaEstudo(dados) {
  const m = {};
  for (const r of ((dados.tempo && dados.tempo.registros) || [])) if (r.data && r.categoria === "Estudo") m[r.data] = (m[r.data] || 0) + num(r.minutos);
  for (const s of ((dados.estudo && dados.estudo.sessoes) || [])) if (s.data && !s.espelhada) m[s.data] = (m[s.data] || 0) + num(s.minutos);
  return m;
}

/** Dias com estudo, para sequências: lançamento "Estudo" no Tempo ou sessão do Estudo. */
export function diasDeEstudo(dados) {
  const tempo = ((dados.tempo && dados.tempo.registros) || []).filter((r) => r.data && r.categoria === "Estudo" && num(r.minutos) > 0);
  const sessoes = ((dados.estudo && dados.estudo.sessoes) || []).filter((s) => s.data);
  return [...new Set([...tempo, ...sessoes].map((x) => x.data))];
}

const MAPAS = { foco: mapaTempo, paginas: mapaPaginas, pedal: mapaPedal, estudo: mapaEstudo };

// ---------- API pública ----------
/** Série de n dias fechados [hoje-n .. hoje-1] de um sinal, em ordem cronológica crescente. */
export function serieSinal(dados, hoje, id, n = 14) {
  const mapa = (MAPAS[id] || (() => ({})))((dados || {}));
  const out = [];
  for (let k = n; k >= 1; k--) out.push(mapa[somaDias(hoje, -k)] || 0);
  return out;
}

/** Soma o sinal num intervalo fechado de datas [ini..fim] — mesma fonte diária da série. */
export function somaSinal(dados, id, ini, fim) {
  const mapa = (MAPAS[id] || (() => ({})))((dados || {}));
  return Object.entries(mapa).reduce((t, [d, v]) => (d >= ini && d <= fim ? t + v : t), 0);
}

/** Totais das duas janelas móveis fechadas + variação %. delta null sem base anterior. */
export function resumoSinal(dados, hoje, id) {
  const mapa = (MAPAS[id] || (() => ({})))((dados || {}));
  const soma = (ini, fim) => Object.entries(mapa).reduce((t, [d, v]) => (d >= ini && d <= fim ? t + v : t), 0);
  const semana = soma(somaDias(hoje, -7), somaDias(hoje, -1));
  const anterior = soma(somaDias(hoje, -14), somaDias(hoje, -8));
  const delta = anterior > 0 ? Math.round(((semana - anterior) / anterior) * 100) : null;
  return { semana, anterior, delta };
}

/** Meta derivada do sistema existente para cada sinal — SEMPRE explícita sobre a origem.
 *  foco: nenhum alvo absoluto único existe hoje no app (o painel sempre mostrou sem meta) → null.
 *  páginas: meta diária de leitura (config.leitura.dia, fallback config.pag) semanalizada ×7.
 *  pedal: meta semanal própria (pedal.meta.semanaKm); a meta espelhada segue no bloco "Metas". */
export function metaSinal(dados, hoje, id) {
  const d = dados || {};
  if (id === "foco") return null;
  if (id === "paginas") {
    const cfg = (d.tempo && d.tempo.config) || {};
    const metaDia = Number(cfg.leitura && cfg.leitura.dia) || Number(cfg.pag) || 0;
    if (metaDia <= 0) return null;
    const alvo = metaDia * 7;
    const { semana } = resumoSinal(d, hoje, id);
    return { alvo, label: "meta " + metaDia + "/dia", pct: semana > 0 ? (semana / alvo) * 100 : null };
  }
  if (id === "pedal") {
    const meta = Number(d.pedal && d.pedal.meta && d.pedal.meta.semanaKm) || 0;
    if (meta <= 0) return null;
    const { semana } = resumoSinal(d, hoje, id);
    return { alvo: meta, label: "meta " + meta + " km/semana", pct: semana > 0 ? (semana / meta) * 100 : null };
  }
  return null;
}

/** Composição final: um objeto por cartão, na ordem canônica. */
export function pulsoSinais(dados, hoje) {
  return SINAIS.map((s) => {
    const serie = serieSinal(dados, hoje, s.id, 14);
    const res = resumoSinal(dados, hoje, s.id);
    const meta = metaSinal(dados, hoje, s.id);
    return {
      ...s,
      serie,                       // 14 pontos para a sparkline
      semana: res.semana,          // valor grande
      anterior: res.anterior,      // referência
      delta: res.delta,            // % vs semana anterior (null sem base)
      meta,                        // { alvo, label, pct } | null
      hoje: serie[serie.length - 1] || 0, // registro de ontem (último ponto da série)
    };
  });
}
