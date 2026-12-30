// Página Tarefas: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { desenhaProgresso, telaProgresso } from "./abas/progresso.js";
import { telaSugestoes, carregarSugestoes, aplicarRotuloSug } from "./abas/sugestoes.js";
import { caixaDia, opcoesDia, tDia, telaDia } from "./abas/dia.js";
import { telaHoje } from "./abas/hoje.js";
import { atualizarPlacar } from "./abas/impulso.js";
import { atualizaFormManut, caixaManut, telaManutencao } from "./abas/manutencao.js";
import { lerCache } from "./cache.js";
import { MIN_MANUT, REPETE } from "./config.js";
import { D, S, fecharEdicao, hooks, renderizar } from "./estado.js";
import { ehManut } from "./dados.js";
import { ajustaData, atualizaTipos, criar } from "./novo.js";
import { mostrarLogin, sair } from "./sessao.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { repeteRapido } from "../lib/repeticao-ui.js";
{
  // #aba?tipo=X&sit=Y / #progresso?escopo=E (link compartilhável) + preferências salvas neste aparelho
  const bruto = String(location.hash || "").replace(/^#/, "");
  const [tabRaw, qs] = bruto.split("?");
  if (["hoje", "manut", "progresso", "analises", "dia", "sugestoes"].includes(tabRaw)) {
    S.aba = tabRaw === "analises" ? "progresso" : tabRaw; // link antigo da aba Análises cai em Progresso
  }
  try { const b = sessionStorage.getItem("tarefas_busca"); if (b) S.busca = b; } catch {}
  try {
    const st = localStorage.getItem("tarefas_tipo_filtro"), ss = localStorage.getItem("tarefas_sit_filtro"), se = localStorage.getItem("tarefas_escopo_an");
    if (st) S.tipoFiltro = st;
    if (ss && ["Todas", "Pendentes", "Nunca feitas"].includes(ss)) S.sitFiltro = ss;
    if (se && ["todas", "pontuais", "rotina", "manut"].includes(se)) S.anEscopo = se;
  } catch {}
  if (qs) {
    const p = new URLSearchParams(qs);
    if (p.has("tipo")) S.tipoFiltro = p.get("tipo");
    if (p.has("sit")) S.sitFiltro = p.get("sit");
    if (p.has("escopo")) S.anEscopo = p.get("escopo");
  }
}

import { $, h } from "../lib/dom.js";
import { campoBusca } from "../lib/busca-tarefa.js";
import { mostrarErro } from "../lib/erro.js";

function renderAbas() {
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-hoje").setAttribute("aria-selected", S.aba === "hoje");
  $("t-manut").setAttribute("aria-selected", S.aba === "manut");
  $("t-progresso").setAttribute("aria-selected", S.aba === "progresso");
  $("t-sug")?.setAttribute("aria-selected", String(S.aba === "sugestoes"));
  aplicarRotuloSug();
  $("novo").hidden = S.aba !== "hoje";
  atualizaTipos();
  $("app").replaceChildren(...(S.aba === "hoje" ? telaHoje() : S.aba === "manut" ? telaManutencao() : S.aba === "sugestoes" ? telaSugestoes() : S.aba === "progresso" ? telaProgresso() : telaHoje()));
  if (S.aba === "progresso") desenhaProgresso();
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
  atualizaFormManut();
}
function renderDia() {
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-hoje").setAttribute("aria-selected", "false");
  $("t-manut").setAttribute("aria-selected", "false");
  $("t-progresso").setAttribute("aria-selected", "false");
  $("t-sug")?.setAttribute("aria-selected", "false");
  $("novo").hidden = true;
  atualizaFormManut();
  opcoesDia();
  $("app").replaceChildren(...telaDia());
}
// contadores nas abas: o número chama a atenção sem precisar abrir nada
function atualizaContadoresAbas() {
  const abertas = D.tarefas.filter((t) => t.status !== "Feito");
  const label = (base, n) => (n ? `${base} (${n})` : base);
  $("t-hoje").textContent = label("Todas", abertas.length);
  $("t-manut").textContent = label("Manutenção", abertas.filter(ehManut).length);
  tDia.textContent = label("Meu dia", abertas.filter((t) => t.meuDia === D.hoje).length);
}
// mantém a URL e este aparelho alinhados com os filtros atuais (link compartilhável)
let ultimoSyncUrl = "";
function sincronizarURL() {
  const partes = [];
  if (S.aba === "manut") {
    if (S.tipoFiltro && S.tipoFiltro !== "Todas") partes.push("tipo=" + encodeURIComponent(S.tipoFiltro));
    if (S.sitFiltro && S.sitFiltro !== "Todas") partes.push("sit=" + encodeURIComponent(S.sitFiltro));
  }
  if (S.aba === "progresso" && S.anEscopo && S.anEscopo !== "todas") partes.push("escopo=" + encodeURIComponent(S.anEscopo));
  const alvo = "#" + S.aba + (partes.length ? "?" + partes.join("&") : "");
  if (alvo === ultimoSyncUrl) return;
  ultimoSyncUrl = alvo;
  try { history.replaceState(null, "", alvo); } catch {}
  try {
    localStorage.setItem("tarefas_tipo_filtro", S.tipoFiltro || "Todas");
    localStorage.setItem("tarefas_sit_filtro", S.sitFiltro || "Todas");
    localStorage.setItem("tarefas_escopo_an", S.anEscopo || "todas");
  } catch {}
}
function render() {
  if (!S.logado || !S.temDados || S.arrastando) return;
  atualizarPlacar();
  atualizaContadoresAbas();
  sincronizarURL();
  const dia = S.aba === "dia";
  tDia.setAttribute("aria-selected", String(dia));
  caixaDia.hidden = !dia;
  if (dia) renderDia(); else renderAbas();
}
// ===== Eventos =====
hooks.render = render;
hooks.login = mostrarLogin;
// blocos que as abas Manutenção e Meu dia acrescentam à página (nesta ordem)
$("t-hoje").before(tDia);
$("app").before(caixaManut);
$("app").before(caixaDia);

const buscaBox = campoBusca({
  valor: S.busca || "",
  onInput: (v) => { S.busca = v; try { sessionStorage.setItem("tarefas_busca", v); } catch {} renderizar(); },
});
document.querySelector(".pg-tarefas nav[role=tablist]").before(buscaBox);

const mudaAba = (a) => { S.aba = a; fecharEdicao(); renderizar(); }; // a URL é atualizada no render (sincronizarURL)
$("t-hoje").onclick = () => mudaAba("hoje");
$("t-manut").onclick = () => mudaAba("manut");
$("t-progresso").onclick = () => mudaAba("progresso");
// Sugestões abre pelo botão em Opções; se já estiver em Tarefas, só o #hash muda
window.addEventListener("hashchange", () => { if (location.hash === "#sugestoes") mudaAba("sugestoes"); });
{ // navegação por teclado entre as abas (← → Home End), padrão roving tabindex
  const nav = document.querySelector(".pg-tarefas nav[role=tablist]");
  if (nav) nav.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    const bs = [...nav.querySelectorAll("button")];
    if (!bs.length) return;
    const i0 = bs.indexOf(document.activeElement);
    let j = i0 < 0 ? 0
      : e.key === "ArrowRight" ? (i0 + 1) % bs.length
      : e.key === "ArrowLeft" ? (i0 - 1 + bs.length) % bs.length
      : e.key === "Home" ? 0 : bs.length - 1;
    e.preventDefault();
    bs[j].focus();
    bs[j].click();
  });
}
$("recarregar").onclick = () => { if (!S.logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
$("novo").addEventListener("submit", criar);
$("novo").elements.quando.addEventListener("change", ajustaData);
$("novo").elements.ciclo.replaceChildren(...REPETE.map(([n, v]) => h("option", { value: v }, n)));
repeteRapido($("novo").elements.ciclo); // acrescenta "Dias da semana…"
// virou o dia com a página aberta (ou voltou depois de um tempo): atualiza
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.logado) carregar(); });
// virou o dia com a página aberta: recarrega, e o Meu dia começa vazio
setInterval(() => { if (S.logado && S.temDados && D.hoje !== hojeBR()) carregar(true); }, 60000);

D.hoje = hojeBR();
const guardado = lerCache();
if (guardado) { Object.assign(D, guardado); S.temDados = true; atualizaTipos(); renderizar(); } // mostra na hora; atualiza em seguida

// o Meu dia é a aba inicial
tDia.setAttribute("aria-selected", "true");
$("t-hoje").setAttribute("aria-selected", "false");
render();
carregar();
carregarSugestoes(); // sugestões do site em segundo plano
