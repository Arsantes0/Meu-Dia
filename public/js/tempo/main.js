// Página Tempo: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { renderAnalises } from "./abas/analises.js";
import { alternaLista, renderHoje } from "./abas/hoje.js";
import { mudarMes, renderMeses } from "./abas/meses.js";
import { irSemana, mudarSemana, renderSemanas } from "./abas/semanas.js";
import { salvarMetas, textoMeta } from "./ajustes.js";
import { DIAS_BUSCA } from "./config.js";
import { cronCat, cronDescartar, cronIniciar, cronNome, cronParar, cronPausar } from "./cronometro.js";
import { porDia } from "./dados.js";
import { addDias, hojeStr, inicioSemana, maxD } from "./datas.js";
import { S, hooks, renderizar } from "./estado.js";
import { apagar, atualizaPrev, editar, porData, rapido, registrar, sairEdicao, usarCat } from "./formulario.js";
import { ls } from "./ls.js";
import { irAba } from "./navegacao.js";
import { unificar } from "./registros.js";
import { iniciar, mostrarLogin, sair, salvarSenha } from "./sessao.js";
import { $, confirmar } from "../lib/dom.js";
import { exportarGraficosZip } from "../lib/exportar.js";

function render() {
  const mp = porDia(), hoje = hojeStr();
  $("data").textContent = new Date(hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  // janela de cálculo: do 1º registro, limitada aos últimos DIAS_BUSCA dias (um registro isolado e antigo não estica a sequência)
  const datas = Object.keys(mp).sort(), d0 = maxD(datas[0] || hoje, addDias(hoje, -(DIAS_BUSCA - 1)));
  const iniAtual = inicioSemana(hoje);
  // só a aba visível é redesenhada
  if (S.aba === "hoje") renderHoje(mp, hoje, d0, iniAtual);
  else if (S.aba === "semanas") renderSemanas(mp, hoje, d0, iniAtual);
  else if (S.aba === "meses") renderMeses(mp, hoje, d0);
  else if (S.aba === "analises") renderAnalises(mp, hoje, d0, iniAtual, datas);
}

hooks.render = render;
hooks.login = mostrarLogin;

// Migração: quem tinha a senha guardada em versões antigas entra com cookie e a senha é apagada do aparelho
(async () => {
  const velha = ls.get("tempo_senha", "");
  if (velha) {
    try {
      const r = await fetch("/api/auth", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha: velha }) });
      if (r.ok) ls.set("tempo_logado", true);
    } catch {}
    try { localStorage.removeItem("tempo_senha"); } catch {}
  }
  iniciar();
})();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

/* ----- ações dos botões e eventos dos campos -----
   Substituem os onclick/onchange/oninput/onkeydown que ficavam no HTML: a CSP não permite handler inline.
   Os botões trazem data-ac="nome" (e data-a="arg1,arg2"); o clique é tratado em comum.js. */
window.ACOES = {
  salvarSenha: () => salvarSenha(),
  porData: (el, id, n) => porData(id, Number(n)),
  registrar: () => registrar(),
  cancelarEdicao: () => { sairEdicao(); renderizar(); },
  salvarMetas: () => salvarMetas(),
  confirmarUnificar: (el) => confirmar(el, unificar, "confirmar?"),
  sair: () => sair(),
  rapido: (el, i, n) => rapido(Number(i), Number(n)),
  usarCat: (el, i) => usarCat(Number(i)),
  editar: (el, id) => editar(id),
  apagar: (el, id) => apagar(id, el),
  alternaLista: () => alternaLista(),
  mudarSemana: (el, n) => mudarSemana(Number(n)),
  irSemana: (el, n) => irSemana(Number(n)),
  mudarMes: (el, n) => mudarMes(Number(n)),
  irAba: (el, k) => irAba(k),
  cronPausar: () => cronPausar(),
  cronParar: () => cronParar(),
  cronDescartar: (el) => cronDescartar(el),
  cronIniciar: () => cronIniciar(),
  exportarGraficos: async (el) => {
    const m = $("exp-msg"), dica = (t) => { m.textContent = t; m.hidden = !t; };
    const lista = [["ultimos-14-dias", "#grafico svg"], ["mapa-de-calor", "#heat svg"], ["media-por-dia-da-semana", "#dsem svg"]]
      .map(([nome, sel]) => ({ nome, svg: document.querySelector(sel) })).filter((g) => g.svg);
    el.disabled = true; dica("Gerando arquivos…");
    try {
      const n = await exportarGraficosZip(lista, `graficos-${hojeStr()}.zip`);
      dica(`Pronto: ${n} arquivos no .zip (SVG e PNG de ${lista.length} gráficos). Veja a pasta de downloads.`);
    } catch (e) { dica("Falha ao exportar: " + e.message); }
    finally { el.disabled = false; }
  },
};
// o comum.js chama window.irAba quando a barra do cronômetro é tocada nesta página
window.irAba = irAba;
document.getElementById("senha").addEventListener("keydown", (e) => { if (e.key === "Enter") salvarSenha(); });
document.getElementById("c-cat").addEventListener("change", () => cronCat());
document.getElementById("c-nome").addEventListener("input", () => cronNome());
// Ajustes: atualiza o texto "= 1h30" das metas e marca as folgas (0) em tempo real
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "f-min") atualizaPrev();
  else if (el.id && /^m\d+$/.test(el.id)) textoMeta(+el.id.slice(1));
  else if (el.id && /^d\d+_\d+$/.test(el.id)) el.closest(".dia-cel")?.classList.toggle("folga", el.value === "0");
});
document.getElementById("heat-cat").addEventListener("change", () => renderizar());
document.addEventListener("change", (e) => { const el = e.target; if (el.id && /^f\d$/.test(el.id)) textoMeta(+el.id.slice(1)); });
