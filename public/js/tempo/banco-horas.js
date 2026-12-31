// Banco de horas (lógica pura): Estudo, Leitura e Atividade física rendem minutos para assistir; Assistir gasta.
import { PROD } from "./config.js";
import { addDias, maxD } from "./datas.js";

export const TAXA_PADRAO = 30; // minutos ganhos a cada 60 min feitos

// mp = minutos por dia e categoria · banco = { desde, taxa: { categoria: 0..120 } }
// Acumula desde a data de início (sobras e dívidas passam de uma semana para outra),
// até o limite do histórico que o app carrega (400 dias).
export function calcBanco(mp, banco, hoje, maxDias = 400, extra = 0) { // extra: saldo dos portais
  let pontos = 0, pontosAntes = 0, gasto = 0, gastoHoje = 0, semAssistir = 0;
  const inicio = maxD(banco.desde, addDias(hoje, -(maxDias - 1)));
  for (let d = inicio; d <= hoje; d = addDias(d, 1)) {
    for (const c of PROD) pontos += (mp[d]?.[c] || 0) * (banco.taxa?.[c] ?? TAXA_PADRAO);
    const assistir = mp[d]?.["Assistir"];
    gasto += assistir || 0;
    if (d < hoje) { pontosAntes = pontos; if (assistir === undefined) semAssistir++; }
    else gastoHoje = assistir || 0;
  }
  const ganho = Math.floor(pontos / 60); // arredonda uma vez só, no total
  // minutos de cada categoria que, sozinha, zera a dívida (categorias com taxa 0 não ajudam)
  const paraZerar = {};
  if (ganho + extra < gasto) for (const c of PROD) {
    const t = banco.taxa?.[c] ?? TAXA_PADRAO;
    if (t > 0) paraZerar[c] = Math.ceil(((gasto - extra) * 60 - pontos) / t);
  }
  return { paraZerar, saldo: ganho - gasto + extra, ganho, gasto, ganhoHoje: ganho - Math.floor(pontosAntes / 60), gastoHoje, semAssistir };
}

// Ordem das opções do marcador: menos minutos primeiro; empate segue a ordem usual das categorias (PROD).
export function ordemParaZerar(paraZerar) {
  return Object.entries(paraZerar).sort(([a, ma], [b, mb]) => (ma !== mb ? ma - mb : PROD.indexOf(a) - PROD.indexOf(b)));
}
