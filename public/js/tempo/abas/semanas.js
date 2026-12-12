// Aba Semanas: semana × semana anterior e histórico das últimas 12 semanas.
import { chipVar, tabelaComp } from "../comparacao.js";
import { COR, PROD } from "../config.js";
import { soma } from "../dados.js";
import { addDias, minD, nDias, rotulo } from "../datas.js";
import { S, renderizar } from "../estado.js";
import { fmt } from "../formato.js";
import { calc, curto } from "../ui.js";
import { $ } from "../../lib/dom.js";

export function renderSemanas(mp, hoje, d0, iniAtual) {
  // Semana selecionada × anterior
  const ini = addDias(iniAtual, S.semOff * 7), fim = minD(addDias(ini, 6), hoje);
  $("semana").innerHTML = `<div class="nav">
      <button class="sec" data-ac="mudarSemana" data-a="-1">◀ Anterior</button>
      <b>${rotulo(ini)} a ${rotulo(fim)}${S.semOff === 0 ? " (atual)" : ""}</b>
      <button class="sec" data-ac="mudarSemana" data-a="1" ${S.semOff === 0 ? "disabled" : ""}>Próxima ▶</button></div>
    ${tabelaComp(mp, ini, fim, addDias(ini, -7), addDias(ini, -1), d0, hoje)}
    <div class="u-mt6">${S.semOff !== 0 ? `<button class="sec" data-ac="irSemana" data-a="0">Voltar à semana atual</button>` : ""}${calc("Como comparar", `${S.semOff === 0 ? "Semana atual parcial: use a média/dia para comparar. " : ""}Compara com a semana imediatamente anterior.`)}</div>`;

  renderHistorico(mp, hoje, iniAtual);
}

function renderHistorico(mp, hoje, iniAtual) {
  // Histórico: últimas 12 semanas — semanas sem nenhum registro ficam de fora da lista
  const NSEM = 12, tw = [];
  for (let k = 0; k <= NSEM; k++) {
    const i0 = addDias(iniAtual, -7 * k), f1 = minD(addDias(i0, 6), hoje), v = PROD.map((c) => soma(mp, i0, f1, c));
    tw.push({ k, i0, f1, v, t: v.reduce((s, x) => s + x, 0) });
  }
  const idx = [];
  for (let i = 0; i < NSEM; i++) if (tw[i].t > 0) idx.push(i);
  const mxH = Math.max(1, ...idx.map((i) => tw[i].t));
  $("hist").innerHTML = `<div class="leg hist-leg">${PROD.map((c) => `<span><i class="dot" data-bg="${COR[c]}"></i>${curto(c)}</span>`).join("")}</div>` +
    (idx.length ? idx.map((i) => {
      const w = tw[i], ant = tw[i + 1];
      const md = Math.round(w.t / nDias(w.i0, w.f1));
      // Variação pela média por dia (como nos cartões do topo): uma semana atual parcial não sai penalizada
      const chip = !w.t && !ant.t ? "" : chipVar(w.t, nDias(w.i0, w.f1), ant.t, nDias(ant.i0, ant.f1));
      const seg = w.v.map((x, j) => (x ? `<i data-flex="${x}" data-bg="${COR[PROD[j]]}" title="${PROD[j]}: ${fmt(x)}"></i>` : "")).join("");
      const larg = w.t ? Math.max(2, Math.round((w.t / mxH) * 100)) : 0;
      return `<div class="hist-lin clk ${w.k === -S.semOff ? "sel" : ""}" role="button" tabindex="0" data-ac="irSemana" data-a="${-w.k}">
        <div class="hist-topo"><span class="hist-sem">${rotulo(w.i0)}–${rotulo(w.f1)}${w.k === 0 ? ` <span class="mut">(atual)</span>` : ""}</span><span class="hist-tot"><b>${w.t ? fmt(w.t) : "0"}</b> ${chip}</span></div>
        <div class="hbar" aria-hidden="true"><div class="hstack" data-w="${larg}">${seg}</div></div>
        <div class="hist-meta mut">${w.t ? PROD.map((c, j) => (w.v[j] ? `${curto(c)} ${fmt(w.v[j])}` : "")).filter(Boolean).join(" · ") + ` · média ${fmt(md)}/dia` : "Sem registros"}</div></div>`;
    }).join("") : `<div class="mut">Nenhuma semana com registro ainda.</div>`) +
    `<div class="u-mt6">${calc("Como ler o histórico", "Toque numa semana para abrir. A seta compara a média por dia com a semana imediatamente anterior (assim uma semana atual parcial não sai penalizada). Semanas sem nenhum registro ficam fora da lista.")}</div>`;
}

export function mudarSemana(n) { S.semOff = Math.min(0, S.semOff + n); renderizar(); }
export function irSemana(o) { S.semOff = Math.min(0, o); renderizar(); $("semana").scrollIntoView({ behavior: "smooth", block: "center" }); }
