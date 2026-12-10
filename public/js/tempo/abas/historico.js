// Aba Histórico: une Semanas e Meses numa só tela com alternador (Fase 4 da reorganização).
import { renderSemanas } from "./semanas.js";
import { renderMeses } from "./meses.js";
import { S, renderizar } from "../estado.js";
import { $ } from "../../lib/dom.js";
import { ls } from "../ls.js";

let ligado = false;

function modoInicial() {
  const s = ls.get("tempo_hist_modo", null);
  return s === "mes" || s === "sem" ? s : (S.histModo || "sem");
}
function initToggle() {
  if (ligado) return;
  const bSem = $("his-sem"), bMes = $("his-mes");
  if (!bSem || !bMes) return;
  ligado = true;
  const aplic = (m) => {
    S.histModo = m;
    document.querySelectorAll("[data-his]").forEach((el) => { el.hidden = el.dataset.his !== m; });
    bSem.setAttribute("aria-selected", String(m === "sem"));
    bMes.setAttribute("aria-selected", String(m === "mes"));
  };
  bSem.addEventListener("click", () => { ls.set("tempo_hist_modo", "sem"); aplic("sem"); renderizar(); });
  bMes.addEventListener("click", () => { ls.set("tempo_hist_modo", "mes"); aplic("mes"); renderizar(); });
  // Link antigo (#meses) abre direto na visão de mês; senão retoma a última escolha salva
  if (String(location.hash || "") === "#meses") aplic("mes");
  else aplic(modoInicial());
}

export function renderHistorico(mp, hoje, d0, iniAtual) {
  initToggle();
  if (S.histModo === "mes") renderMeses(mp, hoje, d0);
  else renderSemanas(mp, hoje, d0, iniAtual);
}
