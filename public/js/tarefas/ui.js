// Peças visuais reutilizadas pelas abas.
import { marcarDia, pular } from "./acoes.js";
import { D } from "./estado.js";
import { confirmar, h } from "../lib/dom.js";

export const campo = (rot, el) => h("label", {}, rot, el);

// Pular: 1º toque pergunta, 2º toque (em até 4 s) adia
export function btnPular(t) {
  if (!(t.ciclo > 0) || t.ultima === D.hoje) return null;
  return h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Pular: " + t.nome,
    onclick: (e) => confirmar(e.currentTarget, () => pular(t.id)) }, "Pular");
}
// Botão de colocar/tirar do Meu dia (só aparece se a coluna "Meu dia" existir no Notion)
export function btnDia(t) {
  if (t.meuDia === undefined) return null;
  const dentro = t.meuDia === D.hoje;
  if (!dentro && t.status === "Feito") return null;
  return h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-pressed": String(dentro),
    "aria-label": (dentro ? "Tirar do meu dia: " : "Adicionar ao meu dia: ") + t.nome, title: dentro ? "Tocar para tirar do meu dia" : false,
    onclick: () => marcarDia(t.id, !dentro) }, dentro ? "✓ No meu dia" : "＋ Meu dia");
}
