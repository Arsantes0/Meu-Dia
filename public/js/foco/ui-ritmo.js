// ui-ritmo.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { AREAS_MAPA, mapaAnual, valorCurto } from "./mapa.js";
import { faixasTipicas, frasePosicao } from "./tipica.js";
import { h } from "../lib/dom.js";
import { hojeBR, dias } from "../lib/datas.js";
import { hm, km1 } from "../lib/formato.js";
import { graficoBarras } from "../lib/graficos-mini.js";
import { ls } from "../lib/ls.js";
import { D } from "./estado.js";


// Contexto injetado pelo main (evita ciclo de importação entre UI e orquestração).
const _ctx = { rerender: () => {} };
export function configurarRitmo(ctx) { Object.assign(_ctx, ctx); }
// ------- Fase 10 · Mapa do Ano (mosaico diário de intensidade, com filtro por área) -------
let mapaAreaSel = "tempo"; // área exibida no momento
let mapaSelDia = null;     // ISO do dia escolhido para leitura em texto (null = nenhum)
// Preferência do usuário sobre o mosaico estar aberto; persistida localmente (recolhido por padrão).
let mapaAberto = ls.get("foco_mapa_aberto_v2", false) === true;

/** Navegação por teclado do mosaico: setas movem o foco, Enter/Espaço escolhem, Esc fecha. */
function tratarTeclaMapa(ev, grid) {
  const kids = [...grid.querySelectorAll(".md-c")];
  const i = kids.indexOf(document.activeElement);
  if (i < 0) return;
  const k = ev.key;
  let ni = i;
  if (k === "ArrowRight") ni = i + 1;
  else if (k === "ArrowLeft") ni = i - 1;
  else if (k === "ArrowDown") ni = i + 7;
  else if (k === "ArrowUp") ni = i - 7;
  else if (k === "Home") ni = Math.floor(i / 7) * 7;
  else if (k === "End") ni = Math.floor(i / 7) * 7 + 6;
  else if (k === "Enter" || k === " ") {
    const iso = kids[i].dataset.iso;
    mapaSelDia = mapaSelDia === iso ? null : iso;
    _ctx.rerender();
    return;
  } else if (k === "Escape") {
    if (mapaSelDia) { mapaSelDia = null; _ctx.rerender(); }
    return;
  } else return;
  ev.preventDefault();
  const alvo = kids[Math.max(0, Math.min(kids.length - 1, ni))];
  if (alvo) alvo.focus();
}

/** Roving tabindex: só a célula atualmente focada entra na sequência de tabulação. */
function prepararFocoMapa(grid, isoInicial) {
  const marcar = (el) => {
    for (const c of grid.querySelectorAll(".md-c")) c.setAttribute("tabindex", c === el ? "0" : "-1");
  };
  grid.addEventListener("focusin", (ev) => {
    if (ev.target && ev.target.classList.contains("md-c")) marcar(ev.target);
  });
  const ini = [...grid.querySelectorAll(".md-c")].find((c) => c.dataset.iso === isoInicial)
    || grid.querySelector(".md-c");
  if (ini) ini.setAttribute("tabindex", "0");
}

function mapaAnoBloco() {
  const m = mapaAnual(D.dados, hojeBR(), mapaAreaSel);
  const selCel = mapaSelDia ? m.celulas.find((c) => c.iso === mapaSelDia) : null;
  const intensidadeNome = ["sem registro", "baixa", "média", "alta", "muito alta"];
  const resumo = h("p", { class: "mut" },
    m.area.desc + " por dia em " + m.ano + " — cada quadradinho é um dia. "
      + m.ativos + " dia(s) com registro"
      + (m.melhor ? " · maior dia: " + m.melhor.diaLindo + " (" + m.melhor.rotulo + ")" : "") + ".");
  const grid = h("div", { class: "md-grid", role: "grid", "aria-label": "Mosaico diário de " + m.ano },
    ...Array.from({ length: m.blanks.length }, () => h("div", { class: "md-vazio" })),
    ...m.celulas.map((c) => {
      const marcada = mapaSelDia === c.iso;
      return h("div", {
        class: "md-c md-l" + c.nivel + (marcada ? " md-sel" : ""),
        role: "gridcell",
        tabindex: "-1",
        "data-iso": c.iso,
        title: c.diaLindo + " · " + c.rotulo,
        "aria-label": c.diaLindo + ": " + (c.valor > 0 ? c.rotulo : "sem registro"),
        "aria-selected": marcada ? "true" : "false",
        onclick: () => { mapaSelDia = marcada ? null : c.iso; _ctx.rerender(); }
      }, valorCurto(c.valor));
    })
  );
  grid.addEventListener("keydown", (ev) => tratarTeclaMapa(ev, grid));
  prepararFocoMapa(grid, hojeBR());
  const seletor = h("select", {
    class: "md-area",
    "aria-label": "Área mostrada no mapa do ano",
    onchange: (ev) => { mapaAreaSel = ev.target.value; mapaSelDia = null; _ctx.rerender(); }
  }, ...AREAS_MAPA.map((a) => h("option", { value: a.id, selected: a.id === mapaAreaSel ? "" : false }, a.nome)));
  const legenda = h("div", { class: "md-legenda mut" },
    h("span", {}, "Sem registro"),
    h("span", { class: "md-chip md-l0" }),
    h("span", {}, "→ mais registrado"),
    ...[1, 2, 3, 4].map((n) => h("span", { class: "md-chip md-l" + n })),
    h("span", {}, "(cor = intensidade comparada ao seu próprio ano; números dentro dos dias)")
  );
  const leitura = selCel
    ? h("p", { class: "md-readout" },
        h("b", {}, new Date(selCel.iso + "T12:00:00Z").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) + " — "),
        selCel.valor > 0 ? selCel.rotulo + " · intensidade " + intensidadeNome[selCel.nivel] : "sem registro nesta data",
        " ",
        h("button", { type: "button", class: "btn sec peq", onclick: () => { mapaSelDia = null; _ctx.rerender(); } }, "Fechar"))
    : h("p", { class: "md-readout mut" }, "Toque num dia (ou navegue com as setas) para ver o valor.");
  const resumoCurto = m.ativos + " dia(s) com registro" + (m.melhor ? " · maior dia: " + m.melhor.diaLindo + " (" + m.melhor.rotulo + ")" : "");
  return h("details", {
    class: "card foco-col mapa-card md-detalhe area-" + mapaAreaSel,
    open: mapaAberto ? "" : false,
    ontoggle: (ev) => {
      mapaAberto = ev.currentTarget.open;
      ls.set("foco_mapa_aberto_v2", mapaAberto); // a preferência sobrevive às próximas visitas
    },
  },
    h("summary", {},
      h("span", { class: "md-seta" }, "▸"),
      h("span", { class: "md-titulo" }, "Mapa do Ano"),
      h("span", { class: "md-resumo mut" }, resumoCurto)),
    resumo,
    h("div", { class: "md-topo" }, seletor),
    grid,
    legenda,
    leitura
  );
}

// ------- Fase 11 · Faixa típica (banda das últimas 8 semanas × semana corrente) -------
const nf1 = (v) => { // número legível: inteiros limpos, uma casa decimal quando pequeno
  const n = Number(v) || 0;
  return String(Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10).replace(".", ",");
};

function faixaTipicaBloco() {
  const itens = faixasTipicas(D.dados, hojeBR());
  const linhas = itens.map((it) => {
    if (it.semBase) {
      return h("div", { class: "ft-row ft-bloqueado" },
        h("span", { class: "ft-nome " + it.cor }, it.nome),
        h("span", { class: "ft-txt mut" }, frasePosicao(it) + " Base atual: " + it.nSemana + " semana(s) com registro.")
      );
    }
    const span = it.escalaHi - it.escalaLo || 1;
    const clamp = (x) => Math.max(0, Math.min(100, x));
    const pAt = clamp(((it.atual - it.escalaLo) / span) * 100);
    const pInf = clamp(((it.inf - it.escalaLo) / span) * 100);
    const pSup = clamp(((it.sup - it.escalaLo) / span) * 100);
    return h("div", { class: "ft-row" },
      h("div", { class: "ft-head" },
        h("span", { class: "ft-nome " + it.cor }, it.nome),
        h("span", { class: "ft-status ft-" + it.posicao }, frasePosicao(it))
      ),
      h("div", { class: "ft-track", role: "img", "aria-label": it.nome + ": esta semana " + nf1(it.atual) + " " + it.un + "; faixa de " + nf1(it.inf) + " a " + nf1(it.sup) + "; média " + nf1(it.media) + "." },
        h("i", { class: "ft-band", style: "left:" + pInf.toFixed(1) + "%;width:" + (pSup - pInf).toFixed(1) + "%" }),
        h("i", { class: "ft-dot", style: "left:" + pAt.toFixed(1) + "%", title: it.atual + " " + it.un + " nesta semana" })
      ),
      h("p", { class: "ft-sub mut" }, nf1(it.atual) + " " + it.un + " nesta semana (parcial) · faixa " + nf1(it.inf) + "–" + nf1(it.sup) + " · média " + nf1(it.media))
    );
  });
  const bloqueados = itens.filter((i) => i.semBase).length;
  return h("div", { class: "card foco-col tipica-card" },
    h("h2", { class: "u-mt0" }, "Faixa típica"),
    h("p", { class: "mut" }, "Como está esta semana contra o seu ritmo habitual — a faixa é a média ± dispersão das últimas 8 semanas fechadas." + (bloqueados ? " " + bloqueados + " sinal(is) ainda sem base suficiente para desenhar." : "")),
    ...linhas
  );
}

// ------- v105 · novos blocos da página Foco (itens 1–10 das sugestões) -------
function elFromHtml(html) {
  const d = document.createElement("div");
  d.innerHTML = String(html).trim();
  return d.firstElementChild || d;
}

function barraMeta(pct) {
  if (pct === null || pct === undefined) return null;
  const p = Math.min(100, Math.max(0, Math.round(pct)));
  return h("div", { class: "barra-fina" }, h("i", { "data-w": String(p) }));
}

function linhaMeta(classe, nome, valorTxt, pct, sub) {
  return h("div", { class: "meta-linha " + classe },
    h("div", { class: "meta-top" }, h("b", {}, nome), " ", h("span", { class: "mut" }, valorTxt)),
    barraMeta(pct),
    sub ? h("div", { class: "mut meta-sub" }, sub) : null);
}

function metasCard(v, m, extras) {
  v = v || {}; m = m || {};
  const t = v.tempo || {}, l = v.leitura || {}, e = v.estudo || {}, ta = v.tarefas || {}, p = v.pedal || {};
  const mt = m.tempo || {}, ml = m.leitura || {}, me = m.estudo || {}, mr = m.tarefas || {}, mp = m.pedal || {};
  const linhas = [];
  // Tempo: volume da semana × semana anterior (sem meta diária única explícita)
  const tempoSub = mt.delta !== null ? (mt.delta >= 0 ? "+" : "") + mt.delta + "% vs semana anterior" : "registre um bloco hoje para começar";
  linhas.push(linhaMeta("area-tempo", "Tempo produtivo", t.minSemana + " min em " + t.ativos7 + " dia(s)", null, tempoSub));
  // Leitura: ritmo atual ÷ meta diária
  const leiPct = l.metaDia > 0 && l.taxa > 0 ? (l.taxa / l.metaDia) * 100 : null;
  const leiValor = l.metaDia > 0 ? Math.round(l.taxa) + " de " + l.metaDia + " pág/dia" : Math.round(l.taxa) + " pág/dia ativo";
  const leiSub = ml.deltaPag !== null ? (ml.deltaPag >= 0 ? "+" : "") + ml.deltaPag + "% vs semana anterior" : null;
  linhas.push(linhaMeta("area-leitura", "Leitura", leiValor, leiPct, leiSub));
  // Estudo: minutos na semana ÷ meta semanal espelhada (meta diária × 7)
  const minEst = me.minSemana ?? me.min7 ?? 0;
  const estPct = me.metaSemanaMin > 0 && minEst > 0 ? (minEst / me.metaSemanaMin) * 100 : null;
  const estValor = me.metaSemanaMin > 0 ? minEst + " de " + me.metaSemanaMin + " min" : minEst + " min nesta semana";
  const estSub = me.deltaMin !== null ? (me.deltaMin >= 0 ? "+" : "") + me.deltaMin + " min vs mesmos dias da semana anterior (" + me.minAnt + " min)" : null;
  linhas.push(linhaMeta("area-estudo", "Estudo", estValor, estPct, estSub));
  // Pedal: meta própria em km ou referência espelhada do Tempo
  let pedPct = null, pedValor = "", pedSub = null;
  if (p.metaKm > 0) {
    pedPct = ((p.kmSemana || 0) / p.metaKm) * 100;
    pedValor = km1(Math.round((p.kmSemana || 0) * 10) / 10) + " de " + p.metaKm + " km";
  } else if (p.ref && p.ref.modo === "minutos" && p.ref.minSemana > 0) {
    pedPct = ((p.minCal || 0) / p.ref.minSemana) * 100;
    pedValor = hm(p.minCal || 0) + " de " + hm(p.ref.minSemana) + " (ref. do Tempo)";
  } else if (p.ref && p.ref.modo === "vezes") {
    pedPct = p.ref.vezes > 0 ? ((p.nCal || 0) / p.ref.vezes) * 100 : null;
    pedValor = (p.nCal || 0) + " de " + p.ref.vezes + " saída(s) mín. " + hm(p.ref.minPorVez);
  } else {
    pedValor = km1(Math.round((p.kmSemana || 0) * 10) / 10) + " km nesta semana";
  }
  if (mp.delta !== null) pedSub = (mp.delta >= 0 ? "+" : "") + mp.delta + "% vs semana anterior";
  linhas.push(linhaMeta("area-pedal", "Pedal", pedValor, pedPct, pedSub));
  // Rotinas em dia
  const rotPct = ta.rotinasTot > 0 ? ((ta.rotinasOk || 0) / ta.rotinasTot) * 100 : null;
  linhas.push(linhaMeta("area-tarefas", "Rotinas em dia", (ta.rotinasOk || 0) + "/" + (ta.rotinasTot || 0), rotPct,
    ta.rotinasTot > 0 ? "rotinas cumpridas nos últimos 7 dias" : "sem rotinas definidas ainda"));
  return h("div", { class: "card foco-col" },
    h("h2", { class: "u-mt0" }, "Metas desta semana"),
    h("p", { class: "mut" }, "Onde você está em relação ao que se comprometeu — com o alvo explícito quando existe."),
    ...linhas);
}

function tendenciaCard(serie) {
  serie = serie || {};
  const defs = [
    { chave: "tempo", nome: "Tempo produtivo (min por semana)", cor: "var(--accent)" },
    { chave: "leitura", nome: "Leitura (páginas por semana)", cor: "var(--c-leitura)" },
    { chave: "estudo", nome: "Estudo (min por semana)", cor: "var(--c-estudo)" },
    { chave: "pedal", nome: "Pedal (km por semana)", cor: "var(--c-pedal)" },
  ];
  const blocos = defs.filter((d) => Array.isArray(serie[d.chave]) && serie[d.chave].some((v) => v > 0)).map((d) => {
    const barras = (serie[d.chave] || []).map((v, i) => ({ rotulo: (serie.rotulos && serie.rotulos[i]) || "", valor: v }));
    return h("div", { class: "tend-bloco" },
      h("h3", { class: "mut tend-titulo" }, d.nome),
      elFromHtml(graficoBarras(barras, { W: 42, H: 88, padTop: 14, cor: d.cor, formatar: (val) => (val >= 1000 ? (Math.round(val / 100) / 10).toFixed(1) + "k" : String(Math.round(val))) })));
  });
  if (!blocos.length) return null;
  return h("div", { class: "card foco-col" },
    h("h2", { class: "u-mt0" }, "Tendência das últimas semanas"),
    h("p", { class: "mut" }, "Semanas seg–dom já fechadas (não conta a semana corrente)."),
    ...blocos);
}



export { mapaAnoBloco, faixaTipicaBloco, metasCard, tendenciaCard };
