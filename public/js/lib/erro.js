// Faixa de aviso no topo da página (elemento #erro).
import { $, h } from "./dom.js";

export function mostrarErro(e) { $("erro").replaceChildren(e ? h("div", { class: "erro", role: "alert" }, h("span", {}, e.message || e), h("button", { type: "button", class: "fechar", "aria-label": "Fechar aviso", onclick: () => mostrarErro(null) }, "✕")) : ""); }
export const erroAtual = () => $("erro").querySelector("span")?.textContent;
