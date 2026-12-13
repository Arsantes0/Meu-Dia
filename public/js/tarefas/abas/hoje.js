// Aba Tarefas: pendentes (com data já passada), vencem hoje, concluídas e listas recolhidas.
import { concluir, desfazer } from "../acoes.js";
import { ehManut, ehRotina, feitaHoje, rotuloRepete } from "../dados.js";
import { btnEditar, formEditar } from "../edicao.js";
import { D, S, renderizar } from "../estado.js";
import { comparador } from "../ordem.js";
import { LS_ORD } from "../config.js";
import { btnDia, btnPular, btnPrioridade, campoDataRapida } from "../ui.js";
import { dias, fmt } from "../../lib/datas.js";
import { $, abertos, h } from "../../lib/dom.js";
import { plural } from "../../lib/formato.js";
import { pendenteHa } from "../../lib/resumo.js";
import { passaBusca } from "../../lib/busca-tarefa.js";
import { legendaTaxonomia } from "../../lib/taxonomia.js";
import { painelClassificarSemTipo, semTipo } from "./manutencao.js";
import { painelImpulso } from "./impulso.js";
import { faixaDivida } from "../../lib/faixa-divida.js";

const prioridadeOrdena = () => S.modoOrdem !== "rotina" && S.modoOrdem !== "manual";
const baseTarefas = () => (S.busca ? D.tarefas.filter((t) => passaBusca(t, S.busca)) : D.tarefas);

export function itemHoje(t) {
  if (S.editId === t.id) return formEditar(t);
  const feito = feitaHoje(t) || t.status === "Feito";
  const antiga = t.status === "Feito" && !feitaHoje(t);
  const fazendo = !feito && t.status === "Fazendo";
  const cls = { Alta: "alta", "Média": "media", Baixa: "baixa" }[t.prioridade];
  let prazo = null;
  if (!feito && t.venc) {
    const r = dias(D.hoje, t.venc);
    prazo = r < 0 ? h("span", { class: "prazo atraso cnt" }, `${pendenteHa(-r)} (${fmt(t.venc)})`)
      : r === 0 ? h("span", { class: "prazo hoje" }, "vence hoje") : h("span", {}, "vence " + fmt(t.venc));
  } else if (feito && (t.ciclo > 0 || Boolean(t.repete)) && t.venc) {
    prazo = h("span", {}, "volta " + fmt(t.venc));
  }
  const resto = [t.tipo, ...t.comodos].filter(Boolean).join(" · ");
  return h("div", { class: "item" + (feito ? " feito" : "") + (fazendo ? " fazendo" : "") + (t.pend ? " pend" : "") },
    h("button", { class: "check", disabled: antiga || t.pend ? "" : false, "aria-label": (feito ? "Desfazer: " : "Concluir: ") + t.nome, onclick: () => (feito ? desfazer(t.id) : concluir(t.id)) }, feito ? "✓" : ""),
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, t.nome),
      h("div", { class: "meta" },
        fazendo ? [h("span", { class: "pill andamento" }, "Em andamento"), " "] : null,
        h("span", { class: "pill tipo" }, t.ciclo ? "↻ " + rotuloRepete(t) : "Uma vez só"), " ",
        // Prioridade só aparece onde ela de fato ordena a lista (modos Prioridade, Vencimento e Tipo).
        // Em "Minha rotina" e "Manual" a ordem é a sua, então o rótulo seria só ruído (continua editável em Editar).
        !prioridadeOrdena() ? null : feito ? (t.prioridade ? h("span", { class: "pill " + cls }, t.prioridade) : null) : btnPrioridade(t)),
      h("div", { class: "meta" },
        !feito ? [campoDataRapida(t), " "] : (prazo ? [prazo, " "] : null),
        resto || t.pend ? [resto, t.pend ? " · salvando…" : null] : null)),
    h("div", { class: "acoes" }, S.aba === "dia" ? null : btnDia(t), btnPular(t), btnEditar(t)));
}

// Grupo recolhível (<details>); lembra se está aberto entre redesenhos. `chave` identifica o grupo.
export function grupoRecolhido(chave, elementos, comEdicao = false) {
  if (!elementos.length) return [];
  const aberto = abertos.has(chave) || comEdicao;
  return [h("details", { class: "recolhido", open: aberto ? "" : false, ontoggle: (e) => { if (e.target.isConnected) e.target.open ? abertos.add(chave) : abertos.delete(chave); } },
    h("summary", {}, `${chave} (${elementos.length})`), ...elementos)];
}

// Tira-resumo "Em dia × pendentes" no início da aba Todas (snapshot das tarefas com data).
function tiraEmDiaPendentes() {
  const abertas = baseTarefas().filter((t) => t.status !== "Feito" && !feitaHoje(t));
  const comData = abertas.filter((t) => t.venc);
  if (!comData.length) return null;
  const pend = comData.filter((t) => t.venc <= D.hoje).length;
  const emDia = comData.length - pend;
  const pctOk = Math.round((emDia / comData.length) * 100);
  return h("div", { class: "tira-emdia" },
    h("div", { class: "td-lado" }, h("b", {}, String(emDia)), h("span", {}, "em dia")),
    h("span", { class: "td-x" }, "×"),
    h("div", { class: "td-lado td-pend" }, h("b", {}, String(pend)), h("span", {}, plural(pend, "pendente", "pendentes"))),
    h("div", { class: "td-regua", role: "img", "aria-label": `${emDia} em dia e ${pend} pendentes entre as tarefas com data` },
      h("i", { class: "td-seg-ok", "data-w": String(pctOk) }),
      h("i", { class: "td-seg-pend", "data-w": String(100 - pctOk) })));
}

export function telaHoje() {
  const ordem = { Alta: 0, "Média": 1, Baixa: 2 };
  const cmp = comparador(() => 0, ordem);
  const abertas = baseTarefas().filter((t) => t.status !== "Feito" && !feitaHoje(t));
  const atrasadas = abertas.filter((t) => t.venc && t.venc < D.hoje).sort(cmp);
  const pontuais = atrasadas.filter((t) => !t.ciclo), rotina = atrasadas.filter(ehRotina), manut = atrasadas.filter(ehManut);
  const hoje = abertas.filter((t) => t.venc === D.hoje).sort(cmp);
  const feitas = baseTarefas().filter(feitaHoje);
  // Tarefas futuras divididas por horizonte: amanhã · 2 a 7 dias · mais de 7 dias à frente
  const amanha = abertas.filter((t) => t.venc && dias(D.hoje, t.venc) === 1).sort(cmp);
  const naSemana = abertas.filter((t) => { const n = t.venc ? dias(D.hoje, t.venc) : 0; return n >= 2 && n <= 7; }).sort(cmp);
  const proximas = abertas.filter((t) => { const n = t.venc ? dias(D.hoje, t.venc) : 0; return n >= 8; }).sort(cmp);
  const semData = abertas.filter((t) => !t.venc).sort(cmp);
  const feitasAntes = baseTarefas().filter((t) => t.status === "Feito" && !feitaHoje(t));

  const total = hoje.length + feitas.length;
  const txtAtraso = atrasadas.length ? [pontuais.length ? plural(pontuais.length, "pontual pendente", "pontuais pendentes") : "", rotina.length ? plural(rotina.length, "de rotina pendente", "de rotina pendentes") : "", manut.length ? plural(manut.length, "de manutenção pendente", "de manutenção pendentes") : ""].filter(Boolean).join(" · ") : "";
  $("resumo").textContent = total
    ? `${feitas.length} de ${total} tarefas de hoje concluídas` + (txtAtraso ? ` · ${txtAtraso}` : "")
    : txtAtraso || "Nenhuma tarefa para hoje.";

  const ORDENS_HOJE = [["prioridade", "Prioridade"], ["venc", "Vencimento"]];
  const ordensChips = abertas.length >= 2 ? h("div", {},
    h("div", { class: "filtro" }, "Ordenar por"),
    h("div", { class: "chips", role: "group", "aria-label": "Ordenar listas" },
      ORDENS_HOJE.map(([v, t]) => h("button", { type: "button", class: "chip", "aria-pressed": String(v === S.modoOrdem), onclick: () => { S.modoOrdem = v; try { localStorage.setItem(LS_ORD, v); } catch {} renderizar(); } }, t)))) : null;
  const bloco = (titulo, lista) => (lista.length ? [h("h2", {}, titulo, h("small", {}, lista.length)), ...lista.map(itemHoje)] : []);
  const recolhido = (titulo, lista) => grupoRecolhido(titulo, lista.map(itemHoje), lista.some((t) => t.id === S.editId));
// Listas que crescem sem limite (conclusões antigas, sem data, muito longe): mostra os primeiros e abre sob demanda
const LIM_LONGAS = 8;
const longasAbertas = new Set(); // chave do grupo já expandido (só nesta sessão)
function recolhidoLongo(titulo, lista) {
  if (!lista.length) return [];
  const aberto = longasAbertas.has(titulo);
  const mostrado = aberto || lista.length <= LIM_LONGAS ? lista : lista.slice(0, LIM_LONGAS);
  const botoes = [];
  if (lista.length > LIM_LONGAS) {
    botoes.push(h("button", {
      class: "sec mais", type: "button",
      onclick: () => { aberto ? longasAbertas.delete(titulo) : longasAbertas.add(titulo); renderizar(); },
    }, aberto ? "Mostrar menos" : `Ver todos (${lista.length})`));
  }
  return grupoRecolhido(titulo, [...mostrado.map(itemHoje), ...botoes], lista.some((t) => t.id === S.editId));
}

  // V124: "Ver quais são" filtra a aba para mostrar só as tarefas sem tipo (com ou sem data).
  const nSemTipo = D.tarefas.filter(semTipo).length;
  if (!nSemTipo) S.soSemTipo = false;
  const btnSemTipo = h("button", { type: "button", class: "chip", "aria-pressed": String(Boolean(S.soSemTipo)), onclick: () => { S.soSemTipo = !S.soSemTipo; renderizar(); } }, S.soSemTipo ? "✕ Mostrar todas" : "Ver quais são");
  const clsPanel = painelClassificarSemTipo(btnSemTipo);
  if (S.soSemTipo) {
    const lista = baseTarefas().filter(semTipo).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return [clsPanel,
      h("h2", {}, "Sem tipo", h("small", {}, lista.length)),
      h("p", { class: "mut" }, "Toque em Editar para dar um tipo a uma tarefa só." + (lista.length < nSemTipo ? ` A busca mostra ${lista.length} de ${nSemTipo}; o botão “Classificar” vale para as ${nSemTipo}.` : "")),
      ...(lista.length ? lista.map(itemHoje) : [h("p", { class: "vazio" }, "Nenhuma tarefa sem tipo com essa busca.")])];
  }
  return [painelImpulso(), faixaDivida(atrasadas.length, feitas.length, txtAtraso), ...(ordensChips ? [ordensChips] : []), tiraEmDiaPendentes(), ...(clsPanel ? [clsPanel] : []), legendaTaxonomia(), ...bloco("Uma vez só · pendentes", pontuais), ...bloco("Rotina (repete em 1 a 6 dias) · pendente", rotina), ...bloco("Manutenção (repete em 7 dias ou mais) · pendente", manut), ...bloco("Vence hoje", hoje), ...recolhido("Concluídas hoje", feitas), ...recolhidoLongo("Sem data", semData), ...recolhido("Amanhã", amanha), ...recolhido("Próximos 7 dias", naSemana), ...recolhidoLongo("Próximas (> 7 dias)", proximas), ...recolhidoLongo("Concluídas antes", feitasAntes)].filter(Boolean); // blocos vazios viravam o texto "null"
}
