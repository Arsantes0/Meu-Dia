// Página Estudo: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { telaAnalises } from "./abas/analises.js";
import { telaAssuntos } from "./abas/assuntos.js";
import { telaEstudar } from "./abas/estudar.js";
import { telaPlano } from "./abas/plano.js";
import { telaMetas } from "./abas/metas.js";
import { carregaMeta } from "./acoes.js";
import { restaurarSimulado } from "./cronometro.js";
import { lerCache } from "./cache.js";
import { METAK } from "./config.js";
import { indexa, pendentesRev } from "./dados.js";
import { D, IDX, S, hooks, irAba } from "./estado.js";
import { mostrarLogin, sair } from "./sessao.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { hm, plural } from "../lib/formato.js";
import { habilitarNavegacaoAbas } from "../lib/abas-teclado.js";

// blocos recolhidos: os mesmos elementos são reaproveitados para continuarem abertos entre redesenhos
const planoDet = h("details", { id: "estudo-plano" });
const analisesDet = h("details", { id: "estudo-detalhes" });
{
  const hRaw = String(location.hash || "").replace(/^#/, "");
  const [h0, qs] = hRaw.split("?");
  if (["estudar", "assuntos", "plano"].includes(h0)) S.aba = h0; // "plano" abre Estudar com o plano aberto
  // links antigos (#analises, #metas) caem em Progresso
  if (["progresso", "analises", "metas"].includes(h0)) S.aba = "progresso";
  if (h0 === "analises") analisesDet.open = true;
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
    // V120: área de estudo (Geral / Inglês / Mestrado / Todas)
    if (q.has("area")) { const a0 = q.get("area"); if (a0) S.areaSel = a0; }
    else { const a0 = localStorage.getItem("estudo_area"); if (a0) S.areaSel = a0; }
  } catch {}
}


function render() {
  if (!S.logado || !S.temDados) return;
  const foco = document.activeElement;
  indexa();
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const pend = pendentesRev().length;
  $("resumo").textContent = `${hm(IDX.dia[D.hoje] || 0)} hoje · ${pend ? plural(pend, "revisão pendente", "revisões pendentes") : "sem revisões pendentes"}`;
  const abrirPlano = S.aba === "plano";
  if (abrirPlano) { S.aba = "estudar"; planoDet.open = true; }
  for (const [id, nome] of [["t-estudar", "estudar"], ["t-assuntos", "assuntos"], ["t-metas", "progresso"]]) $(id).setAttribute("aria-selected", S.aba === nome);
  const bloco = (det, titulo, filhos) => { det.replaceChildren(h("summary", {}, titulo), ...filhos.flat().filter(Boolean)); return det; };
  const tela = S.aba === "estudar" ? [telaEstudar(), bloco(planoDet, pend ? `Plano: revisões e prazos · ${pend}` : "Plano: revisões e prazos", [telaPlano()])]
    : S.aba === "assuntos" ? telaAssuntos()
    : [telaMetas(), bloco(analisesDet, "Ver detalhes", [telaAnalises()])];
  $("app").replaceChildren(...tela.flat().filter(Boolean));
  if (abrirPlano) planoDet.scrollIntoView({ block: "start" });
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
$("t-metas").onclick = () => { try { history.replaceState(null, "", "#progresso"); } catch {} irAba("progresso"); };
habilitarNavegacaoAbas();
$("recarregar").onclick = () => { if (!S.logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.logado) carregar(); });
D.hoje = hojeBR();
try { S.metaDia = Number(localStorage.getItem(METAK)) || 60; } catch {}
const guardado = lerCache();
if (guardado) { Object.assign(D, guardado); S.temDados = true; render(); } // mostra na hora; atualiza em seguida
carregar(); carregaMeta();
restaurarSimulado(); // se havia um simulado em andamento, volta para a tela cheia
