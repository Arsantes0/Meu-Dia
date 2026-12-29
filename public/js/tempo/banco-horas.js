// Banco de horas (lógica pura): Estudo, Leitura e Atividade física rendem minutos para assistir; a Tela gasta.
import { PROD } from "./config.js";
import { addDias, maxD } from "./datas.js";

export const TAXA_PADRAO = 30; // minutos ganhos a cada 60 min feitos

// mp = minutos por dia e categoria · banco = { desde, taxa: { categoria: 0..120 } }
export function calcBanco(mp, banco, hoje, maxDias = 400) {
  let pontos = 0, pontosAntes = 0, gasto = 0, gastoHoje = 0, semTela = 0;
  for (let d = maxD(banco.desde, addDias(hoje, -(maxDias - 1))); d <= hoje; d = addDias(d, 1)) {
    for (const c of PROD) pontos += (mp[d]?.[c] || 0) * (banco.taxa?.[c] ?? TAXA_PADRAO);
    const tela = mp[d]?.["Tela"];
    gasto += tela || 0;
    if (d < hoje) { pontosAntes = pontos; if (tela === undefined) semTela++; }
    else gastoHoje = tela || 0;
  }
  const ganho = Math.floor(pontos / 60); // arredonda uma vez só, no total
  // minutos de cada categoria que, sozinha, zera a dívida (categorias com taxa 0 não ajudam)
  const paraZerar = {};
  if (ganho < gasto) for (const c of PROD) {
    const t = banco.taxa?.[c] ?? TAXA_PADRAO;
    if (t > 0) paraZerar[c] = Math.ceil((gasto * 60 - pontos) / t);
  }
  return { paraZerar, saldo: ganho - gasto, ganho, gasto, ganhoHoje: ganho - Math.floor(pontosAntes / 60), gastoHoje, semTela };
}

// Ordem das opções do marcador: menos minutos primeiro; empate segue a ordem usual das categorias (PROD).
export function ordemParaZerar(paraZerar) {
  return Object.entries(paraZerar).sort(([a, ma], [b, mb]) => (ma !== mb ? ma - mb : PROD.indexOf(a) - PROD.indexOf(b)));
}
