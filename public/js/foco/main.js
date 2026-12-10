// Página Foco: junta os dados das áreas (Tarefas, Tempo, Leitura, Estudo, Pedal) e mostra
// pontos fortes, pontos de atenção e sugestões de foco para dia, semana e mês.
// Só lê (GETs); nada é enviado ou alterado daqui.

import { analisar } from "./analise.js";
import { aconselhar } from "./conselho.js";
import { $, h, detalhes } from "../lib/dom.js";
import { hojeBR } from "../lib/datas.js";
import { hm } from "../lib/formato.js";
import { kpiLinha } from "../lib/graficos-mini.js";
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
function proxPassosCard(r) {
  const grupos = [
    { chave: "hoje", rotulo: "hoje", itens: r.focoDia },
    { chave: "semana", rotulo: "semana", itens: r.focoSemana },
    { chave: "mes", rotulo: "mês", itens: r.focoMes },
  ];
  const itens = grupos.flatMap(({ chave, rotulo, itens: lst }) =>
    lst.map((t) => h("li", {}, h("span", { class: "selo selo--" + chave }, rotulo), h("span", {}, t))));
  return h("div", { class: "card foco-col" },
    h("h2", { class: "u-mt0" }, "Próximos passos"),
    itens.length
      ? h("ul", { class: "fl fl-proxi" }, ...itens)
      : h("p", { class: "mut" }, "Nada pendente por aqui — aproveite o dia."),
    h("div", { class: "card-links" },
      h("a", { href: "/tarefas" }, "Abrir Tarefas"),
      h("a", { href: "/tempo" }, "Ver Tempo"),
      h("a", { href: "/leitura" }, "Continuar Leitura"),
      h("a", { href: "/estudo" }, "Estudar"),
      h("a", { href: "/pedal" }, "Pedal hoje"))
  );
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

function resumoBloco(r) {
  const d = (r.resumo && r.resumo.dia) || "";
  const s = (r.resumo && r.resumo.semana) || "";
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Resumo do dia e da semana"),
    h("p", { class: "mut" }, h("b", {}, "Hoje ▸ "), d || "Sem dados suficientes ainda."),
    h("p", { class: "mut" }, h("b", {}, "Esta semana ▸ "), s || "Sem dados suficientes ainda.")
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

function metricaItem(classeArea, rotulo, valor, unidade, sub, pct, trend) {
  return kpiLinha({ classeArea, rotulo, valor, unidade, sub, pct, trend });
}

function heroCard(v) {
  v = v || {};
  const t = v.tempo || {}, l = v.leitura || {}, e = v.estudo || {}, ta = v.tarefas || {}, p = v.pedal || {};
  const cards = [];
  cards.push(metricaItem("area-tempo", "Tempo", t.minHoje || 0, "min",
    `${t.minSemana || 0} min na semana · ${t.ativos7 || 0} dia(s) com registro`, null,
    (t.ult7 || []).map((x) => x.min)));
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
  cards.push(resumoBloco(r));
  cards.push(proxPassosCard(r));
  cards.push(h("div", { class: "grade-dupla" },
    listaItens("Pontos fortes", r.forcas, "fl fl-forcas"),
    listaItens("Pontos de atenção", r.atencao, "fl fl-atencoes")));
  cards.push(detalhes("foco-mais", "Números, sequências e o Conselho", [
    numerosCard(numerosPorArea(r.metricas)),
    streaksCard(r.sequencias),
    conselhoCard(aconselhar(r)),
  ], false, "mais-foco"));
  return cards;
}

function renderizar() {
  if (!S.logado || !S.temDados) return;
  const R = analisar(D.dados, hojeBR());
  const app = $("app");
  if (!app) return;
  app.replaceChildren(...renderPainel(R));
  const focoTotal = R.focoDia.length + R.focoSemana.length + R.focoMes.length;
  const nf = R.forcas.length, na = R.atencao.length;
  let frase;
  if (!focoTotal && !na) frase = nf ? `Tudo em ordem — ${nf} coisa${nf > 1 ? "s" : ""} boa${nf > 1 ? "s" : ""} acontecendo.` : "Tudo em ordem por aqui.";
  else {
    const partes = [];
    if (nf) partes.push(`${nf} coisa${nf > 1 ? "s" : ""} boa${nf > 1 ? "s" : ""} acontecendo`);
    if (na) partes.push(`${na} ponto${na > 1 ? "s" : ""} pedindo um ajuste leve`);
    frase = partes.join(" · ") + ` · ${focoTotal} próximo${focoTotal > 1 ? "s" : ""} passo${focoTotal > 1 ? "s" : ""}`;
  }
  $("resumo").textContent = frase;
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
