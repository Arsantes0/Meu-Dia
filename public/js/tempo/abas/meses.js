// Aba Meses: mês × mês anterior.
import { tabelaComp } from "../comparacao.js";
import { MESES } from "../config.js";
import { addDias, addMes, minD } from "../datas.js";
import { S, renderizar } from "../estado.js";
import { htmlMetasPeriodo } from "../periodo.js";
import { $ } from "../../lib/dom.js";

export function renderMeses(mp, hoje, d0) {
  const mm = $("metas-periodo"); if (mm) mm.innerHTML = htmlMetasPeriodo(mp, hoje);
  // Mês selecionado × anterior
  const mIni = addMes(hoje, S.mesOff), mFim = minD(addDias(addMes(mIni, 1), -1), hoje), pIni = addMes(mIni, -1);
  $("mes").innerHTML = `<div class="nav">
      <button class="sec" data-ac="mudarMes" data-a="-1">◀ Anterior</button>
      <b>${MESES[+mIni.slice(5, 7) - 1]}/${mIni.slice(0, 4)}${S.mesOff === 0 ? " (atual)" : ""}</b>
      <button class="sec" data-ac="mudarMes" data-a="1" ${S.mesOff === 0 ? "disabled" : ""}>Próximo ▶</button></div>
    ${tabelaComp(mp, mIni, mFim, pIni, addDias(mIni, -1), d0, hoje)}
    <div class="u-mt6 mut" >${S.mesOff === 0 ? "Mês atual parcial: use a média/dia para comparar. " : ""}Compara com o mês anterior ao selecionado.</div>`;

}
export function mudarMes(n) { S.mesOff = Math.min(0, S.mesOff + n); renderizar(); }
