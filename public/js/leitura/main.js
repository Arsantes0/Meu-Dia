// Página Leitura: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { telaAnalises } from "./abas/analises.js";
import { fecharEdicao, telaLivros } from "./abas/livros.js";
import { telaMetas } from "./abas/metas.js";
import { lerCache } from "./cache.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { atualizaLivrosForm, defineModo, estima, registrar } from "./registrar.js";
import { mostrarLogin, sair } from "./sessao.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
{
  const h0 = String(location.hash || "").replace(/^#/, "");
  if (["metas", "livros", "analises"].includes(h0)) S.aba = h0;
}


function render() {
  if (!S.logado || !S.temDados) return;
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-metas").setAttribute("aria-selected", S.aba === "metas");
  $("t-livros").setAttribute("aria-selected", S.aba === "livros");
  $("t-analises").setAttribute("aria-selected", S.aba === "analises");
    $("novo").hidden = S.aba !== "metas" && !S.registroAberto;
  if (!$("novo").elements.data.value) $("novo").elements.data.value = D.hoje;
  atualizaLivrosForm(); estima();
  $("app").replaceChildren(...(S.aba === "metas" ? telaMetas() : S.aba === "livros" ? telaLivros() : telaAnalises()));
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}

// ===== Eventos =====
hooks.render = render;
hooks.login = mostrarLogin;

// Botão global de registro — acessível em qualquer aba (Fase 5)
const regBtn = h("button", { type: "button", class: "btn sec peq", id: "reg-abrir", "aria-expanded": "false" }, "+ Registrar leitura");
document.querySelector(".pg-leitura header")?.append(regBtn);
regBtn.addEventListener("click", () => {
  S.registroAberto = !S.registroAberto;
  regBtn.setAttribute("aria-expanded", String(S.registroAberto));
  renderizar();
});

$("t-metas").onclick = () => { S.aba = "metas"; try { history.replaceState(null, "", "#metas"); } catch {} fecharEdicao(); renderizar(); };
$("t-livros").onclick = () => { S.aba = "livros"; try { history.replaceState(null, "", "#livros"); } catch {} fecharEdicao(); renderizar(); };
$("t-analises").onclick = () => { S.aba = "analises"; try { history.replaceState(null, "", "#analises"); } catch {} fecharEdicao(); renderizar(); };
$("recarregar").onclick = () => { if (!S.logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
$("novo").addEventListener("submit", registrar);
$("novo").elements.valor.addEventListener("input", estima);
$("novo").elements.livro.addEventListener("change", estima);
$("modo").addEventListener("click", (e) => { const b = e.target.closest("[data-modo]"); if (b) defineModo(b.dataset.modo); });
$("novo").elements.minutos.addEventListener("input", estima);
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.logado) carregar(); });
D.hoje = hojeBR();
$("novo").elements.data.value = D.hoje;
const guardado = lerCache();
if (guardado) { Object.assign(D, guardado); S.temDados = true; renderizar(); }
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar();
