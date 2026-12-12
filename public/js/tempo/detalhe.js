// Detalhe ao tocar nos gráficos (mouse, toque e teclado).
import { $ } from "../lib/dom.js";

const detSel = {}; // id do gráfico -> item escolhido
function mostraDetalhe(el) {
  const caixa = el.closest("svg")?.parentElement; if (!caixa) return;
  const p = $("det-" + caixa.id); if (!p) return;
  caixa.querySelectorAll('[data-det][aria-pressed="true"]').forEach((x) => x.setAttribute("aria-pressed", "false"));
  el.setAttribute("aria-pressed", "true");
  detSel[caixa.id] = el.dataset.k; p.textContent = el.dataset.det; p.hidden = false;
  // Link direto do dia (mapa de calor): copia um endereço #dia=AAAA-MM-DD
  if (caixa.id === "heat" && el.dataset.k) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "sec peq"; b.textContent = "🔗 Copiar link do dia";
    b.addEventListener("click", () => {
      const url = location.origin + location.pathname + "#dia=" + el.dataset.k;
      const ok = () => { b.textContent = "Link copiado ✔"; setTimeout(() => { b.textContent = "🔗 Copiar link do dia"; }, 2500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok).catch(() => prompt("Copie este link:", url));
      else prompt("Copie este link:", url);
    });
    p.appendChild(document.createTextNode(" ")); p.appendChild(b);
  }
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

// ----- Dica flutuante ao toque: dá o mesmo texto do <title> perto do dedo (celular não tem hover) -----
let dicaEl = null, dicaTimer = 0;
function mostrarDica(texto, x, y) {
  if (!dicaEl) {
    dicaEl = document.createElement("div");
    dicaEl.className = "hm-tip";
    dicaEl.setAttribute("role", "status");
    document.body.append(dicaEl);
  }
  const pad = 8, vw = window.innerWidth, vh = window.innerHeight;
  dicaEl.textContent = texto;
  dicaEl.style.left = "0px"; dicaEl.style.top = "0px"; // posição provisória para medir
  const r = dicaEl.getBoundingClientRect();
  const left = Math.min(Math.max(x, r.width / 2 + pad), vw - r.width / 2 - pad);
  let top = y - r.height - 12;
  if (top < pad) top = Math.min(y + 16, vh - r.height - pad);
  dicaEl.style.left = Math.round(left - r.width / 2) + "px";
  dicaEl.style.top = Math.round(top) + "px";
  dicaEl.classList.add("vis");
  clearTimeout(dicaTimer);
  dicaTimer = setTimeout(() => dicaEl.classList.remove("vis"), 2600);
}
document.addEventListener("click", (e) => {
  const alvo = e.target.closest?.("[data-det]") || e.target.closest?.(".comp i[title], .hbar i[title], .pips i[title]");
  if (!alvo) return;
  const texto = (alvo.dataset && alvo.dataset.det) ? alvo.dataset.det : alvo.title;
  if (texto) mostrarDica(texto, e.clientX ?? 0, e.clientY ?? 0);
});
