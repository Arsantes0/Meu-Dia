// Página Tarefas: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { telaAnalises } from "./abas/analises.js";
import { telaSugestoes, carregarSugestoes, aplicarRotuloSug } from "./abas/sugestoes.js";
import { caixaDia, opcoesDia, tDia, telaDia } from "./abas/dia.js";
import { telaHoje } from "./abas/hoje.js";
import { atualizaFormManut, caixaManut, telaManutencao } from "./abas/manutencao.js";
import { lerCache } from "./cache.js";
import { REPETE } from "./config.js";
import { D, S, fecharEdicao, hooks, renderizar } from "./estado.js";
import { ajustaData, atualizaTipos, criar } from "./novo.js";
import { mostrarLogin, sair } from "./sessao.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { repeteRapido } from "../lib/repeticao-ui.js";
{
  const h0 = String(location.hash || "").replace(/^#/, "");
  if (["hoje", "manut", "analises", "dia", "sugestoes"].includes(h0)) S.aba = h0;
}

import { $, h } from "../lib/dom.js";
import { campoBusca } from "../lib/busca-tarefa.js";
import { mostrarErro } from "../lib/erro.js";

function renderAbas() {
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-hoje").setAttribute("aria-selected", S.aba === "hoje");
  $("t-manut").setAttribute("aria-selected", S.aba === "manut");
  $("t-analises").setAttribute("aria-selected", S.aba === "analises");
  $("t-sug")?.setAttribute("aria-selected", String(S.aba === "sugestoes"));
  aplicarRotuloSug();
  $("novo").hidden = S.aba !== "hoje";
  atualizaTipos();
  $("app").replaceChildren(...(S.aba === "hoje" ? telaHoje() : S.aba === "manut" ? telaManutencao() : S.aba === "sugestoes" ? telaSugestoes() : telaAnalises()));
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
  atualizaFormManut();
}
function renderDia() {
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-hoje").setAttribute("aria-selected", "false");
  $("t-manut").setAttribute("aria-selected", "false");
  $("t-analises").setAttribute("aria-selected", "false");
  $("t-sug")?.setAttribute("aria-selected", "false");
  $("novo").hidden = true;
  atualizaFormManut();
  opcoesDia();
  $("app").replaceChildren(...telaDia());
}
function render() {
  if (!S.logado || !S.temDados || S.arrastando) return;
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

const buscaBox = campoBusca({ onInput: (v) => { S.busca = v; renderizar(); } });
document.querySelector(".pg-tarefas nav[role=tablist]").before(buscaBox);

$("t-hoje").onclick = () => { S.aba = "hoje"; try { history.replaceState(null, "", "#hoje"); } catch {} fecharEdicao(); renderizar(); };
$("t-manut").onclick = () => { S.aba = "manut"; try { history.replaceState(null, "", "#manut"); } catch {} fecharEdicao(); renderizar(); };
$("t-analises").onclick = () => { S.aba = "analises"; try { history.replaceState(null, "", "#analises"); } catch {} fecharEdicao(); renderizar(); };
$("t-sug").onclick = () => { S.aba = "sugestoes"; try { history.replaceState(null, "", "#sugestoes"); } catch {} fecharEdicao(); renderizar(); };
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
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

// o Meu dia é a aba inicial
tDia.setAttribute("aria-selected", "true");
$("t-hoje").setAttribute("aria-selected", "false");
render();
carregar();
carregarSugestoes(); // sugestões do site em segundo plano
