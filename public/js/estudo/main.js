// Página Estudo: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { telaAnalises } from "./abas/analises.js";
import { telaAssuntos } from "./abas/assuntos.js";
import { telaEstudar } from "./abas/estudar.js";
import { telaPlano } from "./abas/plano.js";
import { carregaMeta } from "./acoes.js";
import { restaurarSimulado } from "./cronometro.js";
import { lerCache } from "./cache.js";
import { METAK } from "./config.js";
import { indexa, pendentesRev } from "./dados.js";
import { D, IDX, S, hooks, irAba } from "./estado.js";
import { mostrarLogin, sair } from "./sessao.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { $ } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { hm, plural } from "../lib/formato.js";
{
  const hRaw = String(location.hash || "").replace(/^#/, "");
  const [h0, qs] = hRaw.split("?");
  if (["estudar", "assuntos", "plano", "analises"].includes(h0)) S.aba = h0;
  // filtros/janelas: a URL manda quando presente; senão usa o que ficou guardado neste aparelho
  try {
    const q = new URLSearchParams(qs || "");
    const janOk = [14, 30, 90, 0];
    if (q.has("filtro")) S.filtro = q.get("filtro");
    else { const f = localStorage.getItem("estudo_filtro_status"); if (f) S.filtro = f; }
    if (q.has("janela")) { const v = Number(q.get("janela")); if (janOk.includes(v)) S.janAn = v; }
    else { const j = localStorage.getItem("estudo_janela_analises"); if (j !== null) { const v = Number(j); if (janOk.includes(v)) S.janAn = v; } }
    if (q.has("tipo")) { const t0 = q.get("tipo"); if (t0) S.tipoSel = t0; }
    else { const t0 = localStorage.getItem("estudo_tipo"); if (t0) S.tipoSel = t0; }
  } catch {}
}


function render() {
  if (!S.logado || !S.temDados) return;
  const foco = document.activeElement;
  indexa();
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const pend = pendentesRev().length;
  $("resumo").textContent = `${hm(IDX.dia[D.hoje] || 0)} hoje · ${pend ? plural(pend, "revisão pendente", "revisões pendentes") : "sem revisões pendentes"}`;
  for (const [id, nome] of [["t-estudar", "estudar"], ["t-assuntos", "assuntos"], ["t-plano", "plano"], ["t-analises", "analises"]]) $(id).setAttribute("aria-selected", S.aba === nome);
  $("t-plano").textContent = pend ? `Plano · ${pend}` : "Plano";
  $("app").replaceChildren(...(S.aba === "estudar" ? telaEstudar() : S.aba === "assuntos" ? telaAssuntos() : S.aba === "analises" ? telaAnalises() : telaPlano()).flat().filter(Boolean));
  if (S.destacarAssunto) { // destaca e rola até o assunto recém-aberto pelas Análises
    const el = $("app").querySelector(`[data-asid="${S.destacarAssunto}"]`);
    if (el) { el.classList.add("destacado"); el.scrollIntoView({ behavior: "smooth", block: "center" }); }
    setTimeout(() => { S.destacarAssunto = null; }, 1500);
  }
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}

// ===== Eventos =====
hooks.render = render;
hooks.login = mostrarLogin;
$("t-estudar").onclick = () => { try { history.replaceState(null, "", "#estudar"); } catch {} irAba("estudar"); };
$("t-assuntos").onclick = () => { try { history.replaceState(null, "", "#assuntos"); } catch {} irAba("assuntos"); };
$("t-plano").onclick = () => { try { history.replaceState(null, "", "#plano"); } catch {} irAba("plano"); };
$("t-analises").onclick = () => { try { history.replaceState(null, "", "#analises"); } catch {} irAba("analises"); };
// Navegação por teclado nas abas (← → Home End)
document.querySelector("nav[role=tablist]")?.addEventListener("keydown", (e) => {
  const bts = [...document.querySelectorAll('nav[role=tablist] button[role="tab"]')];
  if (!bts.length || !bts.includes(document.activeElement)) return;
  const i = bts.indexOf(document.activeElement);
  let n = i;
  if (e.key === "ArrowRight") n = (i + 1) % bts.length;
  else if (e.key === "ArrowLeft") n = (i - 1 + bts.length) % bts.length;
  else if (e.key === "Home") n = 0;
  else if (e.key === "End") n = bts.length - 1;
  else return;
  e.preventDefault();
  bts[n]?.focus();
  bts[n]?.click();
});
$("recarregar").onclick = () => { if (!S.logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.logado) carregar(); });
D.hoje = hojeBR();
try { S.metaDia = Number(localStorage.getItem(METAK)) || 60; } catch {}
const guardado = lerCache();
if (guardado) { Object.assign(D, guardado); S.temDados = true; render(); } // mostra na hora; atualiza em seguida
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar(); carregaMeta();
restaurarSimulado(); // se havia um simulado em andamento, volta para a tela cheia
