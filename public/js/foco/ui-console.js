// ui-console.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { faixaDoDia, saudacaoParaHora, horaSP, JANELA_INI, JANELA_FIM } from "./faixa.js";
import { horasDoDia, lerLog } from "../lib/uso.js";
import { $, h } from "../lib/dom.js";
import { hojeBR, dias, fmt } from "../lib/datas.js";
import { hm, km1 } from "../lib/formato.js";
import { kpiLinha } from "../lib/graficos-mini.js";

function faixaBloco() {
  const hoje = hojeBR();
  const horas = horasDoDia({ log: lerLog(), hoje });             // buckets locais de lib/uso.js
  const f = faixaDoDia({ horas, agora: horaSP(Date.now()) });
  const segs = [];
  for (let hh = JANELA_INI; hh < JANELA_FIM; hh++) {
    const ativa = f.ativaSet.has(hh);
    const futura = !ativa && hh > f.agora;
    segs.push(h("div", { class: "fd-seg" + (ativa ? " fd-on" : "") + (futura ? " fd-fut" : "") }, String(hh).padStart(2, "0") + "h"));
  }
  const dataLinda = new Date(hoje + "T12:00:00Z").toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });
  return h("section", { class: "faixa-dia", "aria-label": "Faixa do Dia" },
    h("div", { class: "fd-topo" },
      h("b", { class: "fd-saudacao" }, saudacaoParaHora(f.agora) + ","),
      h("span", { class: "fd-data mut" }, dataLinda),
      h("b", { class: "fd-pct" }, f.pct + "%")),
    h("div", { class: "fd-linha", role: "img", "aria-label": `${f.ativas} das ${f.total} horas do dia com registro (${f.pct}%).` }, ...segs),
    h("p", { class: "fd-legenda mut" }, f.texto));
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
  cards.push(metricaItem("area-estudo", "Estudo", e.minHoje || 0, "min",
    `${e.minSemana || 0} min na semana · ${e.pend || 0} revisão(ões) pendente(s)`));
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
  cards.push(metricaItem("area-pedal", "Pedal", km1(Math.round((p.kmSemana || 0) * 10) / 10), "km",
    subPedal, pctPedal));
  return h("div", { class: "hero-foco" }, ...cards);
}

// Fase 4 · Pulso — 4 sinais vitais: valor da semana fechada, sparkline de 14 dias,
// variação contra a semana anterior e meta derivada do sistema existente.
const PULSO_FORMATO = {
  foco: (v) => hm(v),                      // hm() já traz "min"/"h" embutidos
  paginas: (v) => String(Math.round(v)),
  tarefas: (v) => String(Math.round(v)),
  pedal: (v) => km1(Math.round(v * 10) / 10),
};

function pulsoBloco(cartoes) {
  const caixas = (cartoes || []).map((s) => {
    const fmt = PULSO_FORMATO[s.id] || ((v) => String(Math.round(v)));
    const valor = fmt(s.semana);
    const unidade = s.id === "foco" ? "" : s.unidade;
    const partes = [];
    if (s.delta !== null && s.delta !== undefined) partes.push((s.delta >= 0 ? "+" : "") + s.delta + "% vs semana anterior");
    else partes.push("sem comparação ainda");
    if (s.meta && s.meta.label) partes.push(s.meta.label);
    const sub = partes.join(" · ");
    const rotuloGrafico = s.nome + ": " + valor + (unidade ? " " + unidade : "") + " nos últimos 7 dias" +
      (s.delta !== null ? " (" + (s.delta >= 0 ? "+" : "") + s.delta + "% sobre os 7 anteriores)" : "");
    const descricaoGrafico = s.nome + " — total dos últimos 7 dias fechados: " + valor + (unidade ? " " + unidade : "") +
      ". O gráfico mostra os 14 dias fechados anteriores" +
      (s.meta && s.meta.alvo ? "; alvo atual: " + s.meta.label : "") + ".";
    return kpiLinha({
      classeArea: s.classe,
      rotulo: s.nome,
      valor: valor,
      unidade,
      sub,
      pct: s.meta && s.meta.pct !== null && s.meta.pct !== undefined ? s.meta.pct : null,
      trend: s.serie,
      trendOpts: { label: rotuloGrafico, desc: descricaoGrafico },
    });
  });
  return h("section", { class: "pulso-secao", "aria-label": "Pulso" },
    h("h2", { class: "u-mt0" }, "Pulso — semana contra semana"),
    h("p", { class: "mut" }, "Totais dos últimos 7 dias fechados (sem contar hoje) comparados aos 7 dias anteriores."),
    h("div", { class: "pulso-grid" }, ...caixas));
}

// Faixa única do topo: o maior aperto do dia entre todas as áreas (calculado em analise.js).
function piorAtrasoCard(p) {
  return h("div", { class: "faixa-pior cnt" },
    h("span", { class: "fp-tag" }, "⚡ Pior do dia"),
    h("div", { class: "fp-corpo" },
      h("b", { class: "fp-tit" }, p.titulo),
      h("p", { class: "fp-det mut" }, p.det)),
    h("a", { class: "fp-link", href: p.href }, p.cta + " ›"));
}


export { faixaBloco, heroCard, pulsoBloco, piorAtrasoCard };
