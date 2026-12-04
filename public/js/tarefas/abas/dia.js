// Aba Meu dia: o que é prioridade hoje, busca/criação, ordenação e gráfico em dia × atrasadas.
import { itemHoje } from "./hoje.js";
import { marcarDia } from "../acoes.js";
import { R } from "../config.js";
import { atrasada, ehManut, ehRotina, feitaHoje, noMeuDia, nomeCiclo, temColuna, troca } from "../dados.js";
import { D, S, fecharEdicao, renderizar } from "../estado.js";
import { alcaArrastar, barraOrdem, botoesMover, comparador, ordemSalva } from "../ordem.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "../sync.js";
import { fmt } from "../../lib/datas.js";
import { $, h } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { plural } from "../../lib/formato.js";

/* (o CSS que estava aqui foi para tarefas.css: a CSP não permite injetar <style>) */

export const tDia = h("button", { role: "tab", id: "t-dia", "aria-selected": "false" }, "Meu dia");

const diaBusca = h("input", { name: "nome", maxlength: 200, autocomplete: "off", placeholder: "Buscar ou criar tarefa", "aria-label": "Buscar ou criar tarefa", style: "flex:1 1 200px" });
const diaForm = h("form", { class: "novo" }, diaBusca, h("button", { class: "btn" }, "Criar"));
const diaVer = h("button", { type: "button", class: "btn sec peq" }, "Escolher das existentes");
const diaOpcoes = h("div", {});
export const caixaDia = h("div", {}, diaForm, diaVer, diaOpcoes);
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
      h("div", { class: "meta" }, [t.ciclo ? "↻ " + nomeCiclo(t.ciclo) : "Pontual", t.venc ? (atrasada(t) ? "atrasada desde " : "vence ") + fmt(t.venc) : "sem data", t.tipo, ...t.comodos].filter(Boolean).join(" · "))),
    h("button", { type: "button", class: "btn sec peq", "aria-label": "Adicionar ao meu dia: " + t.nome, onclick: () => marcarDia(t.id, true) }, "＋ Meu dia")))
    : [h("p", { class: "vazio" }, q ? "Nenhuma tarefa encontrada. Toque em Criar para adicionar." : "Não há mais tarefas para adicionar.")]));
}

async function criarNoDia(ev) {
  ev.preventDefault();
  const nome = diaBusca.value.trim();
  if (!S.temDados || !nome) return;
  if (!temColuna()) return mostrarErro('Crie no Notion a coluna "Meu dia", do tipo Data.');
  const tmp = { id: "tmp:" + ++S.seqTmp, nome, tipo: "", comodos: [], prioridade: "Alta", ciclo: null, ultima: null, venc: D.hoje, status: "A fazer", meuDia: D.hoje, pend: true };
  inicioGravacao(); D.tarefas.push(tmp); diaBusca.value = ""; renderizar();
  try {
    const r = await chamar(R + "/criar", { nome, prioridade: "Alta", venc: D.hoje, meuDia: true });
    troca(tmp.id, r.tarefa);
  } catch (e) {
    D.tarefas = D.tarefas.filter((t) => t.id !== tmp.id);
    if (!e.login && !diaBusca.value) diaBusca.value = nome;
    falhaGravacao("criar a tarefa " + nome, e);
  } finally { fimGravacao(); }
}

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
        h("span", {}, chave("g-ok"), "✓ " + boas + " em dia   ", chave("g-bad"), "▼ " + plural(ruins, "atrasada", "atrasadas"))),
      h("div", { class: "g-barra", role: "img", "aria-label": nome + ": " + boas + " em dia, " + ruins + " atrasadas" },
        parte(boas, "g-ok", "em dia"), parte(ruins, "g-bad", "atrasadas")));
  };
  return h("section", { class: "painel grafico" },
    h("h2", {}, "Em dia × atrasadas"),
    h("div", { class: "meta" }, "Tarefas em aberto com vencimento" + (semData ? " · " + semData + " sem data fora do gráfico" : "")),
    comData.length ? [linha("Todas", comData), linha("Rotina", comData.filter(ehRotina)), linha("Manutenção", comData.filter(ehManut)), linha("Pontuais", comData.filter((t) => !t.ciclo))]
      : h("p", { class: "vazio" }, "Nenhuma tarefa com vencimento."));
}
/* (o CSS que estava aqui foi para tarefas.css: a CSP não permite injetar <style>) */

export function telaDia() {
  const doDia = D.tarefas.filter(noMeuDia);
  if (!S.modoEscolhido && ordemSalva().length) S.modoOrdem = "manual"; // aparelho novo: já mostra a ordem manual que existe
  const feita = (t) => feitaHoje(t) || t.status === "Feito";
  const ordem = { Alta: 0, "Média": 1, Baixa: 2 };
  doDia.sort(comparador(feita, ordem));
  S.ultimaIds = doDia.filter((t) => !feita(t)).map((t) => t.id);
  const n = doDia.filter(feita).length;
  $("resumo").textContent = doDia.length ? n + " de " + doDia.length + " do meu dia concluídas" : "Seu dia está em branco.";
  const itens = doDia.map((t) => {
    const el = itemHoje(t);
    const aberta = S.editId !== t.id && !feita(t) && S.ultimaIds.length > 1;
    if (aberta) { el.dataset.arr = t.id; if (!t.pend) el.prepend(alcaArrastar(t)); }
    if (S.editId !== t.id && S.modoOrdem === "manual" && !feita(t)) el.append(botoesMover(t));
    if (S.editId !== t.id) el.append(h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Tirar do meu dia: " + t.nome, title: "Tirar do meu dia", onclick: () => marcarDia(t.id, false) }, "✕"));
    return el;
  });
  const aviso = temColuna() ? null : h("div", { class: "erro" }, 'Para usar o Meu dia, crie na base de tarefas do Notion uma coluna chamada "Meu dia", do tipo Data. Depois toque em Atualizar.');
  return [aviso, barraOrdem(doDia.length), ...(itens.length ? itens : [h("p", { class: "vazio" }, "Adicione acima o que é prioridade hoje.")]), grafico()].filter(Boolean);
}
tDia.onclick = () => { S.aba = "dia"; fecharEdicao(); renderizar(); };
diaForm.addEventListener("submit", criarNoDia);
diaBusca.addEventListener("input", opcoesDia);
diaVer.onclick = () => { S.listaAberta = !S.listaAberta; opcoesDia(); };
// volta ao estado inicial quando a sessão termina
export function reiniciaDia() { diaForm.reset(); S.listaAberta = false; diaOpcoes.replaceChildren(); caixaDia.hidden = true; }
