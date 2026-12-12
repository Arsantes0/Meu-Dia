// Peças visuais reutilizadas pelas abas.
import { ajustar, marcarDia, pular } from "./acoes.js";
import { D } from "./estado.js";
import { botaoLimpar, confirmar, h } from "../lib/dom.js";

export const campo = (rot, el) => h("label", {}, rot, el);

// Pular: 1º toque pergunta, 2º toque (em até 4 s) adia
export function btnPular(t) {
  if (!(t.ciclo > 0) || t.ultima === D.hoje) return null;
  return h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Pular: " + t.nome,
    title: "Pula até o próximo vencimento sem registrar como feita",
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

// Controles de edição rápida nas listas: prioridade com um toque e data inline.
export function btnPrioridade(t) {
  const prox = { Alta: "Média", "Média": "Baixa", Baixa: "Alta" };
  return h("button", { type: "button", class: "pill pill-prio " + ({ Alta: "alta", "Média": "media", Baixa: "baixa" }[t.prioridade] || ""),
    disabled: t.pend ? "" : false, title: "Toque para mudar a prioridade",
    "aria-label": "Prioridade: " + (t.prioridade || "sem prioridade") + " — toque para alterar",
    onclick: () => ajustar(t.id, "prioridade", prox[t.prioridade] || "Alta") }, t.prioridade || "Sem prioridade");
}
export const campoDataRapida = (t) => {
  const inp = h("input", { type: "date", class: "prazo-data", value: t.venc || "",
    disabled: t.pend ? "" : false, "aria-label": "Data de vencimento de " + t.nome, title: "Toque para escolher; deixe em branco para sem data",
    onchange: (e) => ajustar(t.id, "venc", e.target.value || null) });
  const limpar = t.venc && !t.pend ? botaoLimpar(inp, "a data de " + t.nome) : null;
  return h("span", { class: "prazo-rapido" }, inp, limpar);
};
