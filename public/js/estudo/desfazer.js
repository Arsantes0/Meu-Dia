// Aviso temporário com opção de desfazer ações destrutivas (apagar sessão, descartar cronômetro, apagar autoavaliação).
// Reaproveita os botões .btn/.peq e as variáveis de tema; fica fora do fluxo visual da página.
import { h } from "../lib/dom.js";

let toast = null, timer = null, aoDesfazer = null;

function raiz() {
  if (toast && toast.isConnected) return toast;
  const el = h("div", {
    role: "status", "aria-live": "polite",
    style: "position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);transform:translateX(-50%);z-index:999;display:none;align-items:center;gap:10px;background:var(--ink,#14181f);color:var(--paper,#fff);padding:10px 14px;border-radius:12px;font-size:.95rem;box-shadow:0 6px 24px rgba(0,0,0,.35);max-width:min(92vw,540px)",
  },
    h("span", { id: "dz-txt", style: "flex:1 1 auto" }),
    h("button", { type: "button", class: "btn sec peq", id: "dz-btn", style: "white-space:nowrap" }, "Desfazer"));
  document.body.appendChild(el);
  el.querySelector("#dz-btn").addEventListener("click", executar);
  toast = el;
  return el;
}

export function oferecerDesfazer(texto, fn, ms = 20000) {
  const el = raiz();
  el.querySelector("#dz-txt").textContent = texto;
  el.style.display = "flex";
  aoDesfazer = fn;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { el.style.display = "none"; aoDesfazer = null; }, ms);
}

function executar() {
  if (timer) clearTimeout(timer);
  if (toast) toast.style.display = "none";
  const fn = aoDesfazer;
  aoDesfazer = null;
  if (fn) fn();
}

export function cancelarDesfazer() {
  if (timer) clearTimeout(timer);
  if (toast) toast.style.display = "none";
  aoDesfazer = null;
}
