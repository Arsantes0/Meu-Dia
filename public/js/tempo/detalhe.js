// Detalhe ao tocar nos gráficos (mouse, toque e teclado).
import { $ } from "../lib/dom.js";

const detSel = {}; // id do gráfico -> item escolhido
function mostraDetalhe(el) {
  const caixa = el.closest("svg")?.parentElement; if (!caixa) return;
  const p = $("det-" + caixa.id); if (!p) return;
  caixa.querySelectorAll('[data-det][aria-pressed="true"]').forEach((x) => x.setAttribute("aria-pressed", "false"));
  el.setAttribute("aria-pressed", "true");
  detSel[caixa.id] = el.dataset.k; p.textContent = el.dataset.det; p.hidden = false;
}
export function restauraDetalhes() {
  for (const [id, k] of Object.entries(detSel)) {
    const el = document.querySelector(`#${id} [data-k="${k}"]`), p = $("det-" + id);
    if (el) { el.setAttribute("aria-pressed", "true"); p.textContent = el.dataset.det; } else p.hidden = true;
  }
}
document.addEventListener("click", (e) => { const el = e.target.closest?.("[data-det]"); if (el) mostraDetalhe(el); });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = e.target.closest?.("[data-det]"); if (el) { e.preventDefault(); mostraDetalhe(el); }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = e.target.closest?.(".hist-lin[data-ac]"); if (el) { e.preventDefault(); el.click(); }
});
// setas no mapa de calor (colunas = semanas, linhas = dias)
document.addEventListener("keydown", (e) => {
  const el = e.target.closest?.("#heat [data-det]"); if (!el) return;
  const d = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d === undefined) return;
  const l = [...document.querySelectorAll("#heat [data-det]")], n = l[l.indexOf(el) + d];
  if (n) { e.preventDefault(); l.forEach((x) => (x.tabIndex = -1)); n.tabIndex = 0; n.focus(); }
});
