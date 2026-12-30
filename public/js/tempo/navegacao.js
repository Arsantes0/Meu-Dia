// Abas da página.
import { ABAS } from "./config.js";
import { S, renderizar } from "./estado.js";
import { ls } from "../lib/ls.js";
import { $ } from "../lib/dom.js";

export function mostrarAba() {
  // legado: as abas antigas viraram os detalhes de Progresso
  if (["semanas", "meses", "historico", "analises"].includes(S.aba)) { S.aba = "metas"; $("tempo-detalhes").open = true; }
  if (S.aba !== "ajustes" && !ABAS.some(([k]) => k === S.aba)) S.aba = "hoje";
  document.querySelectorAll("[data-tab]").forEach((el) => { el.hidden = el.dataset.tab !== S.aba; });
  const caixa = $("tabs");
  caixa.setAttribute("role", "tablist");
  caixa.innerHTML = ABAS.map(([k, n]) => `<button role="tab" aria-controls="app"${k === S.aba ? ' aria-current="page" aria-selected="true"' : ' aria-selected="false"'} class="${k === S.aba ? "on" : ""}" data-ac="irAba" data-a="${k}">${n}</button>`).join("");
}
export function irAba(k) { S.aba = k; ls.set("tempo_aba", k); try { history.replaceState(null, "", "#" + k); } catch {} mostrarAba(); renderizar(); window.scrollTo(0, 0); }
// Navegação por teclado entre as abas (← → Home End), padrão roving tabindex
document.addEventListener("keydown", (e) => {
  if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
  const b = e.target.closest?.("#tabs button[data-ac=\"irAba\"]");
  if (!b) return;
  const bs = [...document.querySelectorAll("#tabs button[data-ac=\"irAba\"]")];
  const i0 = bs.indexOf(b);
  const j = e.key === "ArrowRight" ? (i0 + 1) % bs.length
    : e.key === "ArrowLeft" ? (i0 - 1 + bs.length) % bs.length
    : e.key === "Home" ? 0 : bs.length - 1;
  e.preventDefault();
  bs[j].focus();
  bs[j].click();
});
