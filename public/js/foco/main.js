// Página Foco: junta os dados das áreas (Tarefas, Tempo, Leitura, Estudo, Pedal) e mostra
// pontos fortes, pontos de atenção e sugestões de foco para dia, semana e mês.
// Só lê (GETs); nada é enviado ou alterado daqui.

import { analisar } from "./analise.js";
import { aconselhar } from "./conselho.js";
import { $, h } from "../lib/dom.js";
import { hojeBR } from "../lib/datas.js";
import { hm } from "../lib/formato.js";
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

// Cores por área — cada classe define --area-cor no foco.css
const AREA_CLASSE = {
  "Tempo": "area-tempo", "Leitura": "area-leitura", "Estudo": "area-estudo",
  "Tarefas e Casa": "area-tarefas", "Pedal": "area-pedal", "Geral": "area-geral",
};
const numBR = (n) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 });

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

function streaksCard(s) {
  s = s || {};
  const itens = [
    { nome: "Leitura", n: s.leitura || 0, un: "dias seguidos", cor: "area-leitura" },
    { nome: "Estudo", n: s.estudo || 0, un: "dias seguidos", cor: "area-estudo" },
    { nome: "Tempo", n: s.tempo || 0, un: "dias seguidos", cor: "area-tempo" },
    { nome: "Pedal", n: s.pedal || 0, un: "semanas com saída", cor: "area-pedal" },
  ];
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Sequências atuais"),
    h("p", { class: "mut" }, "Por quantos dias (ou semanas) cada hábito segue vivo."),
    h("div", { class: "streak-grid" }, ...itens.map((x) => h("div", { class: "streak " + x.cor },
      h("b", {}, x.n), h("span", {}, x.un + " · " + x.nome))))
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
      h("span", { class: "cons-avatar " + (AREA_CLASSE[c.area] || "area-geral") }, c.nome.charAt(0)),
      h("b", {}, c.nome), " ", h("span", { class: "mut" }, "(" + c.area + ")"), ": ", c.texto)))
  );
}

function metricaItem(cor, rotulo, valor, unidade, sub, pct) {
  const temBarra = pct !== null && pct !== undefined;
  const p = temBarra ? Math.min(100, Math.max(0, Math.round(pct))) : null;
  return h("div", { class: "metrica " + cor },
    h("div", { class: "rotulo" }, rotulo),
    h("div", { class: "valor" }, valor, unidade ? h("span", { class: "unidade" }, " " + unidade) : null),
    temBarra ? h("div", { class: "barra-fina", "aria-hidden": "true" }, h("i", { "data-w": String(p) })) : null,
    sub ? h("div", { class: "sub mut" }, sub) : null,
  );
}

function heroCard(v) {
  v = v || {};
  const t = v.tempo || {}, l = v.leitura || {}, e = v.estudo || {}, ta = v.tarefas || {}, p = v.pedal || {};
  const cards = [];
  cards.push(metricaItem("area-tempo", "Tempo", t.minHoje || 0, "min",
    `${t.minSemana || 0} min na semana · ${t.ativos7 || 0} dia(s) com registro`));
  cards.push(metricaItem("area-leitura", "Leitura", Math.round(l.pagHoje || 0), "pág",
    `${Math.round(l.taxa || 0)} pág/dia ativo${l.metaDia > 0 ? " · meta " + l.metaDia + "/dia" : ""}`,
    l.metaDia > 0 ? ((l.taxa || 0) / l.metaDia) * 100 : null));
  cards.push(metricaItem("area-estudo", "Estudo", e.sesHoje || 0, "sessão(ões)",
    `${e.fe7 || 0} em 7 dias · ${e.pend || 0} revisão(ões) pendente(s)`));
  const rotTxt = ta.rotinasTot > 0 ? ` · rotina ${ta.rotinasOk || 0}/${ta.rotinasTot} em dia` : "";
  cards.push(metricaItem("area-tarefas", "Tarefas e Casa", ta.feitasHoje || 0, "concluída(s)",
    `${ta.vencidas || 0} vencida(s)${rotTxt}`,
    ta.rotinasTot > 0 ? ((ta.rotinasOk || 0) / ta.rotinasTot) * 100 : null));
  // Meta do pedal: a própria em km (se houver) ou a de Atividade física do Tempo (minutos ou N× por semana)
  let subPedal = "sem meta definida ainda", pctPedal = null;
  if (p.metaKm > 0) {
    subPedal = `meta de ${p.metaKm} km na semana`;
    pctPedal = ((p.kmSemana || 0) / p.metaKm) * 100;
  } else if (p.ref && p.ref.modo === "minutos" && p.ref.minSemana > 0) {
    subPedal = `${hm(p.minCal || 0)} de ${hm(p.ref.minSemana)} da meta semanal (do Tempo)`;
    pctPedal = ((p.minCal || 0) / p.ref.minSemana) * 100;
  } else if (p.ref && p.ref.modo === "vezes") {
    subPedal = `${p.nCal || 0} de ${p.ref.vezes} saída(s) na semana · mín. ${hm(p.ref.minPorVez)} (meta do Tempo)`;
    pctPedal = ((p.nCal || 0) / p.ref.vezes) * 100;
  }
  cards.push(metricaItem("area-pedal", "Pedal", numBR(Math.round((p.kmSemana || 0) * 10) / 10), "km",
    subPedal, pctPedal));
  return h("div", { class: "hero-foco" }, ...cards);
}

function graficoCard(ult7) {
  if (!Array.isArray(ult7) || !ult7.length) return null;
  const max = Math.max(...ult7.map((x) => x.min), 1);
  const linhas = ult7.map((x) => h("div", { class: "mini-lin" + (x.data === hojeBR() ? " hoje" : "") },
    h("span", { class: "d" }, x.dia),
    h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(Math.round((x.min / max) * 100)) })),
    h("span", { class: "v" }, x.min > 0 ? x.min + " min" : "—")));
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Últimos 7 dias · Tempo produtivo"),
    h("p", { class: "mut" }, "Minutos fora de Tela a cada dia (inclui Leitura e Estudo lançados no Tempo)."),
    h("div", { class: "mini-lista" }, ...linhas));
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
  cards.push(heroCard(r.visuais));
  const gf = graficoCard(r.visuais && r.visuais.tempo && r.visuais.tempo.ult7);
  if (gf) cards.push(gf);
  cards.push(resumoCard("Resumo do dia", r.resumo && r.resumo.dia));
  cards.push(resumoCard("Resumo da semana", r.resumo && r.resumo.semana));
  cards.push(colunaFoco("Foco de hoje", r.focoDia));
  cards.push(colunaFoco("Foco da semana", r.focoSemana));
  cards.push(colunaFoco("Foco do mês", r.focoMes));
  cards.push(listaItens("Pontos fortes", r.forcas, "fl fl-forcas"));
  cards.push(listaItens("Pontos de atenção", r.atencao, "fl fl-atencoes"));
  cards.push(conselhoCard(aconselhar(r)));
  cards.push(numerosCard(numerosPorArea(r.metricas)));
  cards.push(streaksCard(r.sequencias));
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
