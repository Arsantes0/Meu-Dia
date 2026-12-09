// Página Foco: junta os dados das áreas (Tarefas, Tempo, Leitura, Estudo, Pedal) e mostra
// pontos fortes, pontos de atenção e sugestões de foco para dia, semana e mês.
// Só lê (GETs); nada é enviado ou alterado daqui.

import { analisar } from "./analise.js";
import { aconselhar } from "./conselho.js";
import { $, h } from "../lib/dom.js";
import { hojeBR } from "../lib/datas.js";
import { criarSessao } from "../lib/sessaoApp.js";

const S = { logado: false, temDados: false };
const D = {};
const avisoErro = [];

let precisaLogin = false;

async function getJSON(url) {
  const r = await fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" } });
  if (r.status === 401 || r.status === 403) {
    precisaLogin = true;
    throw new Error("Sessão expirada.");
  }
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

async function carregar() {
  const fontes = [
    ["tempo", () => getJSON("/api/tudo")],
    ["estudo", () => getJSON("/api/estudo")],
    ["tarefas", () => getJSON("/api/tarefas/dados?fresco=1")],
    ["pedal", () => getJSON("/api/pedal")],
  ];
  const resultado = {};
  const res = await Promise.allSettled(fontes.map(([k, f]) => f().then((v) => { resultado[k] = v; })));
  res.forEach((r, i) => {
    if (r.status === "rejected") avisoErro.push(fontes[i][0] + ": " + r.reason.message);
  });
  if (!resultado.tempo && !resultado.tarefas && !resultado.estudo && !resultado.pedal) {
    S.temDados = false;
    if (precisaLogin) { mostrarLogin(""); return; }
    $("app").replaceChildren(h("p", { class: "vazio" }, "Sem dados disponíveis no momento. Tente Atualizar em instantes."));
    return;
  }
  S.logado = true;
  S.temDados = true;
  D.dados = resultado;
  renderizar();
}

const sessao = criarSessao({
  D, S, limpaCache: () => {}, carregar,
  ui: { novo: false, estima: false },
  preparar() { avisoErro.length = 0; },
});
export const mostrarLogin = sessao.mostrarLogin;
export const sair = sessao.sair;

// ------- composição dos cards (foco primeiro, evidências depois) -------
function colunaFoco(titulo, itens) {
  const lista = itens.length
    ? h("ul", { class: "foco-ul" }, ...itens.map((t) => h("li", {}, t)))
    : h("p", { class: "mut" }, "Sem recomendações para este horizonte no momento.");
  return h("div", { class: "card foco-col" }, h("h2", { class: "u-mt0" }, titulo), lista);
}

function avisoCard() {
  if (!avisoErro.length) return null;
  const itens = avisoErro.map((a) => h("li", { class: "mut" }, a));
  return h("div", { class: "card aviso-card" },
    h("h2", { class: "u-mt0" }, "Dados parcialmente indisponíveis"),
    h("p", { class: "mut" }, "Algumas áreas não responderam desta vez; o restante continua abaixo."),
    h("ul", {}, ...itens)
  );
}

function listaItens(titulo, itens, classe) {
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, titulo),
    h("ul", { class: classe }, ...itens.map((t) => h("li", {}, t)))
  );
}

function resumoCard(titulo, texto) {
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, titulo),
    h("p", { class: "mut" }, texto || "Sem dados suficientes ainda.")
  );
}

function sequenciasCard(s) {
  s = s || {};
  const itens = [
    ["Leitura", (s.leitura || 0) + " dia(s) seguido(s)"],
    ["Estudo", (s.estudo || 0) + " dia(s) seguido(s)"],
    ["Tempo", (s.tempo || 0) + " dia(s) seguido(s)"],
    ["Pedal", (s.pedal || 0) + " semana(s) com saída"],
  ];
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Sequências atuais"),
    h("ul", { class: "numeros-por-area" }, ...itens.map(([n, t]) => h("li", {}, h("b", {}, n + ":"), " ", h("span", { class: "mut" }, t))))
  );
}

function conselhoCard(lista) {
  if (!lista || !lista.length) {
    return h("div", { class: "card" },
      h("h2", { class: "u-mt0" }, "O Conselho"),
      h("p", { class: "mut" }, "Ainda faltam dados para o Conselho opinar — siga registrando.")
    );
  }
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "O Conselho"),
    h("p", { class: "mut" }, "Cada conselheiro responde por uma página do app e só opina sobre ela."),
    h("ul", { class: "fl fl-conselho" }, ...lista.map((c) => h("li", {},
      h("b", {}, c.nome), " ", h("span", { class: "mut" }, "(" + c.area + ")"), ": ", c.texto)))
  );
}

function numerosPorArea(m) {
  const linhas = [];
  let txt;
  txt = m.tempo.prod7 + " min nesta semana · " + m.tempo.ativos7 + " dia(s) com registro";
  if (m.tempo.delta !== null) txt += " · " + m.tempo.delta + "% vs semana anterior";
  linhas.push(["Tempo", txt]);
  txt = Math.round(m.leitura.taxa) + " pág/dia ativo · " + m.leitura.pag30 + " páginas em 30 dias";
  if (m.leitura.seq >= 2) txt += " · sequência atual de " + m.leitura.seq + " dia(s)";
  linhas.push(["Leitura", txt]);
  txt = m.estudo.fe7 + " sessão(ões) em 7 dias · " + m.estudo.pend + " revisão(ões) pendente(s) · " + m.estudo.dom + " assunto(s) dominado(s)";
  linhas.push(["Estudo", txt]);
  txt = m.tarefas.feitaSem + " concluída(s) em 7 dias · " + m.tarefas.atrasadas + " vencida(s) · rotina " + m.tarefas.rotinaEmDia + "/" + m.tarefas.rotinaTotal + " em dia";
  linhas.push(["Tarefas", txt]);
  txt = Math.round(m.pedal.semana) + " km nesta semana";
  if (m.pedal.meta) txt += " de " + m.pedal.meta + " km de meta";
  if (m.pedal.delta !== null) txt += " · " + m.pedal.delta + "% vs semana anterior";
  linhas.push(["Pedal", txt]);
  return linhas;
}

function numerosCard(linhas) {
  const itens = linhas.map(([nome, txt]) =>
    h("li", {}, h("b", {}, nome + ":"), " ", h("span", { class: "mut" }, txt))
  );
  return h("div", { class: "card" }, h("h2", { class: "u-mt0" }, "Números por área"), h("ul", { class: "numeros-por-area" }, ...itens));
}

function renderPainel(r) {
  const cards = [];
  const av = avisoCard();
  if (av) cards.push(av);
  cards.push(resumoCard("Resumo do dia", r.resumo && r.resumo.dia));
  cards.push(resumoCard("Resumo da semana", r.resumo && r.resumo.semana));
  cards.push(colunaFoco("Foco de hoje", r.focoDia));
  cards.push(colunaFoco("Foco da semana", r.focoSemana));
  cards.push(colunaFoco("Foco do mês", r.focoMes));
  cards.push(listaItens("Pontos fortes", r.forcas, "fl fl-forcas"));
  cards.push(listaItens("Pontos de atenção", r.atencao, "fl fl-atencoes"));
  cards.push(conselhoCard(aconselhar(r)));
  cards.push(numerosCard(numerosPorArea(r.metricas)));
  cards.push(sequenciasCard(r.sequencias));
  return cards;
}

function renderizar() {
  if (!S.logado || !S.temDados) return;
  const R = analisar(D.dados, hojeBR());
  const app = $("app");
  if (!app) return;
  app.replaceChildren(...renderPainel(R));
  const focoTotal = R.focoDia.length + R.focoSemana.length + R.focoMes.length;
  $("resumo").textContent = R.forcas.length + " força(s) · " + R.atencao.length + " ponto(s) de atenção · " + focoTotal + " ações sugeridas";
  $("data").textContent = new Date(hojeBR() + "T12:00:00Z").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
}

// ===== Eventos =====
$("recarregar")?.addEventListener("click", () => { if (S.logado) carregar(); });
$("sair")?.addEventListener("click", () => sair());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.logado && !S.temDados) carregar();
});

// ===== Boot =====
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar();
