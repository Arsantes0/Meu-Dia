// Aba Meu dia: o que é prioridade hoje, busca/criação, ordenação e gráfico em dia × pendentes.
import { grupoRecolhido, itemHoje } from "./hoje.js";
import { excluirLote, marcarDia, tirarDoDiaLote } from "../acoes.js";
import { atrasada, ehManut, ehRotina, feitaHoje, noMeuDia, rotuloRepete, temColuna } from "../dados.js";
import { D, S, anunciar, fecharEdicao, renderizar } from "../estado.js";
import { alcaArrastar, barraOrdem, botoesMover, comparador, ordemSalva, sincronizaRotina } from "../ordem.js";
import { fmt } from "../../lib/datas.js";
import { $, confirmar, h } from "../../lib/dom.js";
import { plural } from "../../lib/formato.js";
import { passaBusca } from "../../lib/busca-tarefa.js";
import { painelImpulso } from "./impulso.js";

/* (o CSS que estava aqui foi para tarefas.css: a CSP não permite injetar <style>) */

export const tDia = h("button", { role: "tab", id: "t-dia", "aria-selected": "false", "aria-controls": "app" }, "Meu dia");

const diaBusca = h("input", { name: "nome", maxlength: 200, autocomplete: "off", placeholder: "Buscar ou criar tarefa", "aria-label": "Buscar ou criar tarefa", style: "flex:1 1 200px" });
const diaVer = h("button", { type: "button", class: "btn sec peq" }, "Escolher das existentes");
const diaOpcoes = h("div", {});
export const caixaDia = h("div", {}, diaVer, diaOpcoes);
caixaDia.hidden = true;

export function opcoesDia() {
  const q = diaBusca.value.trim().toLocaleLowerCase("pt-BR");
  diaVer.textContent = S.listaAberta ? "Fechar lista" : "Escolher das existentes";
  if (!q && !S.listaAberta) return diaOpcoes.replaceChildren();
  const lista = D.tarefas
    .filter((t) => !noMeuDia(t) && !t.pend && t.status !== "Feito" && [t.nome, t.tipo, ...t.comodos].join(" ").toLocaleLowerCase("pt-BR").includes(q))
    .sort((a, b) => (a.venc || "9999").localeCompare(b.venc || "9999"));
  diaOpcoes.replaceChildren(...(lista.length ? lista.map((t) => h("div", { class: "item dia-op" },
    h("div", { class: "corpo" }, h("div", { class: "nome" }, t.nome),
      h("div", { class: "meta" }, [t.ciclo ? "↻ " + rotuloRepete(t) : "Uma vez só", t.venc ? (atrasada(t) ? "pendente desde " : "vence ") + fmt(t.venc) : "sem data", t.tipo, ...t.comodos].filter(Boolean).join(" · "))),
    h("button", { type: "button", class: "btn sec peq", "aria-label": "Adicionar ao meu dia: " + t.nome, onclick: () => marcarDia(t.id, true) }, "＋ Meu dia")))
    : [h("p", { class: "vazio" }, q ? "Nenhuma tarefa encontrada." : "Não há mais tarefas para adicionar.")]));
}

// (a criação rápida pelo Meu dia foi removida — usa-se o formulário Nova tarefa das outras abas)

function grafico() {
  const abertas = D.tarefas.filter((t) => t.status !== "Feito");
  const comData = abertas.filter((t) => t.venc), semData = abertas.length - comData.length;
  const chave = (cls) => h("span", { class: "g-chave " + cls, "aria-hidden": "true" });
  const linha = (nome, lista) => {
    if (!lista.length) return null;
    const ruins = lista.filter(atrasada).length, boas = lista.length - ruins;
    const parte = (n, cls, rot) => (n ? h("i", { class: cls, style: "flex:" + n + " 1 0", title: nome + ": " + n + " " + rot + " (" + Math.round((n / lista.length) * 100) + "%)" }) : null);
    return h("div", { class: "g-linha" },
      h("div", { class: "g-rotulo" }, h("b", {}, nome),
        h("span", {}, chave("g-ok"), "✓ " + boas + " em dia   ", chave("g-bad"), "▼ " + plural(ruins, "pendente", "pendentes"))),
      h("div", { class: "g-barra", role: "img", "aria-label": nome + ": " + boas + " em dia, " + ruins + " pendentes" },
        parte(boas, "g-ok", "em dia"), parte(ruins, "g-bad", "pendentes")));
  };
  return h("section", { class: "painel grafico" },
    h("h2", {}, "Em dia × pendentes"),
    h("div", { class: "meta" }, "Tarefas em aberto com vencimento" + (semData ? " · " + semData + " sem data fora do gráfico" : "")),
    comData.length ? [linha("Todas", comData), linha("Rotina", comData.filter(ehRotina)), linha("Manutenção", comData.filter(ehManut)), linha("Uma vez só", comData.filter((t) => !t.ciclo))]
      : h("p", { class: "vazio" }, "Nenhuma tarefa com vencimento."));
}
/* (o CSS que estava aqui foi para tarefas.css: a CSP não permite injetar <style>) */

// Tarefas em aberto que vencem hoje e ainda não estão no Meu dia
const vencemHoje = () => D.tarefas.filter((t) => t.venc === D.hoje && !t.pend && t.status !== "Feito" && !feitaHoje(t) && !noMeuDia(t));
let adicionandoHoje = false;
async function adicionarVencemHoje() {
  if (adicionandoHoje) return;
  const lista = vencemHoje(); if (!lista.length) return;
  adicionandoHoje = true; renderizar();
  try { for (const t of lista) await marcarDia(t.id, true); }
  finally { adicionandoHoje = false; renderizar(); }
  anunciar(`${lista.length === 1 ? "1 tarefa que vence hoje foi adicionada" : lista.length + " tarefas que vencem hoje foram adicionadas"} ao Meu dia.`);
}
function botaoVencemHoje() {
  if (!temColuna()) return null;
  const n = vencemHoje().length;
  if (!n && !adicionandoHoje) return null;
  return h("div", { class: "acoes u-mt8" },
    h("button", { type: "button", class: "btn sec", disabled: adicionandoHoje ? "" : false, onclick: adicionarVencemHoje },
      adicionandoHoje ? "Adicionando…" : `＋ Adicionar as que vencem hoje (${n})`));
}

// Seleção em lote: marcar várias tarefas do dia e tirá-las do Meu dia ou excluí-las de uma vez.
const sairSelecao = () => { S.selMode = false; S.sel = new Set(); };
function barraLote(doDia) {
  if (!S.selMode) {
    if (doDia.length < 2) return null;
    return h("div", { class: "acoes u-mt8" }, h("button", { type: "button", class: "btn sec peq", onclick: () => { S.selMode = true; S.sel = new Set(); fecharEdicao(); renderizar(); } }, "☑ Selecionar várias"));
  }
  const ids = [...S.sel], n = ids.length, todas = doDia.filter((t) => !t.pend).map((t) => t.id), tudo = n > 0 && n === todas.length;
  const sufixo = n ? " (" + n + ")" : "";
  return h("div", { class: "barra-lote", role: "group", "aria-label": "Ações para as tarefas selecionadas" },
    h("span", { class: "meta" }, n === 0 ? "Marque as tarefas que quer remover." : n === 1 ? "1 selecionada" : n + " selecionadas"),
    h("button", { type: "button", class: "btn sec peq", onclick: () => { S.sel = tudo ? new Set() : new Set(todas); renderizar(); } }, tudo ? "Limpar seleção" : "Selecionar todas"),
    h("button", { type: "button", class: "btn sec peq", disabled: n ? false : "", onclick: async () => { sairSelecao(); await tirarDoDiaLote(ids); } }, "Tirar do Meu dia" + sufixo),
    h("button", { type: "button", class: "btn perigo peq", disabled: n ? false : "", title: "Exclui a tarefa de vez (fica na lixeira do Notion)",
      onclick: (e) => confirmar(e.currentTarget, async () => { sairSelecao(); await excluirLote(ids); }, "Confirmar exclusão" + sufixo + "?") }, "Excluir" + sufixo),
    h("button", { type: "button", class: "btn sec peq", onclick: () => { sairSelecao(); renderizar(); } }, "Cancelar"));
}

export function telaDia() {
  const baseTarefas = () => (S.busca ? D.tarefas.filter((t) => passaBusca(t, S.busca)) : D.tarefas);
  const doDia = baseTarefas().filter(noMeuDia);
  if (S.selMode) { const vivos = new Set(D.tarefas.map((t) => t.id)); S.sel = new Set([...S.sel].filter((id) => vivos.has(id))); } // some o que já foi removido
  if (!S.modoEscolhido) S.modoOrdem = "rotina"; // aparelho novo: o padrão é sempre "Minha rotina"
  if (S.modoOrdem === "rotina") sincronizaRotina(doDia.map((t) => t.id));
  const feita = (t) => feitaHoje(t) || t.status === "Feito";
  doDia.sort(comparador(feita));
  S.ultimaIds = doDia.filter((t) => !feita(t)).map((t) => t.id);
  const n = doDia.filter(feita).length;
  const abertaPrimeira = doDia.find((t) => !feita(t));
  $("resumo").textContent = (doDia.length ? n + " de " + doDia.length + " do meu dia concluídas" : "Seu dia está em branco") + (abertaPrimeira && S.modoOrdem === "rotina" ? " · próxima: " + abertaPrimeira.nome : "");
  const elDe = (t) => {
    const el = itemHoje(t);
    if (S.selMode) {   // modo seleção: caixa de marcar no lugar de alça, ▲▼ e ✕
      el.prepend(h("input", { type: "checkbox", class: "sel-lote", "aria-label": "Selecionar: " + t.nome, checked: S.sel.has(t.id) ? "" : false, disabled: t.pend ? "" : false,
        onchange: (e) => { if (e.target.checked) S.sel.add(t.id); else S.sel.delete(t.id); renderizar(); } }));
      return el;
    }
    const aberta = S.editId !== t.id && !feita(t) && S.ultimaIds.length > 1;
    if (aberta) { el.dataset.arr = t.id; if (!t.pend) el.prepend(alcaArrastar(t)); }
    if (S.editId !== t.id && S.modoOrdem === "manual" && !feita(t)) el.append(botoesMover(t));
    if (S.editId !== t.id) el.append(h("button", { type: "button", class: "btn sec peq tirar-dia", disabled: t.pend ? "" : false, "aria-label": "Tirar do meu dia: " + t.nome, title: "Tirar do meu dia", onclick: () => marcarDia(t.id, false) }, "✕"));
    return el;
  };
  const itens = doDia.filter((t) => !feita(t)).map(elDe);
  const concluidas = doDia.filter(feita);
  const grupoFeitas = grupoRecolhido("Concluídas do dia", concluidas.map(elDe), concluidas.some((t) => t.id === S.editId));
  const aviso = temColuna() ? null : h("div", { class: "erro" }, 'Para usar o Meu dia, crie na base de tarefas do Notion uma coluna chamada "Meu dia", do tipo Data. Depois toque em Atualizar.');
  return [aviso, painelImpulso(), botaoVencemHoje(), barraLote(doDia), barraOrdem(doDia.length), ...(itens.length ? itens : [h("p", { class: "vazio" }, doDia.length ? "Tudo concluído por hoje. 🎉" : "Toque em ＋ Meu dia nas tarefas para adicioná-las aqui.")]), ...grupoFeitas, grafico()].filter(Boolean);
}
tDia.onclick = () => { S.aba = "dia"; try { history.replaceState(null, "", "#dia"); } catch {} fecharEdicao(); renderizar(); };
diaBusca.addEventListener("input", opcoesDia);
diaVer.onclick = () => { S.listaAberta = !S.listaAberta; opcoesDia(); };
// volta ao estado inicial quando a sessão termina
export function reiniciaDia() { sairSelecao(); S.listaAberta = false; diaOpcoes.replaceChildren(); caixaDia.hidden = true; }
