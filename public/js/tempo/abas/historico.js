// Aba Histórico: une Semanas e Meses numa só tela com alternador (Fase 4 da reorganização).
import { renderSemanas } from "./semanas.js";
import { renderMeses } from "./meses.js";
import { S } from "../estado.js";
import { $ } from "../../lib/dom.js";

let ligado = false;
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
  bSem.addEventListener("click", () => aplic("sem"));
  bMes.addEventListener("click", () => aplic("mes"));
  // Link antigo (#meses) abre direto na visão de mês
  if (String(location.hash || "") === "#meses") aplic("mes");
  else aplic(S.histModo || "sem");
}

export function renderHistorico(mp, hoje, d0, iniAtual) {
  initToggle();
  if (S.histModo === "mes") renderMeses(mp, hoje, d0);
  else renderSemanas(mp, hoje, d0, iniAtual);
}
