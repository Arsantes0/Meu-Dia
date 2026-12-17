// Página Foco: junta os dados das áreas (Tarefas, Tempo, Leitura, Estudo, Pedal) e mostra
// pontos fortes, pontos de atenção e sugestões de foco para dia, semana e mês.
// Só lê (GETs); nada é enviado ou alterado daqui.

import { analisar } from "./analise.js";
import { pulsoSinais } from "./pulso.js";
import { montarTrilha, contarGrupos } from "./trilha.js";
import { faixaDoDia, saudacaoParaHora, horaSP, JANELA_INI, JANELA_FIM } from "./faixa.js";
import { criarAcoesFoco } from "./acoes.js";
import { AREAS_MAPA, mapaAnual, valorCurto } from "./mapa.js";
import { faixasTipicas, frasePosicao, MIN_SEMANAS_BASE } from "./tipica.js";
// Rituais (Marco D): check-in noturno, revisão semanal e memória dos últimos 12 meses
import { criarCheckin } from "./checkin.js";
import { criarRevisao, ETAPAS } from "./revisao.js";
import { linhaDoTempo, marcosPessoais, montarMarkdown } from "./arquivo.js";
import { baixarArquivo } from "../lib/exportar.js";
import { horasDoDia, lerLog } from "../lib/uso.js";
import { sincronizarUso } from "../lib/uso-sync.js";
import { $, h } from "../lib/dom.js";
import { hojeBR, dias, fmt, somaDias } from "../lib/datas.js";
import { hm, km1 } from "../lib/formato.js";
import { kpiLinha, graficoBarras } from "../lib/graficos-mini.js";
import { criarSessao } from "../lib/sessaoApp.js";
import { ls } from "../lib/ls.js";
import { sequenciaDeTarefas } from "../lib/impulso.js";

import { anunciar } from "../lib/aviso.js";
const S = { logado: false, temDados: false };
const D = {};
const avisoErro = [];
let fontesFalhas = []; // áreas que falharam na última carga (permite retentar só elas)

// Área ao vivo discreta: anuncia atualizações e falhas para leitores de tela.


let precisaLogin = false;
let _carregando = false; // evita sobrepor cargas quando o intervalo dispara ou a volta da aba coincide

// O Foco não usa o criaApi (lib/api.js), então avisa sozinho a faixa "Tudo salvo · Conectando…" (comum.js).
// Sem isso a faixa ficava em "Conectando…" para sempre, mesmo com os dados na tela.
const avisaSync = (resultado) => { try { if (typeof window.statusSync === "function") window.statusSync("fim", false, resultado); } catch {} };

async function getJSON(url, ms = 9000) {
  const ct = new AbortController();
  const timer = setTimeout(() => ct.abort(), ms);
  let r;
  try {
    r = await fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" }, signal: ct.signal });
  } catch (e) {
    avisaSync(e && e.name === "AbortError" ? "servidor" : "rede");
    throw e;
  } finally { clearTimeout(timer); }
  if (r.status === 401 || r.status === 403) {
    precisaLogin = true;
    avisaSync("sessao");
    throw new Error("Sessão expirada.");
  }
  if (!r.ok) { avisaSync("servidor"); throw new Error("HTTP " + r.status); }
  avisaSync("ok");
  return r.json();
}

async function carregar(opcoes) {
  if (_carregando) return;
  _carregando = true;
  sincronizarUso(); // registro por hora feito em outros aparelhos (redesenha quando chega)
  const FRESCA = Boolean(opcoes && opcoes.fresco);
  const comFresco = (u) => (FRESCA && !u.includes("fresco=")) ? u + (u.includes("?") ? "&" : "?") + "fresco=1" : u;
  const todas = [
    ["tempo", () => getJSON(comFresco("/api/tudo"))],
    ["estudo", () => getJSON(comFresco("/api/estudo"))],
    ["tarefas", () => getJSON(comFresco("/api/tarefas/dados?fresco=1"))],
    ["pedal", () => getJSON(comFresco("/api/pedal"))],
  ];
  const fontes = (opcoes && opcoes.somente)
    ? todas.filter(([k]) => opcoes.somente.includes(k))
    : todas;
  try {
  const resultado = {};
  const btn = $("recarregar");
  const rotulo = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "Atualizando…"; }
  if (!D.dados && !usandoRetrato) mostrarEsqueleto(); // primeira abertura: esboço do painel enquanto carrega
  const res = await Promise.allSettled(fontes.map(([k, f]) => f().then((v) => { resultado[k] = v; })));
  if (btn) { btn.disabled = false; btn.textContent = rotulo; }
  // limpa apenas as entradas das fontes tentadas agora (as demais continuam visíveis)
  const chavesTentadas = new Set(fontes.map(([k]) => k));
  for (let i = avisoErro.length - 1; i >= 0; i--) {
    const achada = fontes.find(([k]) => avisoErro[i].startsWith(k + ": "));
    if (achada && chavesTentadas.has(achada[0])) avisoErro.splice(i, 1);
  }
  res.forEach((r, i) => {
    if (r.status === "rejected") avisoErro.push(fontes[i][0] + ": " + r.reason.message);
  });
  fontesFalhas = res.map((r, i) => (r.status === "rejected" ? fontes[i][0] : null)).filter(Boolean);
  if (!resultado.tempo && !resultado.tarefas && !resultado.estudo && !resultado.pedal) {
    S.temDados = false;
    if (precisaLogin) { mostrarLogin(""); return; }
    if (!usandoRetrato) {
      $("app").replaceChildren(h("p", { class: "vazio" }, "Sem dados disponíveis no momento. Tente Atualizar em instantes."));
    } else {
      anunciar("Não foi possível atualizar agora — continuando com o retrato salvo.");
    }
    return;
  }
  S.logado = true;
  S.temDados = true;
  D.dados = Object.assign({}, D.dados || {}, resultado);
  usandoRetrato = false;          // a sessão já tem dados desta conversa
  salvarRetrato();                // Fase 8: guarda para offline/abertura seguinte
  // Carrega os rituais (check-in e revisão) assim que há dados — uma única vez.
  if (!rituaisProntos) {
    rituaisProntos = true;
    Promise.all([checkinStore.carregar(), revisaoStore.carregar()]).catch(() => {});
  }
  carimboAtualizacao();
  renderizar();
  const nomesFontes = { tempo: "Tempo", estudo: "Estudo", tarefas: "Tarefas e Casa", pedal: "Pedal" };
  if (fontesFalhas.length) anunciar("Painel atualizado com falhas: " + fontesFalhas.map((k) => nomesFontes[k]).join(", ") + ".");
  else anunciar("Painel atualizado.");
  } finally { _carregando = false; }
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

// ------- Fase 5 · Faixa do Dia (presença hora a hora dentro da janela do dia) -------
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

// ------- Fases 6–7 · Trilha de Hoje (fila única + ações inline com desfazer) -------
const TRL_META = {
  tarefa: ["Tarefa", "area-tarefas"], rotina: ["Rotina", "area-casa"],
  revisao: ["Revisão", "area-estudo"], livro: ["Leitura", "area-leitura"],
};

/** Marca visual rápida no item que está saindo da fila (respeita reduced-motion via CSS). */
function marcarSaindo(item) {
  const el = document.querySelector('[data-chave="' + item.tipo + ":" + item.id + '"]');
  if (!el) return;
  el.classList.add("saindo");
  setTimeout(() => el.classList.remove("saindo"), 400);
}

function trilhaBloco(itens, acoes) {
  itens = itens || [];
  const n = itens.length;
  const linhas = itens.map((it) => {
    const meta = TRL_META[it.tipo] || ["Item", ""];
    const cor = meta[1];
    const chave = it.tipo + ":" + it.id;
    const ocupado = acoes.estaOcupado(chave);
    const btns = [];
    if (it.tipo === "tarefa" || it.tipo === "rotina") {
      btns.push(h("button", { type: "button", class: "btn peq trl-btn", "aria-label": "Concluir: " + it.nome, disabled: ocupado, onclick: (ev) => { ev.preventDefault(); marcarSaindo(it); acoes.concluir(it); } }, "Concluir"));
      btns.push(h("button", { type: "button", class: "btn sec peq trl-btn", "aria-label": "Adiar por um dia: " + it.nome, disabled: ocupado, onclick: (ev) => { ev.preventDefault(); acoes.adiar(it); } }, "Adiar"));
    } else if (it.tipo === "revisao") {
      btns.push(h("button", { type: "button", class: "btn peq trl-btn", "aria-label": "Marcar revisão como feita: " + it.nome, disabled: ocupado, onclick: (ev) => { ev.preventDefault(); acoes.marcarRevisto(it); } }, "Revisar ✓"));
      btns.push(h("button", { type: "button", class: "btn sec peq trl-btn", "aria-label": "Adiar revisão por um dia: " + it.nome, disabled: ocupado, onclick: (ev) => { ev.preventDefault(); acoes.adiarRevisao(it); } }, "Adiar"));
    } else {
      btns.push(h("a", { class: "btn sec peq trl-link", href: it.href }, "Abrir ›"));
    }
    return h("li", { class: "trl-item " + cor, "data-chave": chave },
      h("span", { class: "trl-badge " + cor }, meta[0]),
      h("span", { class: "trl-txt" }, h("b", {}, it.nome), " ", h("span", { class: "mut" }, "(" + it.det + ")")),
      h("span", { class: "trl-acoes" }, ...btns));
  });
  const grupos = contarGrupos(itens);
  const resumoGrupos = ["tarefa", "rotina", "revisao", "livro"]
    .filter((k) => grupos[k] > 0).map((k) => grupos[k] + " " + ({ tarefa: "tarefa(s)", rotina: "rotina(s)", revisao: "revisão(ões)", livro: "leitura(s)" })[k]);
  return h("div", { class: "card foco-col trilha-card" },
    h("h2", { class: "u-mt0" }, "Para resolver agora"),
    n
      ? h("p", { class: "mut" }, resumoGrupos.join(" · ") + ". Um passo de cada vez.")
      : h("p", { class: "mut" }, "Nada pendente na frente — você está em dia."),
    n ? h("ul", { class: "trilha" }, ...linhas)
      : h("div", { class: "card-links" },
        h("a", { href: "/tarefas" }, "Abrir Tarefas"),
        h("a", { href: "/casa" }, "Casa"),
        h("a", { href: "/estudo" }, "Estudar"),
        h("a", { href: "/leitura" }, "Ler"))
  );
}

// ------- Toasts de ação (com Desfazer) -------
function garantirToasts() {
  let el = document.getElementById("foco-toasts");
  if (!el) {
    el = h("div", { id: "foco-toasts", class: "toasts", role: "status", "aria-live": "polite" });
    document.body.append(el);
  }
  return el;
}

function mostrarToast(msg, acao) {
  const fechar = () => {
    box.classList.add("saindo");
    clearTimeout(box._t);
    setTimeout(() => { try { box.remove(); } catch {} }, 240);
  };
  const box = h("div", { class: "toast" }, h("span", {}, msg));
  if (acao && typeof acao.onClick === "function") {
    box.append(h("button", { type: "button", class: "toast-desfazer", onclick: () => { acao.onClick(); fechar(); } }, acao.texto || "Desfazer"));
  }
  box._t = setTimeout(fechar, 5600);
  garantirToasts().append(box);
}

/** Esboço do painel para a primeira abertura (sem dados na memória): puro CSS, sem dados inventados. */
function mostrarEsqueleto() {
  const app = $("app");
  if (!app || app.childElementCount) return;
  const sk = (classe) => h("div", { class: "sk " + classe });
  app.replaceChildren(
    h("section", { class: "sk-faixa" }, sk("sk-ln")),
    h("div", { class: "sk-card" }, sk("sk-tit"), sk("sk-ln"), sk("sk-ln")),
    h("div", { class: "sk-card" }, sk("sk-tit"), sk("sk-ln"), sk("sk-ln"), sk("sk-ln"))
  );
}

// ------- Fase 8 · último retrato válido (offline/fast-start) -------
const K_RETRATO = "foco_retrato_v1";
let usandoRetrato = false;

function salvarRetrato() {
  try {
    const d = D.dados || {};
    const payload = { ts: Date.now(), fontes: { tempo: d.tempo || null, estudo: d.estudo || null, tarefas: d.tarefas || null, pedal: d.pedal || null } };
    localStorage.setItem(K_RETRATO, JSON.stringify(payload));
  } catch { /* cota cheia: sem retrato desta vez */ }
}

function lerRetratoPayload() {
  try {
    const v = JSON.parse(localStorage.getItem(K_RETRATO) || "null");
    return v && v.fontes ? v : null;
  } catch { return null; }
}

function iniciarComRetrato() {
  const p = lerRetratoPayload();
  if (!p) return;
  D.dados = Object.assign({}, D.dados || {}, p.fontes);
  usandoRetrato = true;
  S.logado = true;
  S.temDados = true;
  renderizar();                       // já mostra enquanto a rede responde
}

function bannerRetrato() {
  if (!usandoRetrato) return null;
  const p = lerRetratoPayload();
  const t = p && p.ts ? new Date(p.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "de antes";
  return h("div", { class: "card aviso-card" },
    h("h2", { class: "u-mt0" }, "Mostrando o último retrato"),
    h("p", { class: "mut" }, "Salvo às " + t + " · os dados podem estar desatualizados até a atualização terminar."));
}

// ------- Ações da trilha: ligação com a API e atualização em segundo plano -------
async function focoFetch(url, corpo, metodo) {
  const ct = new AbortController();
  const timer = setTimeout(() => ct.abort(), 9000);
  let r;
  try {
    r = await fetch(url, {
      method: metodo || (corpo ? "POST" : "GET"),
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: ct.signal,
    });
  } catch (e) {
    avisaSync(e && e.name === "AbortError" ? "servidor" : "rede");
    throw e;
  } finally { clearTimeout(timer); }
  if (r.status === 401 || r.status === 403) { precisaLogin = true; avisaSync("sessao"); throw new Error("Sessão expirada."); }
  if (!r.ok) { avisaSync("servidor"); throw new Error("HTTP " + r.status); }
  avisaSync("ok");
  return r.json();
}

const chamarFoco = (caminho, corpo, metodo) =>
  focoFetch(/^\/api\//.test(caminho) ? caminho : "/api/tarefas" + caminho, corpo, metodo);

function patchTarefa(id, changes, pedirSnap) {
  const lista = (D.dados && D.dados.tarefas && D.dados.tarefas.tarefas) || [];
  const t = lista.find((x) => String(x.id) === String(id));
  if (!t) return pedirSnap ? { antes: null } : undefined;
  const antes = { status: t.status, ultima: t.ultima, venc: t.venc };
  Object.assign(t, changes);
  return pedirSnap ? { antes } : undefined;
}

function patchRevisao(id, changes, pedirSnap) {
  const lista = (D.dados && D.dados.estudo && D.dados.estudo.assuntos) || [];
  const a = lista.find((x) => String(x.id) === String(id));
  if (!a) return pedirSnap ? { antes: null } : undefined;
  const antes = { prox: a.prox };
  Object.assign(a, changes);
  return pedirSnap ? { antes } : undefined;
}

let _confTimer = null; // confirmação final em segundo plano (uma por vez)
function agendarConfirmacao() {
  if (_confTimer) clearTimeout(_confTimer);
  _confTimer = setTimeout(() => {
    _confTimer = null;
    if (typeof document !== "undefined" && !document.hidden) carregar({ fresco: true });
  }, 2500);
}

const acoesTrilha = criarAcoesFoco({
  getHoje: () => hojeBR(),
  chamar: chamarFoco,
  patchTarefa,
  patchRevisao,
  obterTarefa: (id) => ((D.dados && D.dados.tarefas && D.dados.tarefas.tarefas) || []).find((t) => String(t.id) === String(id)) || null,
  aposAcao: () => { renderizar(); agendarConfirmacao(); },
  toast: mostrarToast,
});

// Rituais (Fases 12–13 · Marco D): stores com a rede injetada; gravam na config geral do app.
const checkinStore = criarCheckin({ getHoje: hojeBR, chamar: chamarFoco, aoMudar: () => { if (D.dados) renderizar(); } });
const revisaoStore = criarRevisao({ getHoje: hojeBR, chamar: chamarFoco, aoMudar: () => { if (D.dados) renderizar(); } });
let rituaisProntos = false;   // carrega os rituais uma única vez, quando houver dados
let revisaoAberta = false;    // painel da revisão aberto/fechado

// ------- composição dos cards (foco primeiro, evidências depois) -------
// Próximos passos por horizonte (abas Hoje · Semana · Mês · Ano), um cartão compacto por item.
const AREAS_PASSO = [
  ["/tempo", "tempo", "⏱️", "Tempo", "Registrar"],
  ["/leitura", "leitura", "📚", "Leitura", "Registrar leitura"],
  ["/estudo", "estudo", "🧠", "Estudo", "Estudar"],
  ["/pedal", "pedal", "🚲", "Pedal", "Registrar saída"],
  ["/casa", "casa", "🏠", "Casa", "Ver Casa"],
  ["/tarefas", "tarefas", "✅", "Tarefas", "Ver tarefas"],
];
const areaDoPasso = (href) => AREAS_PASSO.find((a) => String(href || "").startsWith(a[0])) || ["", "geral", "🎯", "Geral", "Abrir"];
let passosAba = null; // horizonte escolhido; null = o primeiro que tem itens

function cartaoPasso(it) {
  const txt = typeof it === "string" ? it : it.t, href = typeof it === "string" ? null : it.href;
  const [, cls, ico, nome, verbo] = areaDoPasso(href);
  const p = typeof it === "object" && Number.isFinite(it.p) ? it.p : null;
  return h("li", { class: "pa-card area-" + cls },
    h("div", { class: "pa-topo" }, h("span", { class: "pa-ico", "aria-hidden": "true" }, ico), h("span", { class: "pa-area" }, nome),
      p != null ? h("span", { class: "pa-pct" }, p + "%") : null),
    h("p", { class: "pa-txt" }, txt),
    p != null ? h("div", { class: "barra-fina", role: "img", "aria-label": p + "% cumprido" }, h("i", { "data-w": String(p) })) : null,
    href ? h("a", { class: "btn sec peq pa-acao", href }, verbo + " ›") : null);
}

function proxPassosCard(r) {
  const grupos = [
    { chave: "hoje", rotulo: "Hoje", vazio: "Nada pendente para hoje.", itens: r.focoDia },
    { chave: "semana", rotulo: "Semana", vazio: "Nada pendente para esta semana.", itens: r.focoSemana },
    { chave: "mes", rotulo: "Mês", vazio: "Nada pendente para este mês.", itens: r.focoMes },
    { chave: "ano", rotulo: "Ano", vazio: "Nada pendente para este ano.", itens: r.focoAno || [] },
  ];
  if (!grupos.some((g) => g.chave === passosAba)) passosAba = (grupos.find((g) => g.itens.length) || grupos[0]).chave;
  const painel = h("div", { class: "pa-painel", role: "tabpanel", id: "pa-painel" });
  const abas = h("div", { class: "pa-abas", role: "tablist", "aria-label": "Horizonte dos próximos passos" });
  const botoes = grupos.map((g) => h("button", {
    type: "button", role: "tab", class: "pa-aba", id: "pa-aba-" + g.chave, "aria-controls": "pa-painel",
    onclick: () => { passosAba = g.chave; pintar(); },
  }, g.rotulo, g.itens.length ? h("span", { class: "pa-n" }, String(g.itens.length)) : null));
  abas.append(...botoes);
  function pintar() {
    const g = grupos.find((x) => x.chave === passosAba);
    botoes.forEach((b, i) => { b.setAttribute("aria-selected", grupos[i].chave === passosAba ? "true" : "false"); });
    painel.setAttribute("aria-labelledby", "pa-aba-" + g.chave);
    painel.replaceChildren(g.itens.length ? h("ul", { class: "pa-lista" }, ...g.itens.map(cartaoPasso)) : h("p", { class: "mut" }, g.vazio));
  }
  pintar();
  const total = grupos.reduce((t, g) => t + g.itens.length, 0);
  return h("div", { class: "card foco-col" },
    h("h2", { class: "u-mt0" }, "Próximos passos"),
    total ? abas : h("p", { class: "mut" }, "Nada pendente por aqui — aproveite o dia."),
    total ? painel : null,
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
  const podeRetentar = fontesFalhas.length > 0;
  return h("div", { class: "card aviso-card" },
    h("h2", { class: "u-mt0" }, "Dados parcialmente indisponíveis"),
    h("p", { class: "mut" }, "Algumas áreas não responderam desta vez; o restante continua abaixo."),
    h("ul", {}, ...itens),
    podeRetentar
      ? h("div", { class: "acoes" }, h("button", { class: "btn sec", type: "button", onclick: () => carregar({ somente: fontesFalhas.slice() }) }, "Retentar só o que falhou"))
      : null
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

function streaksCard(s, extras) {
  s = s || {}; extras = extras || {};
  const fmtAgo = (iso) => {
    if (!iso) return "sem registro recente";
    const n = dias(String(iso), hojeBR());
    return n <= 0 ? "ocorreu hoje" : n === 1 ? "ontem" : "há " + n + " dias";
  };
  const itens = [
    { nome: "Leitura", n: s.leitura || 0, un: "dias seguidos", cor: "area-leitura", ex: extras.leitura, unRec: "recorde do ano" },
    { nome: "Estudo", n: s.estudo || 0, un: "dias seguidos", cor: "area-estudo", ex: extras.estudo, unRec: "recorde do ano" },
    { nome: "Tempo", n: s.tempo || 0, un: "dias seguidos", cor: "area-tempo", ex: extras.tempo, unRec: "recorde do ano" },
    { nome: "Pedal", n: s.pedal || 0, un: "semanas com saída", cor: "area-pedal", ex: extras.pedal, unRec: "recorde do ano" },
  ];
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Sequências atuais"),
    h("p", { class: "mut" }, "Por quantos dias (ou semanas) cada hábito segue vivo — a folga semanal já é considerada (1 dia livre a cada 7 não quebra a corrente). O recorde do ano fica como referência."),
    h("div", { class: "streak-grid" }, ...itens.map((x) => {
      const ex = x.ex || {};
      const rec = typeof ex.melhor === "number" && ex.melhor > 0 ? ex.melhor : null;
      const ult = ex.ultimo || null;
      const rodape = (rec !== null ? x.unRec + ": " + rec + " · " : "") + "última vez " + fmtAgo(ult);
      return h("div", { class: "streak " + x.cor },
        h("b", {}, x.n), h("span", {}, x.un + " · " + x.nome),
        h("span", { class: "streak-extra mut" }, rodape));
    }))
  );
}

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
    renderizar();
    return;
  } else if (k === "Escape") {
    if (mapaSelDia) { mapaSelDia = null; renderizar(); }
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
        onclick: () => { mapaSelDia = marcada ? null : c.iso; renderizar(); }
      }, valorCurto(c.valor));
    })
  );
  grid.addEventListener("keydown", (ev) => tratarTeclaMapa(ev, grid));
  prepararFocoMapa(grid, hojeBR());
  const seletor = h("select", {
    class: "md-area",
    "aria-label": "Área mostrada no mapa do ano",
    onchange: (ev) => { mapaAreaSel = ev.target.value; mapaSelDia = null; renderizar(); }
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
        h("button", { type: "button", class: "btn sec peq", onclick: () => { mapaSelDia = null; renderizar(); } }, "Fechar"))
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

// ------- Fases 12–14 · Rituais e memória (Marco D) -------

/** Check-in noturno (Fase 12): energia/clareza opcionais + nota curta. Pulável, nunca cobra. */
let ckNotaDigitada = null; // frase ainda não guardada (sobrevive aos redesenhos)
function checkinBloco() {
  const pronto = checkinStore.carregado();
  const r = checkinStore.deHoje();
  const notaInput = h("input", {
    type: "text", class: "ck-nota", maxlength: "500",
    placeholder: "Uma frase rápida sobre o dia (opcional)",
    "aria-label": "Nota do check-in de hoje", value: ckNotaDigitada ?? (r && r.nota) ?? "",
    oninput: (e) => { ckNotaDigitada = e.target.value; },
  });
  const linha = (campo, rotulo) => h("div", { class: "ck-linha" },
    h("span", { class: "ck-rot" }, rotulo),
    ...[1, 2, 3, 4, 5].map((n) => h("button", {
      type: "button",
      class: "ck-btn" + (r && r[campo] === n ? " ck-on" : ""),
      disabled: !pronto,
      title: rotulo + ": " + n + " de 5",
      "aria-label": rotulo + ": " + n + " de 5",
      onclick: async () => {
        const atual = checkinStore.deHoje() || {};
        const prox = Object.assign({}, atual, { [campo]: n });
        const nd = String(notaInput.value || "").trim();
        if (nd) prox.nota = nd; else delete prox.nota;
        ckNotaDigitada = null;
        await checkinStore.salvar(prox);
      },
    }, String(n)))
  );
  const limpar = r ? h("button", {
    type: "button", class: "btn sec peq", disabled: !pronto,
    title: "Remove o registro de hoje — ausência também é uma resposta válida.",
    onclick: async () => { ckNotaDigitada = null; await checkinStore.remover(); },
  }, "Limpar") : null;
  return h("div", { class: "card foco-col ck-card" },
    h("h2", { class: "u-mt0" }, "Check-in da noite"),
    h("p", { class: "mut" }, "Dois controles opcionais e uma frase. Pode pular ou limpar — nunca cobra."),
    linha("e", "Energia"),
    linha("c", "Clareza"),
    notaInput,
    h("div", { class: "ck-botoes" },
      h("button", {
        type: "button", class: "btn peq", disabled: !pronto,
        onclick: async () => {
          const atual = checkinStore.deHoje() || {};
          const nd = String(notaInput.value || "").trim();
          const prox = Object.assign({}, atual);
          if (nd) prox.nota = nd; else delete prox.nota;
          if (!prox.e && !prox.c && !prox.nota) {
            mostrarToast("Toque numa nota ou escreva uma frase primeiro.");
            return;
          }
          ckNotaDigitada = null;
          await checkinStore.salvar(prox);
        },
      }, "Guardar"),
      ...(limpar ? [limpar] : [])),
    ...(checkinStore.salvando() ? [h("p", { class: "mut" }, "Salvando na sua conta…")] : []),
    ...(checkinStore.falhou() ? [h("p", { class: "mut", role: "alert" }, "Não consegui salvar na sua conta. Tente de novo.")] : []),
    ...(pronto ? [] : [h("p", { class: "mut" }, "Carregando seu check-in…")])
  );
}

/** Revisão semanal (Fase 13): checklist de três etapas, pausável, salva passo a passo. */
function revisaoBloco() {
  const st = revisaoStore.status();
  const ras = revisaoStore.rascunho();
  const oc = revisaoStore.ocupado();
  const chaves = ["revisar", "ajustar", "frase"];
  const hist = revisaoStore.historico(3);
  const topo = h("div", { class: "rv-topo" },
    h("h2", { class: "u-mt0" }, "Revisão semanal"),
    h("span", { class: "rv-status mut" }, st.rotulo));
  let historicoBloco = null;
  if (hist.length) {
    historicoBloco = h("details", { class: "rv-hist" },
      h("summary", {}, "Ver semanas anteriores"),
      h("ul", {}, ...hist.map((x) => h("li", {},
        h("b", {}, fmt(x.semanaIni) + " — "),
        String(x.frase || (x.feitos && x.feitos[0]) || "(sem texto)").slice(0, 90)))));
  }
  if (st.chave === "pronta") {
    return h("div", { class: "card foco-col rv-card" }, topo,
      h("p", { class: "mut" }, "Esta semana já está registrada. As próximas semanas começam do zero automaticamente."),
      ...(historicoBloco ? [historicoBloco] : []));
  }
  if (!revisaoAberta) {
    return h("div", { class: "card foco-col rv-card" }, topo,
      h("p", { class: "mut" }, "Três passos rápidos — revisar, ajustar e registrar. Salva conforme você escreve e pausa quando quiser."),
      ...(historicoBloco ? [historicoBloco] : []),
      h("div", { class: "rv-acoes" },
        h("button", {
          type: "button", class: "btn peq",
          onclick: () => { revisaoAberta = true; renderizar(); }
        }, st.chave === "andando" ? "Continuar revisão" : "Começar revisão")));
  }
  const etapa = ras ? ras.etapa : 0;
  const passos = ETAPAS.map((et, i) => {
    const chave = chaves[i];
    const on = etapa === i;
    return h("div", { class: "rv-passo" + (on ? " rv-passo--on" : "") },
      h("label", { class: "rv-pergunta" }, et.titulo + " — " + et.pergunta),
      h("textarea", {
        class: "rv-area", rows: "2", maxlength: "2000",
        "aria-label": et.pergunta,
        value: ras && ras.textos && ras.textos[chave] ? ras.textos[chave] : "",
        oninput: (ev) => { revisaoStore.setTexto(i, ev.target.value); },
      }));
  });
  const nav = [];
  if (etapa > 0) nav.push(h("button", {
    type: "button", class: "btn sec peq", disabled: oc,
    onclick: () => { revisaoStore.irPara(etapa - 1); }
  }, "‹ Voltar"));
  if (etapa < ETAPAS.length - 1) nav.push(h("button", {
    type: "button", class: "btn sec peq", disabled: oc,
    onclick: () => { revisaoStore.irPara(etapa + 1); }
  }, "Próxima ›"));
  const err = revisaoStore.erroUltimo();
  return h("div", { class: "card foco-col rv-card" }, topo,
    ...passos,
    h("div", { class: "rv-acoes" },
      ...nav,
      h("button", {
        type: "button", class: "btn peq", disabled: oc,
        onclick: async (ev) => {
          ev.preventDefault();
          const res = await revisaoStore.concluir();
          if (!res.ok && res.motivo === "vazio") mostrarToast("Escreva pelo menos uma coisinha antes de registrar.");
          renderizar(); // falhas de rede ficam visíveis pelo aviso abaixo
        }
      }, "Concluir revisão")),
    ...(err ? [h("p", { class: "mut rv-erro" }, err)] : []),
    ...(historicoBloco ? [historicoBloco] : []));
}

/** Memória (Fase 14): linha do tempo de 12 meses + marcos pessoais + exportação fiel à tela. */
let arqMesSel = null; // mês aberto na memória de 12 meses
function arquivoBloco() {
  const hoje = hojeBR();
  const tl = linhaDoTempo(D.dados || {}, hoje);
  const marcos = marcosPessoais(D.dados || {}, hoje);
  const minFmt = (m) => (m >= 60 ? Math.round(m / 60) + "h" : m + "m");
  const celMes = (m) => {
    const chips = [];
    if (m.minTempo > 0) chips.push(["⏱️", minFmt(m.minTempo)]);
    if (m.paginas > 0) chips.push(["📄", Math.round(m.paginas) + "pág"]);
    if (m.minEstudo > 0) chips.push(["🧠", minFmt(m.minEstudo)]);
    if (m.km > 0) chips.push(["🚲", (Math.round(m.km * 10) / 10) + "km"]);
    if (m.tarefas > 0) chips.push(["✅", m.tarefas + " tarefas"]);
    const partes = chips.map(([ic, vl]) => ic + " " + vl);
    return h("button", {
      type: "button", "aria-pressed": String(arqMesSel === m.rotulo), "data-mes": m.rotulo,
      onclick: (ev) => { arqMesSel = arqMesSel === m.rotulo ? null : m.rotulo; ev.currentTarget.parentElement.querySelectorAll(".arq-mes").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mes === arqMesSel))); mostrarMes(); },
      class: "arq-mes" + (m.ativo ? " arq-atv" : "") + (m.destaque ? " arq-dest" : ""),
      title: m.rotulo + ": " + (partes.join(" · ") || "sem registros"),
      "aria-label": m.rotulo + ": " + (partes.join(" · ") || "sem registros") + (m.destaque ? " (mês mais ativo)" : ""),
    },
      h("span", { class: "arq-rot" }, m.rotulo.split("/")[0]),
      ...chips.slice(0, 3).map(([ic, vl]) => h("span", { class: "arq-vl" }, ic + " " + vl)),
      ...(m.destaque && m.ativo ? [h("span", { class: "arq-badge" }, "mais ativo")] : [])
    );
  };
  const temAlgo = tl.some((m) => m.ativo);
  const detalhe = h("div", { class: "arq-detalhe", "aria-live": "polite" });
  function mostrarMes() {
    const m = tl.find((x) => x.rotulo === arqMesSel);
    detalhe.hidden = !m;
    if (!m) return detalhe.replaceChildren();
    const linhas = [["⏱️ Tempo", m.minTempo > 0 && minFmt(m.minTempo)], ["📄 Páginas", m.paginas > 0 && Math.round(m.paginas)], ["🧠 Estudo", m.minEstudo > 0 && minFmt(m.minEstudo)], ["🚲 Pedal", m.km > 0 && (Math.round(m.km * 10) / 10) + " km"], ["✅ Tarefas", m.tarefas > 0 && m.tarefas]].filter((l) => l[1]);
    detalhe.replaceChildren(h("b", {}, m.rotulo), ...(linhas.length ? linhas.map(([n, v]) => h("div", { class: "arq-lin" }, h("span", {}, n), h("b", {}, String(v)))) : [h("p", { class: "mut" }, "Sem registros neste mês.")]));
  }
  mostrarMes();
  const listaMarcos = h("ul", { class: "arq-marcos" },
    ...marcos.slice(0, 8).map((mk) => h("li", {},
      mk.icone + " ", h("b", {}, mk.titulo), " — ",
      String(typeof mk.valor === "number" && mk.valor % 1 !== 0 ? (Math.round(mk.valor * 10) / 10) : mk.valor),
      mk.detalhe ? " " + mk.detalhe : "")));
  return h("div", { class: "card foco-col arq-card" },
    h("h2", { class: "u-mt0" }, "Memória dos últimos 12 meses"),
    h("p", { class: "mut" }, "Seus dias condensados mês a mês — os mesmos números que as áreas mostram."),
    h("div", { class: "arq-timeline" }, ...tl.map(celMes)),
    h("p", { class: "mut" }, "Toque em um mês para ver todos os números."),
    detalhe,
    ...(temAlgo
      ? [h("p", { class: "mut" }, "O mês destacado é o com mais frentes ativas — referência pessoal, sem comparação externa.")]
      : [h("p", { class: "mut" }, "Ainda sem registros nesta janela — os meses vão aparecendo conforme você marca.")]),
    h("h3", { class: "u-mt0" }, "Marcos pessoais"),
    ...(marcos.length
      ? [listaMarcos]
      : [h("p", { class: "mut" }, "Os marcos nascem conforme os dados existem — nada é inventado.")]),
    h("div", { class: "ck-botoes" },
      h("button", {
        type: "button", class: "btn peq",
        onclick: () => {
          const md = montarMarkdown(D.dados || {}, hojeBR());
          baixarArquivo(new Blob([md], { type: "text/markdown;charset=utf-8" }), "meu-dia-memoria-" + hojeBR() + ".md", "text/markdown;charset=utf-8");
        }
      }, "Baixar memória (.md)")),
    h("p", { class: "mut" }, "O arquivo sai com exatamente esta tabela e os marcos acima. Exportação completa (ZIP/CSV/JSON): página Dados.")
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

function numerosPorArea(m) {
  const linhas = [];
  let txt;
  txt = m.tempo.prod7 + " min nesta semana · " + m.tempo.ativos7 + " dia(s) com registro";
  if (m.tempo.delta !== null) txt += " · " + m.tempo.delta + "% vs semana anterior";
  linhas.push(["Tempo", txt]);
  txt = Math.round(m.leitura.taxa) + " pág/dia ativo · " + m.leitura.pag30 + " páginas em 30 dias";
  if (m.leitura.seq >= 2) txt += " · sequência atual de " + m.leitura.seq + " dia(s)";
  if (m.leitura.deltaPag !== null) txt += " · " + m.leitura.deltaPag + "% vs semana anterior";
  linhas.push(["Leitura", txt]);
  txt = m.estudo.minSemana + " min de estudo na semana · " + m.estudo.pend + " revisão(ões) pendente(s) · " + m.estudo.dom + " assunto(s) dominado(s)";
  if (m.estudo.deltaSess !== null) txt += " · " + m.estudo.deltaSess + "% vs semana anterior";
  linhas.push(["Estudo", txt]);
  txt = m.tarefas.feitaSem + " concluída(s) em 7 dias · " + m.tarefas.atrasadas + " vencida(s) · rotina " + m.tarefas.rotinaEmDia + "/" + m.tarefas.rotinaTotal + " em dia";
  if (m.tarefas.deltaConcl !== null) txt += " · " + m.tarefas.deltaConcl + "% vs semana anterior";
  linhas.push(["Tarefas", txt]);
  txt = Math.round(m.pedal.kmCal) + " km nesta semana";
  if (m.pedal.meta) txt += " de " + m.pedal.meta + " km de meta";
  if (m.pedal.delta !== null) txt += " · " + m.pedal.delta + "% vs semana anterior";
  linhas.push(["Pedal", txt]);
  return linhas;
}

function numerosCard(linhas) {
  const itens = linhas.map(([nome, txt]) =>
    h("li", {}, h("b", {}, nome + ":"), " ", h("span", { class: "mut" }, txt))
  );
  return h("div", { class: "card" }, h("h2", { class: "u-mt0" }, "Cada área, em números"), h("ul", { class: "numeros-por-area" }, ...itens));
}

// ------- v105 · novos blocos da página Foco (itens 1–10 das sugestões) -------
function elFromHtml(html) {
  const d = document.createElement("div");
  d.innerHTML = String(html).trim();
  return d.firstElementChild || d;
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
  const estSub = me.deltaSess !== null ? (me.deltaSess >= 0 ? "+" : "") + me.deltaSess + "% em sessões vs semana anterior" : null;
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

// ----- Diagnóstico para IA (texto enxuto, cópia/baixa/compartilha) -----
let ultimoResultado = null;
function textoDiagnostico(r) {
  r = r || {};
  const L = [];
  L.push("# Diagnóstico — Foco (Meu Dia)", "");
  L.push("Gerado em " + hojeBR() + ".", "");
  const res = r.resumo || {};
  L.push("## Resumo", "- Dia: " + (res.dia || "(sem dados)"), "- Semana: " + (res.semana || "(sem dados)"), "");
  if (r.prioridade) L.push("## Prioridade nº 1", "- " + r.prioridade.texto, "");
  const sec = (titulo, itens) => {
    L.push("## " + titulo, "");
    if (itens && itens.length) itens.forEach((i) => L.push("- " + (typeof i === "string" ? i : i.t)));
    else L.push("- (nada por aqui)");
    L.push("");
  };
  sec("Pontos fortes", r.forcas);
  sec("Pontos de atenção", r.atencao);
  sec("Foco para hoje", r.focoDia);
  sec("Foco para a semana", r.focoSemana);
  sec("Foco para o mês", r.focoMes);
  sec("Foco para o ano", r.focoAno);
  const pd = r.pendencias || {};
  L.push("## Pendências aguardando ação (" + (pd.total || 0) + ")");
  if (pd.total) {
    (pd.tarefas || []).forEach((x) => L.push("- Tarefa: " + x.nome + " (" + x.det + ")"));
    (pd.revisoes || []).forEach((x) => L.push("- Revisão: " + x.nome + " (" + x.det + ")"));
    (pd.rotinas || []).forEach((x) => L.push("- Rotina: " + x.nome + " (" + x.det + ")"));
    (pd.livros || []).forEach((x) => L.push("- Livro parado: " + x.nome + " (" + x.det + ")"));
  } else L.push("- Nenhuma pendência crítica.");
  L.push("");
  const sp = r.serieSemanal || {};
  if (Array.isArray(sp.rotulos) && sp.rotulos.length) {
    L.push("## Série semanal (semanas fechadas)", "| Semana | Tempo(min) | Leitura(pág) | Estudo(min) | Pedal(km) |", "|---|---|---|---|---|");
    sp.rotulos.forEach((rot, i) => {
      L.push("| " + rot + " | " + (sp.tempo[i] ?? "-") + " | " + (sp.leitura[i] ?? "-") + " | " + (sp.estudo[i] ?? "-") + " | " + (sp.pedal[i] ?? "-") + " |");
    });
    L.push("");
  }
  L.push("## Cada área, em números", "");
  (numerosPorArea(r.metricas || {}) || []).forEach(([nome, txt]) => L.push("- " + nome + ": " + txt));
  L.push("", "---", "Dados brutos completos disponíveis na página Dados (exportação .zip/.md).");
  return L.join("\n");
}
function diagMsg(txt, erro) {
  const el = $("diag-msg");
  if (el) { el.textContent = txt; el.hidden = !txt; el.classList.toggle("erro", !!erro); }
  if (txt) anunciar(txt);
}
async function copiarDiagnostico() {
  try {
    await navigator.clipboard.writeText(textoDiagnostico(ultimoResultado || {}));
    diagMsg("Diagnóstico copiado para a área de transferência.");
  } catch {
    diagMsg("Não foi possível copiar neste navegador — baixe o arquivo.", true);
  }
}
function baixarDiagnostico(semMensagem) {
  const blob = new Blob([textoDiagnostico(ultimoResultado || {})], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "diagnostico-foco-" + hojeBR() + ".md"; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  if (!semMensagem) diagMsg("Arquivo baixado. Anexe-o na conversa com a IA.");
}
async function compartilharDiagnostico() {
  const texto = textoDiagnostico(ultimoResultado || {});
  if (typeof navigator.share !== "function") { await fallbackDiagnostico(texto); return; }
  try {
    if (typeof navigator.canShare === "function" && !navigator.canShare({ text })) throw new Error("sem-suporte");
    await navigator.share({ text, title: "Diagnóstico — Foco (Meu Dia)" });
    diagMsg("Compartilhado.");
  } catch (e) {
    if (e && e.name === "AbortError") return; // cancelou no painel
    await fallbackDiagnostico(texto);
  }
}
// Recusa/permissão negada/sem suporte real: entrega o diagnóstico pela área de transferência ou pelo download
async function fallbackDiagnostico(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    diagMsg("O compartilhamento não rolou aqui — o diagnóstico foi copiado para a área de transferência.");
  } catch {
    baixarDiagnostico(true);
    diagMsg("O compartilhamento não rolou aqui — baixamos o diagnóstico em .md para anexar na conversa.");
  }
}
function diagnosticoCard() {
  return h("div", { class: "card foco-col diag-card" },
    h("h2", { class: "u-mt0" }, "Diagnóstico para IA"),
    h("p", { class: "mut" }, "Versão enxuta do painel (resumo, prioridades, números e série semanal) pronta para anexar numa conversa com a IA."),
    h("div", { class: "acoes" },
      h("button", { class: "btn sec", type: "button", onclick: copiarDiagnostico }, "Copiar diagnóstico"),
      h("button", { class: "btn sec", type: "button", onclick: baixarDiagnostico }, "Baixar (.md)"),
      (typeof navigator !== "undefined" && navigator.share)
        ? h("button", { class: "btn sec", type: "button", onclick: compartilharDiagnostico }, "Compartilhar")
        : null),
    h("p", { class: "mut", id: "diag-msg", hidden: "true" }));
}

// Carimbo de atualização ("painel atualizado às HH:MM · dados até DD/MM")
let carimboEl = null;
function carimboAtualizacao() {
  try { localStorage.setItem("foco_ult_atualizacao", new Date().toISOString()); } catch {}
  carimboRefresh();
}
function carimboRefresh() {
  if (!carimboEl) return;
  try {
    const ts = localStorage.getItem("foco_ult_atualizacao");
    const dt = ts ? new Date(ts) : null;
    carimboEl.textContent = dt && !Number.isNaN(dt.getTime())
      ? "Painel atualizado às " + dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) + " · dados até " + fmt(hojeBR())
      : "";
  } catch { carimboEl.textContent = ""; }
}
function carimboCard() {
  carimboEl = h("p", { class: "mut carimbo" });
  carimboRefresh();
  return carimboEl;
}

// Detalhes colapsável que lembra o estado aberto/fechado entre visitas (localStorage)
function detalheMemoria(chave, titulo, filhos, abertoInicialmente) {
  let aberto = !!abertoInicialmente;
  try {
    const salvo = localStorage.getItem("foco_det_" + chave);
    if (salvo !== null) aberto = salvo === "1";
  } catch {}
  return h("details", {
    class: "mais-foco", open: aberto ? "" : false,
    ontoggle: (e) => { try { localStorage.setItem("foco_det_" + chave, e.currentTarget.open ? "1" : "0"); } catch {} }
  }, h("summary", {}, titulo), ...filhos);
}

// Sequências que ainda dependem de algo hoje (ou nesta semana, no Pedal): aparece no topo, não escondida em "Números e sequências".
function emRiscoCard(r) {
  const s = r.sequencias || {}, ex = r.extras || {}, hoje = hojeBR();
  const itens = [];
  for (const [chave, nome] of [["leitura", "Leitura"], ["estudo", "Estudo"], ["tempo", "Tempo"]]) {
    const n = s[chave] || 0, ult = ex[chave] && ex[chave].ultimo;
    if (n > 0 && ult !== hoje) itens.push({ nome, n, un: n === 1 ? "dia seguido" : "dias seguidos", txt: "falta o registro de hoje" });
  }
  // Tarefas: dias seguidos com 70% do que vence hoje + atrasadas (mesma meta da página Tarefas)
  const st = sequenciaDeTarefas((((D.dados || {}).tarefas || {}).tarefas), hoje);
  if (st && st.emRisco) itens.push({ nome: "Tarefas", n: st.n, un: st.n === 1 ? "dia seguido" : "dias seguidos", txt: `faltam ${st.faltam} ${st.faltam === 1 ? "tarefa" : "tarefas"} para os 70% de hoje` });
  const dow = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7; // 0 = segunda
  const ultPed = ex.pedal && ex.pedal.ultimo;
  if ((s.pedal || 0) > 0 && (!ultPed || ultPed < somaDias(hoje, -dow))) {
    const rest = 7 - dow;
    itens.push({ nome: "Pedal", n: s.pedal, un: s.pedal === 1 ? "semana seguida" : "semanas seguidas", txt: `sem saída nesta semana · restam ${rest} ${rest === 1 ? "dia (hoje)" : "dias, contando hoje"}` });
  }
  if (!itens.length) return null;
  return h("div", { class: "card cnt em-risco" },
    h("h2", { class: "u-mt0" }, "Sequências em jogo hoje"),
    h("p", { class: "mut" }, itens.length === 1 ? "Uma sequência sua precisa de um passo hoje. É rápido." : "Estas sequências precisam de um passo hoje. Escolha a mais fácil e comece por ela."),
    h("ul", { class: "risco-lista" }, ...itens.map((x) => h("li", {}, h("b", {}, x.nome), " ", h("span", { class: "risco-n" }, `${x.n} ${x.un}`), h("span", { class: "mut" }, " · " + x.txt)))));
}

function renderPainel(r) {
  const cards = [];
  const av = avisoCard();
  if (av) cards.push(av);
  const rb = bannerRetrato();
  if (rb) cards.push(rb);
  // Console do dia: a Faixa abre o painel (Fase 5), seguida dos sinais vitais.
  cards.push(faixaBloco());
  if (r.pior) cards.push(piorAtrasoCard(r.pior));
  cards.push(heroCard(r.visuais));
  cards.push(pulsoBloco(pulsoSinais(D.dados, hojeBR())));
  cards.push(resumoBloco(r));
  // Trilha de Hoje: a fila única do dia, já com ações inline (Fases 6–7).
  cards.push(trilhaBloco(montarTrilha(D.dados, hojeBR()), acoesTrilha));
  // Rituais da noite e memória (Marco D): logo após a fila do dia.
  cards.push(checkinBloco());
  cards.push(revisaoBloco());
  const risco = emRiscoCard(r);
  if (risco) cards.push(risco);
  // Em seguida, o que dá para fazer adiante: próximos passos planejados.
  cards.push(proxPassosCard(r));
  // Ritmo e evidências: metas, comparação semanal e sinais.
  cards.push(metasCard(r.visuais, r.metricas, r.extras));
  const tend = tendenciaCard(r.serieSemanal);
  if (tend) cards.push(tend);
  cards.push(h("div", { class: "grade-dupla" },
    listaItens("Pontos fortes", r.forcas, "fl fl-forcas"),
    listaItens("Pontos de atenção", r.atencao, "fl fl-atencoes")));
  cards.push(mapaAnoBloco()); // Fase 10 · mosaico anual de ritmo (filtro por área)
  cards.push(faixaTipicaBloco()); // Fase 11 · semana corrente contra o ritmo habitual
  cards.push(arquivoBloco()); // Fase 14 · memória de 12 meses + exportação fiel à tela
  cards.push(detalheMemoria("foco-mais", "Números e sequências", [
    numerosCard(numerosPorArea(r.metricas)),
    streaksCard(r.sequencias, r.extras),
  ], false));
  cards.push(diagnosticoCard());
  cards.push(carimboCard());
  return cards;
}

function renderizar() {
  if (!S.logado || !S.temDados) return;
  const R = analisar(D.dados, hojeBR());
  ultimoResultado = R;
  const app = $("app");
  if (!app) return;
  app.replaceChildren(...renderPainel(R));
  const focoTotal = R.focoDia.length + R.focoSemana.length + R.focoMes.length + R.focoAno.length;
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
window.addEventListener("uso-sincronizado", () => renderizar());
$("recarregar")?.addEventListener("click", () => { if (S.logado) carregar({ fresco: true }); });
$("sair")?.addEventListener("click", () => sair());
// Revalida ao voltar para a aba, em navegação de volta (bfcache) e mantém vivo enquanto aberto
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.logado) carregar();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted && S.logado) carregar();
});
setInterval(() => {
  if (!document.hidden && S.logado) carregar();
}, 60_000);

// ===== Boot =====
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
iniciarComRetrato();          // Fase 8: mostra o último retrato válido enquanto a rede responde
carregar({ fresco: true });   // primeira carga pede dados frescos ao servidor
window.addEventListener("offline", () => {
  if (usandoRetrato || !lerRetratoPayload()) return;
  iniciarComRetrato();
  anunciar("Sem conexão — mostrando o último retrato salvo.");
});
