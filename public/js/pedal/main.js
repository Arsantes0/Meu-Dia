// Página Pedal: desenha a aba atual e liga os eventos. Ponto de entrada (módulo).
import { telaHoje } from "./abas/hoje.js";
import { telaAnalises } from "./abas/analises.js";
import { telaMetas } from "./abas/metas.js";
import { iniciarFormPedal } from "./formulario.js";
import { lerCache } from "./cache.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { mostrarLogin, sair } from "./sessao.js";
import { carregar } from "./sync.js";
import { $ } from "../lib/dom.js";
import { hojeBR } from "../lib/datas.js";
import { hm } from "../lib/formato.js";
import { int, km1 } from "./formato.js";
import { esforcoMedio, totalPeriodo } from "./dados.js";
import { somaDias } from "../lib/datas.js";
import { atualizarMetaRef } from "./metaTempo.js";
import { checarCelebracao } from "./semana-progresso.js";
import { habilitarNavegacaoAbas } from "../lib/abas-teclado.js";

hooks.render = render;
hooks.login = mostrarLogin;

function render() {
  if (!S.logado || !S.temDados) return;
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00Z").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  // Resumo do topo
  const tot7 = totalPeriodo(D.saidas, somaDias(D.hoje, -6), D.hoje);
  const ef7 = esforcoMedio(D.saidas, somaDias(D.hoje, -29), D.hoje);
  const efTxt = ef7.avg != null ? ` · esforço médio ${ef7.avg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}/10` : "";
  $("resumo").textContent = tot7.n
    ? `${km1(tot7.km)} km nos últimos 7 dias · ${tot7.n} saídas · ${hm(tot7.min)}${efTxt}`
    : "Nenhum pedal registrado ainda";

  // Abas
  for (const [id, k] of [["t-hoje", "hoje"], ["t-analises", "analises"], ["t-metas", "metas"]]) $(id)?.setAttribute("aria-selected", String(S.aba === k));
  const pHoje = $("p-hoje"), pAna = $("p-analises"), pMetas = $("p-metas");
  if (pHoje) pHoje.hidden = S.aba !== "hoje";
  if (pAna) pAna.hidden = S.aba !== "analises";
  if (pMetas) pMetas.hidden = S.aba !== "metas";
  if (S.aba === "metas") {
    const alvo = $("pedal-metas");
    if (alvo) {
      try { alvo.replaceChildren(...telaMetas()); }
      catch (e) { alvo.innerHTML = '<p class="mut">Não consegui montar a aba Metas. Toque em Atualizar para recarregar.</p>'; console.error("[pedal/metas]", e); }
    }
  } else if (S.aba === "hoje") {
    const alvo = $("pedal-hoje");
    if (alvo) alvo.replaceChildren(...telaHoje());
  } else {
    const alvo = $("pedal-analises");
    Promise.resolve(telaAnalises()).then((blocos) => {
      if (alvo && S.aba === "analises") alvo.replaceChildren(...blocos);
    }).catch((e) => {
      if (!alvo || S.aba !== "analises") return;
      const p = document.createElement("p");
      p.className = "vazio";
      p.textContent = "Não foi possível montar as análises agora" + (e && e.message ? " (" + e.message + ")" : "") + ". Tente atualizar.";
      alvo.replaceChildren(p);
    });
  }
  checarCelebracao(); // detecta e anuncia a meta da semana batida (guardado por semana ISO)
  if (foco && foco !== document.activeElement && foco.isConnected && ($("app")?.contains(foco))) foco.focus({ preventScroll: true });
}

// ===== Eventos =====
function atualizaHash() { try { history.replaceState(null, "", "#" + S.aba + (S.aba === "analises" && S.janAn ? "?janela=" + S.janAn : "")); } catch {} }
$("t-hoje")?.addEventListener("click", () => { S.aba = "hoje"; atualizaHash(); renderizar(); });
$("t-analises")?.addEventListener("click", () => { S.aba = "analises"; atualizaHash(); renderizar(); });
$("t-metas")?.addEventListener("click", () => { S.aba = "metas"; atualizaHash(); renderizar(); });
habilitarNavegacaoAbas();
$("recarregar")?.addEventListener("click", () => { if (S.logado) carregar(true); });
$("sair")?.addEventListener("click", () => sair());
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.logado) carregar(); });

// ===== Boot =====
iniciarFormPedal();
D.hoje = hojeBR();
{ // Abas/janela via URL (#analises?janela=90), com fallback no que ficou guardado neste aparelho
  const [h0, qs] = String(location.hash || "").replace(/^#/, "").split("?");
  if (["hoje", "analises", "metas"].includes(h0)) S.aba = h0;
  try {
    const q = new URLSearchParams(qs || "");
    const janOk = [7, 30, 90, 0];
    if (q.has("janela")) { const v = Number(q.get("janela")); if (janOk.includes(v)) S.janAn = v; }
    else { const j = localStorage.getItem("pedal_janela_analises"); if (j !== null) { const v = Number(j); if (janOk.includes(v)) S.janAn = v; } }
  } catch {}
}
const guardado = lerCache();
if (guardado) { Object.assign(D, guardado); S.temDados = true; render(); }
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar();

// Espelha a meta semanal da página Tempo (categoria Atividade física)
atualizarMetaRef();
