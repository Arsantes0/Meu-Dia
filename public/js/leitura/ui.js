// Peças visuais reutilizadas pelas abas.
import { h } from "../lib/dom.js";
import { n1, plural } from "../lib/formato.js";

export const pag = (n) => plural(n, "página", "páginas");

export function ritmoVisual(p) {
  if (p.futuro || p.passou || p.lidas >= p.meta) return null;
  const nec = Math.ceil(p.ritmoNec * 10) / 10, mx = Math.max(nec, p.q, p.ritmoAtual, 1);
  const lin = (rot, v, cor) => h("div", { class: "ritmo-lin" }, h("span", { class: "ritmo-r" }, rot),
    h("div", { class: "regua ritmo-b", "aria-hidden": "true" }, h("i", { style: `width:${v ? Math.max(2, Math.round((v / mx) * 100)) : 0}%;background:${cor}` })),
    h("b", { class: "ritmo-v" }, n1(v)));
  return h("div", { class: "ritmo" },
    h("div", { class: "ritmo-cab" }, h("span", { class: "mut" }, "Páginas por dia"), h("span", { class: "chip-d" }, plural(p.diasRest, "dia restante", "dias restantes"))),
    lin("Necessário", nec, nec > p.ritmoAtual + 1e-9 ? "var(--warn)" : "var(--ok)"),
    lin("Plano", p.q, "var(--mute)"),
    lin("Seu ritmo", p.ritmoAtual, "var(--primary)"),
    h("div", { class: "linha-info mut" }, `Ritmo ideal: ${Math.round(p.e0)} páginas lidas até ontem e ${Math.round(p.e1)} até hoje`));
}

export const regua = (pct, marca) => h("div", { class: "regua", "aria-hidden": "true" }, h("i", { "data-w": String(Math.max(0, Math.min(100, pct))) }), marca != null ? h("b", { class: "marca", "data-w": String(Math.max(0, Math.min(100, marca))) }) : null);
export const numero = (n, rot, cls) => h("div", {}, h("b", { class: cls || "" }, n), h("span", {}, rot));
export const campo = (rot, el) => h("label", {}, rot, el);
