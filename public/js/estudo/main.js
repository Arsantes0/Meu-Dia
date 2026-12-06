// Página Estudo: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { telaAnalises } from "./abas/analises.js";
import { telaAssuntos } from "./abas/assuntos.js";
import { telaEstudar } from "./abas/estudar.js";
import { telaPlano } from "./abas/plano.js";
import { carregaMeta } from "./acoes.js";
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
  const h0 = String(location.hash || "").replace(/^#/, "");
  if (["estudar", "assuntos", "plano", "analises"].includes(h0)) S.aba = h0;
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
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}

// ===== Eventos =====
hooks.render = render;
hooks.login = mostrarLogin;
$("t-estudar").onclick = () => { try { history.replaceState(null, "", "#estudar"); } catch {} irAba("estudar"); };
$("t-assuntos").onclick = () => { try { history.replaceState(null, "", "#assuntos"); } catch {} irAba("assuntos"); };
$("t-plano").onclick = () => { try { history.replaceState(null, "", "#plano"); } catch {} irAba("plano"); };
$("t-analises").onclick = () => { try { history.replaceState(null, "", "#analises"); } catch {} irAba("analises"); };
$("recarregar").onclick = () => { if (!S.logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.logado) carregar(); });
D.hoje = hojeBR();
try { S.metaDia = Number(localStorage.getItem(METAK)) || 60; } catch {}
const guardado = lerCache();
if (guardado) { Object.assign(D, guardado); S.temDados = true; render(); } // mostra na hora; atualiza em seguida
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar(); carregaMeta();
