// Faixa "dívida a zerar": resume as pendências vencidas das páginas Tarefas e Casa.
// Tom: mostrar a pilha como algo que se derruba aos poucos (e festejar quando está zerada).
import { h } from "./dom.js";
import { plural } from "./formato.js";

export function faixaDivida(n, feitosHoje = 0, subtitulo = "") {
  n = Number(n) || 0;
  const titulos = n > 0
    ? `💳 Dívida a zerar: ${plural(n, "pendência", "pendências")}`
    : "✅ Dívida zerada — nada vencido por aqui";
  return h("div", { class: "faixa-divida" + (n > 0 ? "" : " fd-ok") },
    h("div", { class: "fd-topo" }, h("span", { class: "fd-tit" }, titulos)),
    subtitulo ? h("p", { class: "fd-sub mut" }, subtitulo) : null,
    n > 0 ? h("p", { class: "fd-mut mut" }, feitosHoje > 0
      ? `Você já resolveu ${plural(feitosHoje, "item", "itens")} hoje — cada conclusão derruba essa pilha.`
      : "Comece pela mais rápida: tirar o primeiro item destrava o resto.")
      : h("p", { class: "fd-mut mut" }, "Zero pendências vencidas — mantenha a lista sempre assim."));
}
