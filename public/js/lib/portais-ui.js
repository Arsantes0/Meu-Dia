import { ls } from "./ls.js";
import { calcBanco, ordemParaZerar } from "../tempo/banco-horas.js";
// Janela do Sistema: completa na página Reino; no Foco, só o dia.
import { somaDias, hojeBR, fmt as dataBR } from "./datas.js";
import { fmt as dur } from "../tempo/formato.js";
import { confirmar, detalhes, h } from "./dom.js";
import { TITULOS, tituloDe, CONSTRUCOES, avancar, calendario } from "./imperio.js";
import { FENDA_MIN, INDICADORES, alvosDeMeta, avaliar, diasDevendo, clima, nivel, paraArquivar, rank, segunda, tarefasPendentes } from "./portais.js";

let estado = null, erro = "", pendentes = [];
export const temPortais = () => !!estado;
export const imperio = () => estado?.imp || null;
export const resultado = (mp, hoje, desde) => avaliar(estado, mp, hoje, desde);

let ctx = null; // registros usados para contar os portais

// A dívida do banco de horas vira um portal. É calculado na hora (não é salvo, não dá XP
// nem pode ser cancelado) e se fecha sozinho quando o saldo deixa de ser negativo.
export const diasDivida = () => diasDevendo(estado, hojeBR());
export function cartaoDivida(x) {
  if (x.saldo >= 0) return null;
  const itens = ordemParaZerar(x.paraZerar);
  const r = itens.length ? rank(itens[0][1]) : "E";
  return h("div", { class: "portal" },
    h("b", { class: `portal-rank r-${r}` }, r),
    h("div", { class: "portal-corpo" },
      h("b", {}, "Portal de dívida"),
      h("div", { class: "mut" }, `Banco de horas · devendo ${dur(-x.saldo)}${diasDivida() ? ` · aberto há ${diasDivida()} dia(s)` : ""}`),
      h("div", {}, itens.length ? `Para fechar: ${itens.map(([c, m]) => `${dur(m)} de ${c}`).join(" ou ")}.` : "Nenhuma atividade rende minutos. Ajuste as regras do banco.")));
}
// Como o de dívida, o portal de tarefas é calculado na hora: fecha sozinho quando nada estiver pendente.
function cartaoTarefas() {
  if (!pendentes.length) return null;
  const hoje = hojeBR(), n = pendentes.length, vencidas = pendentes.filter((t) => t.venc && t.venc < hoje).length;
  const r = rank(n * 15);
  return h("div", { class: "portal" },
    h("b", { class: `portal-rank r-${r}` }, r),
    h("div", { class: "portal-corpo" },
      h("b", {}, "Portal de tarefas"),
      h("div", { class: "mut" }, `${n} pendente(s)${vencidas ? ` · ${vencidas} vencida(s)` : ""}`),
      h("div", {}, pendentes.slice(0, 3).map((t) => t.nome).join(" · ") + (n > 3 ? ` · e mais ${n - 3}` : "")),
      h("a", { href: "/tarefas" }, "Abrir Tarefas")));
}
async function lerPendentes() {
  try {
    const r = await fetch("/api/tarefas/dados", { credentials: "same-origin" });
    if (r.ok) pendentes = tarefasPendentes((await r.json()).tarefas, hojeBR());
  } catch { /* sem tarefas configuradas ou sem conexão: o portal não aparece */ }
}
export async function enviar(b) {
  try {
    const r = await fetch("/api/portais", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro || "Erro " + r.status);
    estado = d.portais; erro = "";
  } catch (e) { erro = e.message; }
  if (b.acao === "cancelar" && ctx && !erro) await contar(); // a fuga pesa no reino na hora
  document.dispatchEvent(new CustomEvent("portais:mudou"));
}
async function contar() {
  const imp = avancar(estado, ctx.mp, hojeBR(), ctx.desde);
  if (JSON.stringify(imp) !== JSON.stringify(estado.imp)) await enviar({ acao: "reino", imp });
}
export async function sincronizar(mp, desde, banco, periodo) {
  ctx = { mp, desde, banco };
  await enviar({ acao: "ler" }); // a estabilidade atual decide a força dos portais da semana
  if (!estado) return;
  await contar(); // conta os portais e fecha os meses antes de abrir portais novos
  if (erro) return;
  const r = avaliar(estado, mp, hojeBR(), desde);
  const devendo = banco ? calcBanco(mp, banco, hojeBR(), 400, r.min).saldo < 0 : undefined;
  await lerPendentes();
  await enviar({ acao: "sync", est: r.estabilidade, devendo, alvos: alvosDeMeta(periodo, mp, hojeBR()) });
  const a = estado && paraArquivar(estado, mp, hojeBR(), desde);
  if (a) await enviar({ acao: "arquivar", ...a });
}

// Paisagem do reino (só na página Reino): o céu segue a estabilidade, as casas a população, e cada obra aparece quando erguida.
function paisagem(est, imp, clim) {
  const s = (tag, attrs, ...f) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.append(...f.flat());
    return el;
  };
  const ret = (x, y, w, alt, c) => s("rect", { x, y, width: w, height: alt, class: c });
  const pol = (points, c) => s("polygon", { points, class: c });
  const tempo = est >= 60 ? "sol" : est >= 35 ? "nublado" : "chuva";
  const nuvem = (x, y) => s("path", { d: `M${x} ${y}h44a10 10 0 0 0-4-19a15 15 0 0 0-28-3a11 11 0 0 0-12 22z`, class: "nuvem" });
  const obras = [["Escola", 14], ["Biblioteca", 74], ["Muralha", 248], ["Torre do Relógio", 312]].map(([nome, x]) => {
    const feita = !!imp?.obras.includes(nome);
    const forma = nome === "Muralha" ? [pol(`${x},150 ${x},118 ${x + 9},118 ${x + 9},126 ${x + 19},126 ${x + 19},118 ${x + 29},118 ${x + 29},126 ${x + 39},126 ${x + 39},118 ${x + 48},118 ${x + 48},150`, "pedra")]
      : nome === "Torre do Relógio" ? [ret(x + 10, 88, 24, 62, "pedra"), pol(`${x + 6},88 ${x + 22},64 ${x + 38},88`, "telhado"), s("circle", { cx: x + 22, cy: 102, r: 7, class: "luz" })]
      : [ret(x, 118, 46, 32, "pedra"), pol(`${x - 4},118 ${x + 23},98 ${x + 50},118`, "telhado"), ...(nome === "Escola" ? [ret(x + 18, 132, 10, 18, "porta")] : [8, 19, 30].map((d) => ret(x + d, 124, 7, 26, "porta")))];
    const ind = Object.keys(CONSTRUCOES).find((k) => CONSTRUCOES[k] === nome), n = imp?.seq?.[ind] || 0;
    const ruina = !feita && imp?.ruinas.includes(nome);
    // em obras, a construção vai ganhando cor a cada mês da sequência
    const estado = feita ? "obra" : n ? "obra andamento" : ruina ? "obra falta ruina" : "obra falta";
    const rotulo = feita ? nome : n ? `${nome}: em obras, ${n} de 4` : ruina ? `${nome}: em ruínas` : `${nome}: ainda não construída`;
    return s("g", { class: estado, ...(!feita && n ? { opacity: 0.25 + 0.2 * Math.min(3, n) } : {}) }, s("title", {}, rotulo), forma);
  });
  const casas = Array.from({ length: Math.min(12, Math.ceil((imp?.pop || 0) / 200)) }, (_, i) => {
    const x = 16 + i * 31, y = 162 + (i % 2) * 8;
    return s("g", {}, ret(x, y, 16, 12, "pedra"), pol(`${x - 3},${y} ${x + 8},${y - 9} ${x + 19},${y}`, "telhado"));
  });
  // o cenário cresce com o título do reino
  const porte = TITULOS.findIndex(([, nome]) => nome === tituloDe(imp?.pop || 0).nome);
  const arvore = (x) => s("g", {}, ret(x, 140, 4, 12, "porta"), s("circle", { cx: x + 2, cy: 136, r: 8, class: "copa" }));
  const extras = [
    porte >= 1 ? [arvore(66), arvore(128)] : [],
    porte >= 2 ? [ret(236, 140, 3, 12, "porta"), pol("228,140 238,130 248,140", "telhado")] : [],
    porte >= 3 ? [ret(189, 44, 2, 30, "porta"), pol("191,44 210,50 191,56", "telhado")] : [],
    porte >= 4 ? [arvore(298), arvore(366)] : [],
    porte >= 5 ? s("circle", { cx: 190, cy: 30, r: 7, class: "luz" }) : [],
  ].flat();
  const estrelas = [["Saber", 37], ["Cultura", 97], ["Defesa", 272], ["Ordem", 334]].map(([ind, x]) => {
    const nivel = imp?.obras.includes(CONSTRUCOES[ind]) ? Math.min(3, Math.floor((imp.seq?.[ind] || 0) / 4)) : 0;
    const t = s("text", { x, y: 58, "text-anchor": "middle", class: "luz" });
    t.textContent = "★".repeat(nivel);
    return t;
  });
  const feitas = imp?.obras.join(", ") || "nenhuma";
  return s("svg", { viewBox: "0 0 380 190", class: `paisagem ${tempo}`, role: "img", "aria-label": `Reino: ${clim}. Construções: ${feitas}.` },
    ret(0, 0, 380, 190, "ceu"),
    tempo === "sol" ? s("circle", { cx: 326, cy: 36, r: 18, class: "sol-disco" }) : [nuvem(40, 46), nuvem(270, 38), nuvem(170, 30)],
    tempo === "chuva" ? Array.from({ length: 24 }, (_, i) => s("path", { d: `M${14 + i * 16} ${52 + (i % 3) * 14}l-5 13`, class: "gota" })) : [],
    s("path", { d: "M0 138Q95 112 190 140T380 134V190H0z", class: "monte" }),
    ret(150, 98, 80, 52, "pedra"), ret(136, 76, 24, 74, "pedra"), ret(220, 76, 24, 74, "pedra"),
    pol("132,76 148,48 164,76", "telhado"), pol("216,76 232,48 248,76", "telhado"), pol("168,98 190,72 212,98", "telhado"),
    s("path", { d: "M180 150v-18a10 10 0 0 1 20 0v18z", class: "porta" }),
    obras,
    s("path", { d: "M0 152Q120 140 240 156T380 150V190H0z", class: "chao" }),
    casas, extras, estrelas);
}

// Moedas viram recompensas reais, definidas por você.
function recompensas(tes) {
  const nome = h("input", { placeholder: "Ex.: um episódio", maxlength: "40", "aria-label": "Nome da recompensa" });
  const preco = h("input", { type: "number", min: "1", placeholder: "Moedas", inputmode: "numeric", "aria-label": "Preço em moedas" });
  const meta = (estado.premios || []).find((p) => p.i === ls.get("reino_meta", null));
  const mirar = (id) => { ls.set("reino_meta", id); document.dispatchEvent(new Event("portais:mudou")); };
  return detalhes("reino-premios", "Recompensas", [
    meta ? h("div", { class: "objetivo" }, h("b", {}, `Meta: ${meta.n}`), h("progress", { max: meta.c, value: Math.min(tes, meta.c), "aria-label": "Progresso da meta" }),
      h("div", { class: "mut" }, tes >= meta.c ? "Já pode resgatar." : `Faltam ${meta.c - tes} moedas.`)) : null,
    (estado.premios || []).map((p) => h("div", { class: "premio" }, h("span", {}, `${p.n} (${p.c} moedas)`),
      h("button", { type: "button", class: "btn peq", disabled: tes < p.c ? "" : false, onclick: (ev) => confirmar(ev.currentTarget, () => enviar({ acao: "premio-resgatar", id: p.i }), "Gastar?") }, "Resgatar"),
      h("button", { type: "button", class: "btn sec peq", onclick: () => mirar(p.i) }, "Mirar"),
      h("button", { type: "button", class: "btn sec peq", onclick: (ev) => confirmar(ev.currentTarget, () => enviar({ acao: "premio-apagar", id: p.i }), "Apagar mesmo?") }, "Apagar"))),
    h("div", { class: "premio" }, nome, preco, h("button", { type: "button", class: "btn sec peq", onclick: () => enviar({ acao: "premio-criar", n: nome.value, c: preco.value }) }, "Criar")),
  ]);
}
// Resultado dos portais da semana em curso e o quanto falta para cada obra.
function andamento(imp, itens, hoje) {
  const vistos = itens.filter((p) => p.d >= segunda(hoje)).map((p) => imp.vistos?.[p.i]).filter((v) => v && v[0] !== "-");
  const soma = (i) => vistos.reduce((t, v) => t + v[i], 0), sin = (n) => (n > 0 ? `+${n}` : `${n}`);
  const perdidos = vistos.filter((v) => v[0] !== "v").length;
  return h("div", {},
    objetivo(imp),
    h("p", {}, vistos.length ? `Portais desta semana: ${sin(soma(1))} habitantes, ${sin(soma(2))} moedas, ${vistos.length - perdidos} vencido(s), ${perdidos} perdido(s).` : "Nenhum portal encerrado nesta semana."),
    Object.entries(CONSTRUCOES).map(([ind, obra]) => {
      const n = imp.obras.includes(obra) ? 4 : Math.min(4, imp.seq?.[ind] || 0);
      return h("div", { class: "reino-lin" }, h("span", {}, obra), h("progress", { max: 4, value: n, "aria-label": obra }), h("b", {}, imp.obras.includes(obra) ? "erguida" : `${n} de 4`));
    }),
    h("p", { class: "mut" }, `Cada obra pede 4 meses seguidos com o indicador em 70 ou mais.`));
}

// O que buscar agora: o próximo título e a obra mais adiantada.
function objetivo(imp) {
  const t = tituloDe(imp.pop);
  const [ind, obra] = Object.entries(CONSTRUCOES).filter(([, o]) => !imp.obras.includes(o)).sort(([a], [b]) => (imp.seq?.[b] || 0) - (imp.seq?.[a] || 0))[0] || [];
  return h("div", { class: "objetivo" }, h("b", {}, "Próximos objetivos"),
    t.proximo ? h("div", {}, `Virar ${t.proximo}: faltam ${t.falta.toLocaleString("pt-BR")} habitantes.`) : null,
    obra ? h("div", {}, `Erguer ${obra}: mantenha ${ind} em 70 ou mais por ${Math.max(1, 4 - (imp.seq?.[ind] || 0))} mês(es).`) : h("div", {}, "Todas as obras estão erguidas."));
}

function regras() {
  return detalhes("reino-regras", "O que afeta o reino", [[
    "Cada área alimenta um indicador: Estudo → Saber, Leitura → Cultura, Atividade física → Defesa, Tela → Ordem.",
    "A Estabilidade é a média dos quatro. No fim de cada semana (um mês do reino), a população cresce 4% com 80 ou mais, 2% com 60, 0,5% com 35; abaixo disso, encolhe.",
    "Portal vencido traz habitantes e moedas. Portal perdido ou fuga tira habitantes; o de elite é opcional e não pune.",
    "As moedas compram as recompensas que você criar. Se a população chegar a zero, o reino cai e outro é fundado.",
  ].map((x) => h("p", { class: "mut" }, x))]);
}

export function desenhar(el, mp, desde, completo) {
  const hoje = hojeBR(), aviso = erro ? h("p", { class: "erro" }, erro) : null;
  if (!estado) { el.replaceChildren(...[aviso, completo ? h("p", { class: "mut" }, "Ative o banco de horas para abrir portais.") : null].filter(Boolean)); return; }
  const r = avaliar(estado, mp, hoje, desde), n = nivel(r.xp);
  const abertos = r.itens.filter((p) => !p.fechado && (completo || p.d === hoje));
  const divida = ctx?.banco ? cartaoDivida(calcBanco(mp, ctx.banco, hoje, 400, r.min)) : null;
  const pequenos = (p) => Array.from({ length: p.dv }, (_, j) => {
    const feito = Math.max(0, Math.min(FENDA_MIN, p.feito - j * FENDA_MIN));
    return h("div", { class: "portal" },
      h("b", { class: "portal-rank r-E" }, "E"),
      h("div", { class: "portal-corpo" },
        h("b", {}, `Fenda da dívida ${j + 1} de ${p.dv}`),
        h("div", { class: "mut" }, `Hoje · ${p.a} · ${FENDA_MIN} min · Sistema`),
        h("progress", { max: FENDA_MIN, value: feito, "aria-label": `${feito} de ${FENDA_MIN} minutos` }),
        h("div", { class: "mut" }, feito >= FENDA_MIN ? "Fechada" : `${feito} de ${FENDA_MIN} min`)));
  });
  const cartao = (p) => {
    if (p.dv) return pequenos(p);
    const tela = p.a === "Tela";
    let remarcar = null;
    if (completo && !p.r && p.d > hoje) {
      const s = somaDias(p.d, -((new Date(p.d + "T00:00:00Z").getUTCDay() + 6) % 7));
      const opcoes = [0, 1, 2, 3, 4, 5, 6].map((i) => somaDias(s, i)).filter((d) => d >= hoje && d !== p.d);
      remarcar = h("select", { "aria-label": "Remarcar portal", onchange: (ev) => ev.target.value && enviar({ acao: "remarcar", id: p.i, d: ev.target.value }) },
        h("option", { value: "" }, "Remarcar…"), opcoes.map((d) => h("option", { value: d }, dataBR(d))));
    }
    return h("div", { class: "portal" },
      h("b", { class: `portal-rank r-${rank(tela ? p.valor : p.m + (p.m2 || 0))}` }, rank(tela ? p.valor : p.m + (p.m2 || 0))),
      h("div", { class: "portal-corpo" },
        h("b", {}, p.n || (p.mt ? `Portal da meta do ${p.mt === "ano" ? "ano" : "mês"}` : p.inv ? "Invasão" : p.o ? "Portal de elite (opcional)" : `Portal de ${p.a}`)),
        h("div", { class: "mut" }, `${p.d === hoje ? "Hoje" : dataBR(p.d)} · ${p.a2 ? `${p.a} ${p.m} min + ${p.a2} ${p.m2} min` : `${p.a} · ${tela ? "até " : ""}${p.m} min`}${p.s ? " · Sistema" : ""}`),
        p.d === hoje ? h("progress", { max: p.m + (p.m2 || 0), value: Math.min(p.feito, p.m + (p.m2 || 0)), "aria-label": `${p.feito} de ${p.m + (p.m2 || 0)} minutos` }) : null,
        h("div", { class: "mut" }, p.d === hoje && p.falta !== null ? `${p.feito} de ${p.m + (p.m2 || 0)} min · se o dia acabar agora: ${p.efeito > 0 ? "+" : ""}${p.efeito} min` : `Vale ${p.valor} min`),
        completo && !p.inv ? h("div", { class: "portal-acoes" }, remarcar,
          h("button", { type: "button", class: "btn sec peq", onclick: (ev) => confirmar(ev.currentTarget, () => enviar({ acao: "cancelar", id: p.i }), p.d === hoje && !p.o ? "Perder metade?" : "Cancelar mesmo?") }, p.d === hoje && !p.o ? "Fugir" : "Cancelar")) : null));
  };
  const sinal = (v) => (v > 0 ? ` ↑${v}` : v < 0 ? ` ↓${-v}` : "");
  const medidor = (nome, v, extra) => h("div", { class: "reino-lin" }, h("span", {}, nome), h("progress", { max: 100, value: v, "aria-label": nome }), h("b", {}, `${v}${extra}`));
  const reino = completo ? null : h("div", { class: "reino" }, h("b", {}, `Reino: ${clima(r.estabilidade)}`), medidor("Estabilidade", r.estabilidade, ""));
  const num = (v) => v.toLocaleString("pt-BR");
  const imp = completo ? estado.imp : null, cal = imp && calendario(imp.mes), queda = imp && !imp.mes && imp.quedas.at(-1);
  const numero = (rotulo, valor) => h("div", {}, h("b", {}, valor), h("span", { class: "mut" }, rotulo));
  const marco = completo ? h("div", { class: "marco" },
    paisagem(r.estabilidade, imp, clima(r.estabilidade)),
    h("div", { class: "marco-titulo" }, h("b", {}, `${imp ? tituloDe(imp.pop).nome + " · " : ""}${clima(r.estabilidade)}`), cal ? h("span", { class: "mut" }, `Ano ${cal.ano}, Mês ${cal.mes}`) : null),
    h("div", { class: "numeros" }, numero("estabilidade", r.estabilidade), imp ? [numero("habitantes", num(imp.pop)), numero("moedas", num(imp.tes))] : null),
    h("div", { class: "indicadores" }, Object.entries(r.reino).map(([k, v]) => h("div", { class: `ind ind-${k.toLowerCase()}` },
      h("span", {}, `${k} · ${Object.keys(INDICADORES).find((a) => INDICADORES[a] === k)}`), h("b", {}, `${v}${sinal(r.variacao[k])}`), h("progress", { max: 100, value: v, "aria-label": k })))),
    h("p", { class: "mut" }, "As setas mostram a sua influência nesta semana."),
    imp ? [andamento(imp, r.itens, hoje), recompensas(imp.tes)] : null,
    regras(),
    imp?.ruinas.length ? h("div", { class: "mut" }, `Ruínas: ${imp.ruinas.join(", ")}`) : null,
    imp?.rec ? h("div", { class: "mut" }, `Maior tesouro: ${num(imp.rec)} moedas`) : null,
    queda ? h("p", {}, `O reino anterior caiu após ${queda.meses} meses. Um novo foi fundado.`) : null) : null;
  const evolucao = completo && r.historico.length ? detalhes("portais-evolucao", "Minha evolução (8 semanas)", [r.historico.map((x) => h("div", { class: "mut" }, `Semana de ${dataBR(x.s)}: ${x.xp} XP · ${x.vitorias} vitória(s) em ${x.total} obrigatório(s)`,
      h("progress", { max: Math.max(1, ...r.historico.map((y) => y.xp)), value: x.xp, "aria-label": "XP da semana" })))]) : null;
  const tarefas = cartaoTarefas();
  el.replaceChildren(...[
    marco,
    reino,
    h("div", {}, h("b", {}, `Nível ${n.n}`), h("span", { class: "mut" }, ` · ${n.resta} de ${n.pede} XP · recorde ${r.recorde}`)),
    h("progress", { max: n.pede, value: n.resta, "aria-label": "Experiência" }),
    evolucao,
    aviso,
    divida,
    tarefas,
    ...abertos.flatMap(cartao),
    abertos.length || divida || tarefas ? null : h("p", { class: "mut" }, completo ? "Nenhum portal aberto." : "Nenhum portal hoje."),
    completo ? null : h("a", { href: "/reino" }, "Ver o Reino"),
  ].filter(Boolean));
}
