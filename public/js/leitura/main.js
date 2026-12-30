// Página Leitura: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { telaAnalises } from "./abas/analises.js";
import { fecharEdicao, telaLivros } from "./abas/livros.js";
import { telaMetas } from "./abas/metas.js";
import { lerCache } from "./cache.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { atualizaLivrosForm, defineModo, estima, registrar } from "./registrar.js";
import { checarDesfazerApagado } from "./registros.js";
import { mostrarLogin, sair } from "./sessao.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { habilitarNavegacaoAbas } from "../lib/abas-teclado.js";
// bloco recolhido: o mesmo elemento é reaproveitado para continuar aberto entre redesenhos
const analisesDet = h("details", { id: "leitura-detalhes" }, h("summary", {}, "Ver detalhes"));
{
  const [h0raw, qs] = String(location.hash || "").replace(/^#/, "").split("?");
  if (h0raw === "livros") S.aba = h0raw;
  // links antigos (#analises, #metas) caem em Progresso
  if (["progresso", "analises", "metas"].includes(h0raw)) S.aba = "progresso";
  if (h0raw === "analises") analisesDet.open = true;
  // filtros persistentes: preferência do aparelho, com a URL vencendo se trouxer parâmetros
  try {
    const st = localStorage.getItem("leitura_filtro_status");
    if (st && ["Todos", "Quero ler", "Lendo", "Lido"].includes(st)) S.statusFiltro = st;
    const jn = Number(localStorage.getItem("leitura_janela"));
    if ([14, 30, 90, 0].includes(jn)) S.janAnalise = jn;
  } catch {}
  const q = new URLSearchParams(qs || "");
  if (q.has("status")) S.statusFiltro = q.get("status");
  if (q.has("janela")) { const n = Number(q.get("janela")); if (!Number.isNaN(n)) S.janAnalise = n; }
}


function render() {
  if (!S.logado || !S.temDados) return;
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-metas").setAttribute("aria-selected", S.aba === "progresso");
  $("t-livros").setAttribute("aria-selected", S.aba === "livros");
  $("novo").hidden = S.aba !== "progresso" && !S.registroAberto;
  if (!$("novo").elements.data.value) $("novo").elements.data.value = D.hoje;
  atualizaLivrosForm(); estima();
  $("app").replaceChildren(...(S.aba === "livros" ? telaLivros() : [...telaMetas(), analisesDet]));
  if (S.aba === "progresso") desenhaAnalises();
  if (S.destacarLivro) { // destaca e rola até o livro recém-aberto por "Ver na estante"
    const el = $("app").querySelector(`[data-lid="${S.destacarLivro}"]`);
    if (el) { el.classList.add("destacado"); el.scrollIntoView({ behavior: "smooth", block: "center" }); }
    S.destacarLivro = null;
  }
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}

// As análises só são montadas com o bloco aberto. Elas escrevem no resumo do topo, que continua sendo o das metas.
function desenhaAnalises() {
  const resumo = $("resumo").textContent;
  const filhos = analisesDet.open ? telaAnalises() : [];
  analisesDet.replaceChildren(analisesDet.firstElementChild, ...filhos);
  $("resumo").textContent = resumo;
}
analisesDet.addEventListener("toggle", () => { if (S.logado && S.temDados && S.aba === "progresso") desenhaAnalises(); });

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

$("t-metas").onclick = () => { S.aba = "progresso"; try { history.replaceState(null, "", "#progresso"); } catch {} fecharEdicao(); renderizar(); };
$("t-livros").onclick = () => { S.aba = "livros"; try { history.replaceState(null, "", "#livros"); } catch {} fecharEdicao(); renderizar(); };

habilitarNavegacaoAbas(() => ["t-livros", "t-metas"].map((id) => $("#" + id)).filter(Boolean));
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
checarDesfazerApagado(); // se havia uma exclusão aguardando desfazer, reaparece o botão
carregar();
