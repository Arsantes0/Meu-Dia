// Abas da página.
import { ABAS } from "./config.js";
import { S, renderizar } from "./estado.js";
import { ls } from "./ls.js";
import { $ } from "../lib/dom.js";

export function mostrarAba() {
  if (S.aba === "semanas" || S.aba === "meses") S.aba = "historico"; // legado: Semanas/Meses viraram Histórico
  if (!ABAS.some(([k]) => k === S.aba)) S.aba = "hoje";
  document.querySelectorAll("[data-tab]").forEach((el) => { el.hidden = el.dataset.tab !== S.aba; });
  const caixa = $("tabs");
  caixa.setAttribute("role", "tablist");
  caixa.innerHTML = ABAS.map(([k, n]) => `<button role="tab" aria-controls="app"${k === S.aba ? ' aria-current="page" aria-selected="true"' : ' aria-selected="false"'} class="${k === S.aba ? "on" : ""}" data-ac="irAba" data-a="${k}">${n}</button>`).join("");
}
export function irAba(k) { S.aba = k; ls.set("tempo_aba", k); try { history.replaceState(null, "", "#" + k); } catch {} mostrarAba(); renderizar(); window.scrollTo(0, 0); }
