// Aba Tarefas: pendentes (com data já passada), vencem hoje, concluídas e listas recolhidas.
import { concluir, desfazer } from "../acoes.js";
import { atrasada, ehManut, ehRotina, feitaHoje, rotuloRepete, situacao } from "../dados.js";
import { btnEditar, formEditar } from "../edicao.js";
import { D, S, renderizar } from "../estado.js";
import { comparador } from "../ordem.js";
import { LS_ORD } from "../config.js";
import { btnDia, btnPular, campoDataRapida } from "../ui.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { $, abertos, detalhes, h } from "../../lib/dom.js";
import { plural } from "../../lib/formato.js";
import { anel } from "../../lib/indicadores.js";
import { pendenteHa } from "../../lib/resumo.js";
import { passaBusca } from "../../lib/busca-tarefa.js";
import { legendaTaxonomia } from "../../lib/taxonomia.js";
import { painelClassificarSemTipo, semTipo } from "./manutencao.js";
import { painelImpulso } from "./impulso.js";
import { barraLote, caixaSelecao, selAtivo } from "./lote.js";
import { faixaDivida } from "../../lib/faixa-divida.js";

const baseTarefas = () => (S.busca ? D.tarefas.filter((t) => passaBusca(t, S.busca)) : D.tarefas);

export function itemHoje(t) {
  if (S.editId === t.id) return formEditar(t);
  const feito = feitaHoje(t) || t.status === "Feito";
  const antiga = t.status === "Feito" && !feitaHoje(t);
  const fazendo = !feito && t.status === "Fazendo";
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
    selAtivo() ? caixaSelecao(t) : null,
    h("button", { class: "check", disabled: antiga || t.pend ? "" : false, "aria-label": (feito ? "Desfazer: " : "Concluir: ") + t.nome, onclick: () => (feito ? desfazer(t.id) : concluir(t.id)) }, feito ? "✓" : ""),
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, t.nome),
      h("div", { class: "meta" },
        fazendo ? [h("span", { class: "pill andamento" }, "Em andamento"), " "] : null,
        h("span", { class: "pill tipo" }, t.ciclo ? "↻ " + rotuloRepete(t) : "Uma vez só")),
      h("div", { class: "meta" },
        !feito ? [campoDataRapida(t), " "] : (prazo ? [prazo, " "] : null),
        resto || t.pend ? [resto, t.pend ? " · salvando…" : null] : null)),
    h("div", { class: "acoes" }, selAtivo() ? null : [S.aba === "dia" ? null : btnDia(t), btnPular(t), btnEditar(t)]));
}

// Grupo recolhível (<details>); lembra se está aberto entre redesenhos. `chave` identifica o grupo.
export function grupoRecolhido(chave, elementos, comEdicao = false, total = elementos.length) {
  if (!elementos.length) return [];
  const aberto = abertos.has(chave) || comEdicao;
  return [h("details", { class: "recolhido", open: aberto ? "" : false, ontoggle: (e) => { if (e.target.isConnected) e.target.open ? abertos.add(chave) : abertos.delete(chave); } },
    h("summary", {}, `${chave} (${total})`), ...elementos)];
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

// Listas longas mostram só os primeiros e abrem sob demanda. O estado fica FORA de telaHoje (que roda a cada desenho),
// senão o "Ver todos" era esquecido no mesmo instante e o botão parecia não fazer nada.
const LIM_LONGAS = 8;
const longasAbertas = new Set(); // título do grupo já expandido (só nesta sessão)

// ===== Filtro “Casa” (tarefas domésticas agrupadas por cômodo) =====
const normCasa = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const ehCasa = (t) => normCasa(t.tipo) === "domestica";
const SEM_COMODO = "Sem cômodo";
function porComodo(lista) {
  const m = new Map();
  for (const t of lista) for (const c of (Array.isArray(t.comodos) && t.comodos.length ? t.comodos : [SEM_COMODO])) {
    if (!m.has(c)) m.set(c, []); m.get(c).push(t);
  }
  return [...m].sort(([a], [b]) => (a === SEM_COMODO) - (b === SEM_COMODO) || a.localeCompare(b, "pt-BR"));
}
function barraFiltroCasa(abertasCasa) {
  const n = abertasCasa.length;
  return h("div", { class: "chips u-mb12" },
    h("button", { type: "button", class: "chip", "aria-pressed": String(S.soCasa), title: n ? `${plural(n, "tarefa doméstica", "tarefas domésticas")}` : "Nenhuma tarefa doméstica",
      onclick: () => { S.soCasa = !S.soCasa; renderizar(); } }, "🏠 Casa"));
}
// Filtros e ordenação que a página Casa tinha — agora dentro do filtro da aba Todas.
const FILTROS_CASA = [["Todas", () => true], ["Pendentes", (t) => atrasada(t)], ["Nunca feitas", (t) => !t.ultima], ["Repetem", (t) => t.ciclo > 0], ["Uma vez só", (t) => !t.ciclo]];
const urgenciaCasa = (a, b) => ((situacao(a).restantes ?? 1e9) - (situacao(b).restantes ?? 1e9));
const ORDENS_CASA = {
  urg: urgenciaCasa,
  venc: (a, b) => String(a.venc || "9999-99-99").localeCompare(String(b.venc || "9999-99-99")) || urgenciaCasa(a, b),
  nome: (a, b) => a.nome.localeCompare(b.nome, "pt-BR"),
  comodo: (a, b) => String((a.comodos || [])[0] || "Z-Z").localeCompare(String((b.comodos || [])[0] || "Z-Z"), "pt-BR") || urgenciaCasa(a, b),
  ult: (a, b) => String(b.ultima || "").localeCompare(String(a.ultima || "")) || a.nome.localeCompare(b.nome, "pt-BR"),
};
const ORDEM_LABELS_CASA = [["urg", "Urgência"], ["venc", "Vence antes"], ["nome", "Nome"], ["comodo", "Cômodo"], ["ult", "Última conclusão"]];
const casaFiltrosAtivos = () => S.casaComodo !== "Todos" || S.casaSit !== "Todas" || Boolean(S.busca);
function limparFiltrosCasa() {
  S.casaComodo = "Todos"; S.casaSit = "Todas"; S.casaOrdem = "urg"; S.busca = "";
  const inp = document.querySelector(".pg-tarefas .busca-tarefa input[type=search]"); if (inp) inp.value = "";
  renderizar();
}
function telaCasa() {
  const ativas = baseTarefas().filter((t) => t.status !== "Feito" && ehCasa(t));
  const comodos = ["Todos", ...porComodo(ativas).map(([n]) => n)];
  if (!comodos.includes(S.casaComodo)) S.casaComodo = "Todos";
  const doComodo = ativas.filter((t) => S.casaComodo === "Todos" || (Array.isArray(t.comodos) && t.comodos.length ? t.comodos : [SEM_COMODO]).includes(S.casaComodo));
  const sit = FILTROS_CASA.find(([n]) => n === S.casaSit) || FILTROS_CASA[0];
  const lista = doComodo.filter((t) => sit[1](t) || t.id === S.editId).sort(ORDENS_CASA[S.casaOrdem] || ORDENS_CASA.urg);
  const unicas = new Set(lista.map((t) => t.id));
  const atras = lista.filter(atrasada).length;
  // Concluídas entram no fim da tela (como na antiga página Casa), respeitando cômodo e busca.
  const feitas = baseTarefas().filter((t) => t.status === "Feito" && ehCasa(t) &&
    (S.casaComodo === "Todos" || (Array.isArray(t.comodos) && t.comodos.length ? t.comodos : [SEM_COMODO]).includes(S.casaComodo)))
    .sort((a, b) => String(b.ultima || "").localeCompare(String(a.ultima || "")));
  const partesResumo = [];
  if (unicas.size) partesResumo.push(plural(unicas.size, "tarefa em casa", "tarefas em casa"));
  if (atras) partesResumo.push(plural(atras, "pendente", "pendentes"));
  if (feitas.length) partesResumo.push(plural(feitas.length, "concluída", "concluídas"));
  $("resumo").textContent = partesResumo.length ? partesResumo.join(" · ") : "Nenhuma tarefa doméstica com esses filtros.";
  const chips = (rotulo, opcoes, atual, escolher) => [h("div", { class: "filtro" }, rotulo),
    h("div", { class: "chips", role: "group", "aria-label": rotulo }, opcoes.map(([valor, texto]) => h("button", { class: "chip", "aria-pressed": String(valor === atual), onclick: () => { escolher(valor); renderizar(); } }, texto)))];
  const limpeza = casaFiltrosAtivos() ? [h("div", { class: "chips" }, h("button", { type: "button", class: "chip", onclick: limparFiltrosCasa }, "✕ Limpar filtros"))] : [];
  const controles = [
    ...chips("Cômodo", comodos.map((x) => [x, x]), S.casaComodo, (v) => { S.casaComodo = v; }),
    ...chips("Situação", FILTROS_CASA.map(([n, f]) => [n, `${n} (${doComodo.filter(f).length})`]), S.casaSit, (v) => { S.casaSit = v; }),
    h("div", { class: "filtro" }, "Ordenar por"),
    h("div", { class: "chips" }, h("select", { class: "ordem", "aria-label": "Ordenar tarefas da casa", onchange: (e) => { S.casaOrdem = e.target.value; } },
      ORDEM_LABELS_CASA.map(([v, n]) => h("option", { value: v, selected: v === S.casaOrdem ? "" : false }, n)))),
    ...limpeza,
  ];
  const blocoFeitas = feitas.length
    ? [detalhes("casa:feitas", `Concluídas em casa (${feitas.length})`, feitas.map(itemHoje), false)]
    : [];
  if (!ativas.length && !feitas.length) return [...controles, h("p", { class: "vazio" }, "Nenhuma tarefa com Tipo “Doméstica”. Crie uma pelo formulário acima.")];
  if (!ativas.length) return [...controles, h("p", { class: "vazio" }, "Nenhuma tarefa doméstica pendente."), ...blocoFeitas];
  if (!lista.length) return [...controles, h("p", { class: "vazio" }, "Nenhuma tarefa com esses filtros."), ...blocoFeitas];
  return [...controles, ...porComodo(lista).map(([nome, grupo]) => {
    const atr = grupo.filter(atrasada).length;
    const comData = grupo.filter((t) => t.venc);
    const ok = comData.filter((t) => !atrasada(t)).length;
    const pct = comData.length ? Math.round((ok / comData.length) * 100) : null;
    const repetem = grupo.filter((t) => t.ciclo > 0).length;
    const feitasSem = grupo.filter((t) => t.ultima && t.ultima >= somaDias(D.hoje, -6)).length;
    const proxima = grupo.map((t) => t.venc).filter(Boolean).sort()[0];
    const proxTxt = proxima ? (proxima < D.hoje ? "venceu " + fmt(proxima) : proxima === D.hoje ? "vence hoje" : "próxima " + fmt(proxima)) : "";
    const titulo = `${nome} (${grupo.length})` + (atr ? ` · ${plural(atr, "pendente", "pendentes")}` : "");
    const resumoTopo = [
      atr ? plural(atr, "pendente", "pendentes") : "nenhuma pendente",
      repetem ? plural(repetem, "repete", "repetem") : "",
      feitasSem ? plural(feitasSem, "concluída na semana", "concluídas na semana") : "",
      proxTxt,
    ].filter(Boolean).join(" · ");
    const topo = h("div", { class: "comodo-top" },
      pct == null ? null : anel(pct, atr === 0, `${pct}% das tarefas deste cômodo em dia`),
      h("div", { class: "mut" }, resumoTopo));
    return detalhes(`c:${nome}`, titulo, [topo, ...grupo.map(itemHoje)], atr > 0 || grupo.some((t) => t.id === S.editId));
  }), ...blocoFeitas];
}

export function telaHoje() {
  const abertasCasa = baseTarefas().filter((t) => t.status !== "Feito" && ehCasa(t));
  if (S.soCasa) return [barraFiltroCasa(abertasCasa), ...telaCasa()];
  const cmp = comparador(() => 0);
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

  const ORDENS_HOJE = [["rotina", "Minha rotina"], ["venc", "Vencimento"]];
  const ordensChips = abertas.length >= 2 ? h("div", {},
    h("div", { class: "filtro" }, "Ordenar por"),
    h("div", { class: "chips", role: "group", "aria-label": "Ordenar listas" },
      ORDENS_HOJE.map(([v, t]) => h("button", { type: "button", class: "chip", "aria-pressed": String(v === S.modoOrdem), onclick: () => { S.modoOrdem = v; try { localStorage.setItem(LS_ORD, v); } catch {} renderizar(); } }, t)))) : null;
  const bloco = (titulo, lista) => (lista.length ? [h("h2", {}, titulo, h("small", {}, lista.length)), ...lista.map(itemHoje)] : []);
  const recolhido = (titulo, lista) => grupoRecolhido(titulo, lista.map(itemHoje), lista.some((t) => t.id === S.editId));
// Listas que crescem sem limite (conclusões antigas, sem data, muito longe): mostra os primeiros e abre sob demanda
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
  return grupoRecolhido(titulo, [...mostrado.map(itemHoje), ...botoes], lista.some((t) => t.id === S.editId), lista.length);
}

  // V124: "Ver quais são" filtra a aba para mostrar só as tarefas sem tipo (com ou sem data).
  const nSemTipo = D.tarefas.filter(semTipo).length;
  if (!nSemTipo) S.soSemTipo = false;
  const btnSemTipo = h("button", { type: "button", class: "chip", "aria-pressed": String(Boolean(S.soSemTipo)), onclick: () => { S.soSemTipo = !S.soSemTipo; renderizar(); } }, S.soSemTipo ? "✕ Mostrar todas" : "Ver quais são");
  const clsPanel = painelClassificarSemTipo(btnSemTipo);
  if (S.soSemTipo) {
    const lista = baseTarefas().filter(semTipo).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return [clsPanel, barraLote(lista),
      h("h2", {}, "Sem tipo", h("small", {}, lista.length)),
      h("p", { class: "mut" }, "Toque em Editar para dar um tipo a uma tarefa só." + (lista.length < nSemTipo ? ` A busca mostra ${lista.length} de ${nSemTipo}; o botão “Classificar” vale para as ${nSemTipo}.` : "")),
      ...(lista.length ? lista.map(itemHoje) : [h("p", { class: "vazio" }, "Nenhuma tarefa sem tipo com essa busca.")])];
  }
  return [barraFiltroCasa(abertasCasa), painelImpulso(), faixaDivida(atrasadas.length, feitas.length, txtAtraso), ...(ordensChips ? [ordensChips] : []), barraLote(baseTarefas()), tiraEmDiaPendentes(), ...(clsPanel ? [clsPanel] : []), legendaTaxonomia(), ...bloco("Uma vez só · pendentes", pontuais), ...bloco("Rotina (repete em 1 a 6 dias) · pendente", rotina), ...bloco("Manutenção (repete em 7 dias ou mais) · pendente", manut), ...bloco("Vence hoje", hoje), ...recolhido("Concluídas hoje", feitas), ...recolhidoLongo("Sem data", semData), ...recolhido("Amanhã", amanha), ...recolhido("Próximos 7 dias", naSemana), ...recolhidoLongo("Próximas (> 7 dias)", proximas), ...recolhidoLongo("Concluídas antes", feitasAntes)].filter(Boolean); // blocos vazios viravam o texto "null"
}
