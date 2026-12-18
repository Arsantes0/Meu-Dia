// Página Foco: junta os dados das áreas (Tarefas, Tempo, Leitura, Estudo, Pedal) e mostra
// pontos fortes, pontos de atenção e sugestões de foco para dia, semana e mês.
// Só lê (GETs); nada é enviado ou alterado daqui.

import { analisar } from "./analise.js";
import { pulsoSinais } from "./pulso.js";
import { montarTrilha } from "./trilha.js";
import { criarAcoesFoco } from "./acoes.js";
import { sincronizarUso } from "../lib/uso-sync.js";
import { $, h } from "../lib/dom.js";
import { hojeBR, dias, somaDias } from "../lib/datas.js";
import { criarSessao } from "../lib/sessaoApp.js";
import { sequenciaDeTarefas } from "../lib/impulso.js";
import { anunciar } from "../lib/aviso.js";
import { S, D } from "./estado.js";
import { faixaBloco, heroCard, pulsoBloco, piorAtrasoCard } from "./ui-console.js";
import { trilhaBloco } from "./ui-trilha.js";
import { mostrarToast } from "./ui-toasts.js";
import { salvarRetrato, lerRetratoPayload, iniciarComRetrato, bannerRetrato, estaUsandoRetrato, encerrarRetrato, configurarRetrato } from "./retrato.js";
import { proxPassosCard } from "./ui-passos.js";
import { streaksCard, arquivoBloco, detalheMemoria } from "./ui-memoria.js";
import { mapaAnoBloco, faixaTipicaBloco, metasCard, tendenciaCard, configurarRitmo } from "./ui-ritmo.js";
import { diagnosticoCard, carimboAtualizacao, definirUltimoResultado, anexarCarimboAoRodape } from "./ui-diagnostico.js";
import { initRituais, checkinBloco, revisaoBloco, carregarRituaisUmaVez } from "./ui-rituais.js";
// Rituais (Marco D): check-in noturno, revisão semanal e memória dos últimos 12 meses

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
  if (!D.dados && !estaUsandoRetrato()) mostrarEsqueleto(); // primeira abertura: esboço do painel enquanto carrega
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
    if (!estaUsandoRetrato()) {
      $("app").replaceChildren(h("p", { class: "vazio" }, "Sem dados disponíveis no momento. Tente Atualizar em instantes."));
    } else {
      anunciar("Não foi possível atualizar agora — continuando com o retrato salvo.");
    }
    return;
  }
  S.logado = true;
  S.temDados = true;
  D.dados = Object.assign({}, D.dados || {}, resultado);
  encerrarRetrato();          // a sessão já tem dados desta conversa
  salvarRetrato();                // Fase 8: guarda para offline/abertura seguinte
  // Carrega os rituais (check-in e revisão) assim que há dados — uma única vez.
  carregarRituaisUmaVez();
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
// ------- Fases 6–7 · Trilha de Hoje (fila única + ações inline com desfazer) -------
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
// Rituais com a rede injetada (Lote C1): os stores vivem em foco/ui-rituais.js
initRituais({ getHoje: hojeBR, chamar: chamarFoco, temDados: () => Boolean(D.dados), rerender: renderizar });
// Ritmo (mapa do ano/faixa típica) também recebe o canal de redesenho.
configurarRitmo({ rerender: renderizar });
// Retrato (fast-start/offline) idem.
configurarRetrato({ rerender: renderizar });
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
  cards.push(detalheMemoria("foco-mais", "Sequências", [
    streaksCard(r.sequencias, r.extras),
  ], false));
  cards.push(diagnosticoCard());
  return cards;
}

function renderizar() {
  if (!S.logado || !S.temDados) return;
  const R = analisar(D.dados, hojeBR());
  definirUltimoResultado(R);
  const app = $("app");
  if (!app) return;
  app.replaceChildren(...renderPainel(R));
  anexarCarimboAoRodape();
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
  if (estaUsandoRetrato() || !lerRetratoPayload()) return;
  iniciarComRetrato();
  anunciar("Sem conexão — mostrando o último retrato salvo.");
});
