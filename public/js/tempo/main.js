// Página Tempo: desenha a aba atual e liga os eventos. Ponto de entrada (carregado como módulo).
import { renderAnalises } from "./abas/analises.js";
import { alternaLista, renderHoje, setFiltroCat } from "./abas/hoje.js";
import { mudarMes } from "./abas/meses.js"; // reutilizado pelo Histórico
import { irSemana, mudarSemana } from "./abas/semanas.js"; // reutilizados pelo Histórico
import { exportarCSV, renderHistorico } from "./abas/historico.js";
import { escolherRitmo, definirMinutos, salvarMetas, textoMeta, usarSugestaoMeta, reiniciarPlano, aplicarLimiteTela, parseMinutos } from "./ajustes.js";
import { ABAS, COR, DIAS_BUSCA, ESTADO, PROD } from "./config.js";
import { cronAlvo, cronCat, cronDescartar, cronIniciar, cronNome, cronParar, cronPausar, cronSetLivro, cronSetPaginas, pomoLigar } from "./cronometro.js";
import { porDia } from "./dados.js";
import { addDias, hojeStr, inicioSemana, maxD, rotulo } from "./datas.js";
import { aviso } from "./aviso.js";
import { S, hooks, renderizar } from "./estado.js";
import { apagar, atualizaPrev, checarDesfazerApagado, editar, porData, rapido, registrar, sairEdicao, sincronizaCamposLeitura, usarCat } from "./formulario.js";
import { ls } from "../lib/ls.js";
import { irAba } from "./navegacao.js";
import { unificar } from "./registros.js";
import { iniciar, mostrarLogin, sair, salvarSenha } from "./sessao.js";
import { renderPainelMetas } from "./periodo.js"; // painel da aba Metas (mês e ano)
import { $, confirmar } from "../lib/dom.js";
import { postarSenha } from "../lib/login.js";
import { cor, exportarGraficosZip, compartilharGraficos } from "../lib/exportar.js";
import { inicioSemana as inicioSemanaDoResumo, lerPref, montarTexto, publicarResumo, gravarSnapshot } from "../lib/resumo-semanal.js";

function render() {
  const mp = porDia(), hoje = hojeStr();
  $("data").textContent = new Date(hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  // janela de cálculo: do 1º registro, limitada aos últimos DIAS_BUSCA dias (um registro isolado e antigo não estica a sequência)
  const datas = Object.keys(mp).sort(), d0 = maxD(datas[0] || hoje, addDias(hoje, -(DIAS_BUSCA - 1)));
  const iniAtual = inicioSemana(hoje);
  // só a aba visível é redesenhada
  if (S.aba === "hoje") renderHoje(mp, hoje, d0, iniAtual);
  else if (S.aba === "historico") renderHistorico(mp, hoje, d0, iniAtual);
  else if (S.aba === "analises") renderAnalises(mp, hoje, d0, iniAtual, datas);
  else if (S.aba === "metas") renderPainelMetas(mp, hoje);
}

hooks.render = render;
hooks.login = mostrarLogin;

// V120: a aba é decidida ANTES de iniciar(), que já monta a barra e mostra os painéis.
// Sem hash abre em Metas (principal); o link de um dia (#dia=...) abre em Hoje, onde está o formulário.
{
  const h0 = String(location.hash || "").replace(/^#/, "");
  S.aba = ABAS.some(([k]) => k === h0) ? h0 : /^dia=/.test(h0) ? "hoje" : "metas";
  ls.set("tempo_aba", S.aba);
}

// Migração: quem tinha a senha guardada em versões antigas entra com cookie e a senha é apagada do aparelho
(async () => {
  const velha = ls.get("tempo_senha", "");
  if (velha) {
    const r = await postarSenha(velha);
    if (r.ok) ls.set("tempo_logado", true);
    ls.del("tempo_senha");
  }
  iniciar();
})();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
// Desfaz a última exclusão pendente neste aparelho (se ainda estiver na janela de 25 s)
setTimeout(() => { try { checarDesfazerApagado(); } catch {} }, 1200);
// Link compartilhável do dia (#dia=AAAA-MM-DD): prepara o formulário naquele dia
(function () {
  const mm = String(location.hash || "").match(/dia=(\d{4}-\d{2}-\d{2})/);
  if (!mm) return;
  const d = mm[1];
  const aplicar = () => { const el = $("f-data"); if (el) { el.value = d; aviso(`Aberto para ${d.split("-").reverse().join("/")}`, true); } };
  document.addEventListener("tempo:dados", aplicar, { once: true });
  setTimeout(aplicar, 800);
})();

pomoLigar(); // controles do modo Pomodoro (foco/pausa)
// Nota do dia (fica apenas neste aparelho — nada vai para o Notion)
(function () {
  const KEY = "tempo_notas", hoje = hojeStr();
  const notas = (() => { try { return ls.get(KEY, {}); } catch { return {}; } })();
  const box = document.createElement("details");
  box.className = "card"; box.id = "nota-dia";
  box.innerHTML = `<summary>Nota do dia <span class="mut">(só neste aparelho)</span></summary>
    <textarea id="nota-txt" rows="3" placeholder="Como você usou seu tempo hoje? Anotações rápidas ficam salvas aqui." aria-label="Nota do dia"></textarea>
    <div class="mut u-mt4" id="nota-ok"></div>`;
  $("resumo-dia").insertAdjacentElement("afterend", box);
  const ta = $("nota-txt"), ok = $("nota-ok");
  ta.value = (notas && notas[hoje]) || "";
  ta.addEventListener("input", () => {
    notas[hoje] = ta.value;
    try { ls.set(KEY, notas); } catch {}
    ok.textContent = "Salva automaticamente ✔";
    setTimeout(() => { ok.textContent = ""; }, 2000);
  });
})();

/* ----- ações dos botões e eventos dos campos -----
   Substituem os onclick/onchange/oninput/onkeydown que ficavam no HTML: a CSP não permite handler inline.
   Os botões trazem data-ac="nome" (e data-a="arg1,arg2"); o clique é tratado em comum.js. */
window.ACOES = {
  salvarSenha: () => salvarSenha(),
  porData: (el, id, n) => porData(id, Number(n)),
  registrar: () => registrar(),
  cancelarEdicao: () => { sairEdicao(); renderizar(); },
  salvarMetas: () => salvarMetas(),
  metaRitmo: (el, i, n) => escolherRitmo(Number(i), n),
  metaMin: (el, i, v) => definirMinutos(Number(i), Number(v)),
  usarSug: (el, i) => usarSugestaoMeta(Number(i)),
  planoReiniciar: (el, i) => reiniciarPlano(Number(i)),
  telaLimit: (el, i) => aplicarLimiteTela(Number(i)), // V120: aplica o limite de Tela sugerido pelas últimas 4 semanas
  confirmarUnificar: (el) => confirmar(el, unificar, "confirmar?"),
  sair: () => sair(),
  rapido: (el, i, n) => rapido(Number(i), Number(n)),
  usarCat: (el, i) => usarCat(Number(i)),
  editar: (el, id) => editar(id),
  apagar: (el, id) => apagar(id, el),
  alternaLista: () => alternaLista(),
  filtrarReg: (el, c) => setFiltroCat(c),
  mudarSemana: (el, n) => mudarSemana(Number(n)),
  irSemana: (el, n) => irSemana(Number(n)),
  mudarMes: (el, n) => mudarMes(Number(n)),
  irAba: (el, k) => irAba(k),
  cronPausar: () => cronPausar(),
  cronParar: () => cronParar(),
  cronDescartar: (el) => cronDescartar(el),
  cronIniciar: () => cronIniciar(),
  compartilharGraficos: async (el) => {
    const m = $("exp-msg");
    const dica = (t, tipo) => {
      if (!m) return;
      m.textContent = t;
      m.hidden = !t;
      m.classList.toggle("erro", tipo === "err");
      m.classList.toggle("mut", tipo !== "err");
    };
    el.disabled = true;
    dica("Preparando imagens…");
    try {
      const lista = await montarListaGraficos(graficoDefs());
      const r = await compartilharGraficos(lista, `graficos-${hojeStr()}`);
      if (r.compartilhado) dica("Compartilhamento aberto ✅");
      else if (r.fallback) dica(`Seu navegador não abriu o compartilhamento; baixei o pacote (.zip) com ${r.arquivos} arquivo(s).`);
      else dica(`Erro ao compartilhar: ${r.erro || "não foi possível"}`);
    } catch (e) {
      dica("Falha ao compartilhar: " + e.message, "err");
    } finally {
      el.disabled = false;
    }
  },
  csvPeriodo: () => {
    const r = exportarCSV();
    aviso(`${r.n} registro(s) de ${rotulo(r.ini)} a ${rotulo(r.fim)} exportado(s) ✅`, true);
  },
  exportarGraficos: async (el) => {
    const m = $("exp-msg");
    const dica = (t, tipo) => {
      if (!m) return;
      m.textContent = t;
      m.hidden = !t;
      m.classList.toggle("erro", tipo === "err");
      m.classList.toggle("mut", tipo !== "err");
    };
    el.disabled = true;
    dica("Gerando arquivos…");
    try {
      const defs = graficoDefs();
      const lista = defs.map((d) => ({ ...d, svg: document.querySelector(d.sel) })).filter((g) => g.svg);
      if (!lista.length) throw new Error("Nenhum gráfico encontrado na tela.");
      const n = await exportarGraficosZip(lista, `graficos-${hojeStr()}.zip`);
      dica(`Pronto: ${n} arquivo(s) no .zip (SVG e PNG de ${lista.length} gráfico(s)). Veja a pasta de downloads.`);
    } catch (e) {
      dica("Falha ao exportar: " + e.message, "err");
    } finally {
      el.disabled = false;
    }
  },
};
// o comum.js chama window.irAba quando a barra do cronômetro é tocada nesta página
window.irAba = irAba;
document.getElementById("senha").addEventListener("keydown", (e) => { if (e.key === "Enter") salvarSenha(); });
document.getElementById("c-cat").addEventListener("change", () => cronCat());
document.getElementById("c-nome").addEventListener("input", () => cronNome());
document.getElementById("c-alvo").addEventListener("change", () => cronAlvo());
// Quando os dados chegam/recarregam, os dois seletores de livro (formulário e cronômetro) recebem a estante atual
document.addEventListener("tempo:dados", () => sincronizaCamposLeitura());
// Ajustes: atualiza o texto "= 1h30" das metas e marca as folgas (0) em tempo real
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "f-min") atualizaPrev();
  else if (el.id && /^(m|sl)\d+$/.test(el.id)) textoMeta(+el.id.replace(/^\D+/, "")); // "m0" e "sl0" → 0 (sl tem 2 letras)
  else if (el.id && /^d\d+_\d+$/.test(el.id)) el.closest(".dia-cel")?.classList.toggle("folga", el.value === "0");
});
const selHeat = $("heat-cat");
try { const sal = ls.get("tempo_heat_cat", ""); if (sal && [...selHeat.options].some((o) => o.value === sal)) selHeat.value = sal; } catch {}
selHeat.addEventListener("change", () => { try { ls.set("tempo_heat_cat", selHeat.value); } catch {} renderizar(); });
document.addEventListener("change", (e) => { const el = e.target; if (el.id && /^f\d$/.test(el.id)) textoMeta(+el.id.slice(1)); });
// Campos de meta que aceitam horas ("1h20"): normaliza para minutos ao sair do campo
document.addEventListener("change", (e) => {
  const el = e.target;
  if (!el || !el.id || !/^(m|sl)\d+$/.test(el.id)) return;
  const v = parseMinutos(el.value);
  if (v !== null && el.value !== String(v)) { el.value = String(v); textoMeta(+el.id.replace(/^\D+/, "")); }
});


// ===== integracao com a Leitura: campos Livro/Paginas + links diretos =====
(function () {
  const h0 = String(location.hash || "").replace(/^#/, "");
  const q = new URLSearchParams(String(location.search || "").slice(1));
  const alvoCat = q.get("cat"), alvoLivroRaw = q.get("livro");
  let aplicado = false;
  function tentar() {
    if (aplicado || !alvoCat) return;
    const fc = $("f-cat");
    if (!fc || ![...fc.options].some((o) => o.value === alvoCat)) return;
    fc.value = alvoCat;
    sincronizaCamposLeitura();
    if (alvoLivroRaw) {
      const fl = $("f-livro");
      if (fl) {
        const alvoLivro = decodeURIComponent(alvoLivroRaw);
        const opt = [...fl.options].find((o) => o.value === alvoLivro || o.textContent === alvoLivro);
        fl.value = opt ? opt.value : "";
      }
    }
    aplicado = true;
    try { history.replaceState(null, "", location.pathname + "#hoje"); } catch {}
    const fm = $("f-min");
    if (fm) fm.focus({ preventScroll: true });
  }
  document.addEventListener("tempo:dados", tentar);
  setTimeout(tentar, 0);
  setTimeout(tentar, 800);
})();
(function () {
  const fc = $("f-cat");
  if (fc) fc.addEventListener("change", () => sincronizaCamposLeitura());
  const cl = $("c-livro");
  if (cl) cl.addEventListener("change", () => cronSetLivro(cl.selectedOptions[0] ? cl.selectedOptions[0].textContent : "", cl.value));
  const cp = $("c-pags");
  if (cp) cp.addEventListener("input", () => cronSetPaginas(Number(cp.value)));
})();

// ----- gráficos das análises: definição compartilhada entre exportar e compartilhar -----
function graficoDefs() {
  const catQ = PROD.map((c) => ({ tipo: "quad", cor: cor(COR[c]), texto: c }));
  const glifo = { ok: "--ok-ink", atrasada: "--pend-ink", folga: "--mute", andamento: "--mute" };
  const estados = Object.entries(ESTADO).map(([k, v]) => ({ tipo: "glifo", g: v.g, cor: cor(`var(${glifo[k]})`), texto: v.t }));
  const sw = (c) => {
    const ref = document.querySelector("#heat " + c);
    return ref ? cor(getComputedStyle(ref).backgroundColor) : cor("var(--mute)");
  };
  const catHeat = $("heat-cat").selectedOptions[0]?.textContent || "Total";
  const heatMin = $("heat").dataset.modo === "min";
  return [
    { nome: "ultimos-14-dias", sel: "#grafico svg", titulo: "Minutos por dia — últimos 14 dias", unidade: "Unidade: minutos por dia (número sobre a barra = total do dia)",
      legenda: [...catQ, { tipo: "linha", texto: "Meta do dia" }, ...estados], nota: ["Barras empilhadas por categoria; a linha marca a meta do dia.", "Tela fica de fora (não entra no total produtivo)."] },
    { nome: "mapa-de-calor", sel: "#heat svg", titulo: "Mapa de calor — 20 semanas (" + catHeat + ")", unidade: "Cada quadrado = 1 dia, em minutos · colunas = semanas · linhas = S T Q Q S S D",
      legenda: heatMin
        ? [{ tipo: "quad", cor: sw(".sw0"), texto: "Sem registro" }, { tipo: "quad", cor: sw(".sw1"), texto: "Poucos minutos" }, { tipo: "quad", cor: sw(".sw2"), texto: "Médio" }, { tipo: "quad", cor: sw(".sw3"), texto: "Muitos minutos" }]
        : [{ tipo: "quad", cor: sw(".sw0"), texto: "Sem registro" }, { tipo: "quad", cor: sw(".sw1"), texto: "Abaixo da meta (claro)" }, { tipo: "quad", cor: sw(".sw3"), texto: "Abaixo da meta (escuro)" }, { tipo: "quadPonto", cor: sw(".sw4"), texto: "Em dia" }, { tipo: "quadTrac", texto: "Folga" }],
      nota: [heatMin ? "Sem meta diária (todas semanais): quanto mais escuro, mais minutos no dia, em relação ao melhor dia." : "Quanto mais escuro, mais perto de bater a meta."] },
    { nome: "media-por-dia-da-semana", sel: "#dsem svg", titulo: "Média por dia da semana", unidade: "Unidade: média de minutos por dia (número sobre a barra = total das 3 categorias)",
      legenda: catQ, nota: ["Média calculada desde o início do histórico carregado."] },
  ];
}
async function montarListaGraficos(defs) {
  const lista = defs.map((d) => ({ ...d, svg: document.querySelector(d.sel) })).filter((g) => g.svg);
  if (!lista.length) throw new Error("Nenhum gráfico encontrado na tela.");
  return lista;
}
// ----- resumo semanal opcional: mantém o item agendado atualizado quando esta página sincroniza -----
(function () {
  if (!lerPref()) return;
  async function atualizar() {
    try {
      const r = montarTexto({ hoje: hojeStr() }, { registros: S.registros || [], leitura: S.leitura });
      gravarSnapshot({ ...r, semana: inicioSemanaDoResumo(hojeStr()), atualizadoEm: Date.now() });
      await publicarResumo(r.corpo);
    } catch {}
  }
  document.addEventListener("tempo:dados", atualizar);
})();


// Rodapé padronizado: atualizar recarrega esta página; sair volta à tela de entrada.
$("recarregar")?.addEventListener("click", () => window.location.reload());
$("sair")?.addEventListener("click", () => sair());
