// ui-toasts.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { h } from "../lib/dom.js";

// ------- Toasts de ação (com Desfazer) -------
function garantirToasts() {
  let el = document.getElementById("foco-toasts");
  if (!el) {
    el = h("div", { id: "foco-toasts", class: "toasts", role: "status", "aria-live": "polite" });
    document.body.append(el);
  }
  return el;
}

function mostrarToast(msg, acao) {
  const fechar = () => {
    box.classList.add("saindo");
    clearTimeout(box._t);
    setTimeout(() => { try { box.remove(); } catch {} }, 240);
  };
  const box = h("div", { class: "toast" }, h("span", {}, msg));
  if (acao && typeof acao.onClick === "function") {
    box.append(h("button", { type: "button", class: "toast-desfazer", onclick: () => { acao.onClick(); fechar(); } }, acao.texto || "Desfazer"));
  }
  box._t = setTimeout(fechar, 5600);
  garantirToasts().append(box);
}



export { mostrarToast, garantirToasts };
