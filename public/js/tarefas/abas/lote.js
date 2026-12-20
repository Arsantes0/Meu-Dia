// Seleção em lote (Meu dia e Todas): marcar várias tarefas e excluí-las — ou, no Meu dia, tirá-las do dia — de uma vez.
import { excluirLote, tirarDoDiaLote } from "../acoes.js";
import { D, S, fecharEdicao, renderizar } from "../estado.js";
import { confirmar, h } from "../../lib/dom.js";

export const sairSelecao = () => { S.selMode = false; S.sel = new Set(); S.selAba = null; };
// O modo vale só para a aba em que foi ligado: ao trocar de aba ele se desfaz.
export function selAtivo() {
  if (S.selMode && S.selAba !== S.aba) sairSelecao();
  return S.selMode;
}
// Caixa de marcar que entra no começo de cada tarefa enquanto o modo seleção está ligado.
export const caixaSelecao = (t) => h("input", { type: "checkbox", class: "sel-lote", "aria-label": "Selecionar: " + t.nome, checked: S.sel.has(t.id) ? "" : false, disabled: t.pend ? "" : false,
  onchange: (e) => { if (e.target.checked) S.sel.add(t.id); else S.sel.delete(t.id); renderizar(); } });

// opcoes.tirar: mostra "Tirar do Meu dia" (só faz sentido no Meu dia).
// opcoes.todas: ids que "Selecionar todas" marca (omitido = sem esse botão).
export function barraLote(lista, opcoes = {}) {
  if (!selAtivo()) {
    if (lista.length < 2) return null;
    return h("div", { class: "acoes u-mt8" }, h("button", { type: "button", class: "btn sec peq", onclick: () => { S.selMode = true; S.selAba = S.aba; S.sel = new Set(); fecharEdicao(); renderizar(); } }, "☑ Selecionar várias"));
  }
  const vivos = new Set(D.tarefas.map((t) => t.id));
  S.sel = new Set([...S.sel].filter((id) => vivos.has(id))); // some o que já foi removido
  const ids = [...S.sel], n = ids.length, todas = opcoes.todas || [], tudo = n > 0 && todas.length > 0 && todas.every((id) => S.sel.has(id));
  const sufixo = n ? " (" + n + ")" : "";
  return h("div", { class: "barra-lote", role: "group", "aria-label": "Ações para as tarefas selecionadas" },
    h("span", { class: "meta" }, n === 0 ? "Marque as tarefas que quer remover." : n === 1 ? "1 selecionada" : n + " selecionadas"),
    todas.length ? h("button", { type: "button", class: "btn sec peq", onclick: () => { S.sel = tudo ? new Set() : new Set(todas); renderizar(); } }, tudo ? "Limpar seleção" : "Selecionar todas") : null,
    opcoes.tirar ? h("button", { type: "button", class: "btn sec peq", disabled: n ? false : "", onclick: async () => { sairSelecao(); await tirarDoDiaLote(ids); } }, "Tirar do Meu dia" + sufixo) : null,
    h("button", { type: "button", class: "btn perigo peq", disabled: n ? false : "", title: "Exclui a tarefa de vez (fica na lixeira do Notion)",
      onclick: (e) => confirmar(e.currentTarget, async () => { sairSelecao(); await excluirLote(ids); }, "Confirmar exclusão" + sufixo + "?") }, "Excluir" + sufixo),
    h("button", { type: "button", class: "btn sec peq", onclick: () => { sairSelecao(); renderizar(); } }, "Cancelar"));
}
