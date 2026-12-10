// Página Dados: junta o que o site guarda em arquivos prontos para enviar a uma IA. Ponto de entrada (módulo).
// Só lê (GET) e gera os arquivos no próprio aparelho; nada é enviado a nenhuma IA daqui.
import { criaApi } from "../lib/api.js";
import { hojeBR, somaDias } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { criarZip } from "../lib/exportar.js";
import { encerrarSessao, mostrarFormLogin, tentarEntrar } from "../lib/login.js";
import { coletar } from "./coletar.js";
import { montar } from "./montar.js";
import { analisar, executar } from "./importar.js";

const AREAS = [["tempo", "Tempo"], ["leitura", "Leitura"], ["estudo", "Estudo"], ["tarefas", "Tarefas e Casa"], ["pedal", "Pedal"]];
const PERIODOS = [[0, "Todo o histórico"], [365, "Último ano"], [180, "Últimos 6 meses"], [90, "Últimos 90 dias"], [30, "Últimos 30 dias"], [7, "Última semana"], [1, "Último dia"]];
const S = { areas: { tempo: true, leitura: true, estudo: true, tarefas: true }, periodo: 0, ocupado: false, pronto: null };
const IMP = { plano: null, rodando: false };

const { chamar } = criaApi({ chaveUltimaGravacao: "dados_ult_gravacao", aoSessaoExpirada: (msg) => mostrarLogin(msg) });

// ----- entrada e saída da conta -----
function mostrarLogin(msg) {
  S.pronto = null;
  mostrarErro(msg);
  mostrarFormLogin(entrar);
}
async function entrar(ev) {
  const res = await tentarEntrar(ev);
  if (!res) return;
  if (!res.ok) return mostrarLogin(res.erro);
  mostrarErro(null);
  iniciar();
}
async function sair() {
  await encerrarSessao();
  mostrarLogin("");
}

// ----- arquivos -----
function baixar(blob, nome) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = nome; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const aviso = (t) => { const el = $("dados-msg"); if (el) el.textContent = t; };
const avisoPrep = (t) => { const el = $("prep-msg"); if (!el) return; el.textContent = t; el.hidden = !t; };
const nomeBase = () => "meus-dados-" + S.pronto.hoje;

function baixarMd() {
  baixar(new Blob([S.pronto.tudoEmUm], { type: "text/markdown;charset=utf-8" }), nomeBase() + ".md");
  aviso("Arquivo baixado. Anexe-o na conversa com a IA.");
}
function baixarZip() {
  const enc = new TextEncoder();
  baixar(criarZip(S.pronto.arquivos.map((a) => ({ nome: a.nome, dados: enc.encode(a.texto) }))), nomeBase() + ".zip");
  aviso("Pacote baixado: um CSV por tabela, o JSON completo e o LEIAME-para-IA.md.");
}
async function copiar() {
  try { await navigator.clipboard.writeText(S.pronto.tudoEmUm); aviso("Texto copiado. Cole na conversa com a IA."); }
  catch { aviso("Não foi possível copiar neste navegador. Use \"Baixar arquivo único\"."); }
}
async function compartilhar() {
  let f = new File([S.pronto.tudoEmUm], nomeBase() + ".md", { type: "text/markdown" });
  if (!navigator.canShare({ files: [f] })) f = new File([S.pronto.tudoEmUm], nomeBase() + ".txt", { type: "text/plain" });
  try { await navigator.share({ files: [f], title: "Meus dados — Meu Dia" }); }
  catch (e) { if (e.name !== "AbortError") aviso("Não foi possível compartilhar: " + e.message); }
}
const podeCompartilhar = () => {
  try { return typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [new File([""], "a.txt", { type: "text/plain" })] }); }
  catch { return false; }
};

// ----- preparar (busca e monta) -----
async function preparar() {
  if (S.ocupado) return;
  if (!Object.values(S.areas).some(Boolean)) return mostrarErro("Marque pelo menos uma área.");
  mostrarErro(null);
  S.ocupado = true; S.pronto = null; desenhaResultado();
  const btn = $("preparar"); btn.disabled = true; btn.textContent = "Preparando…";
  avisoPrep("Buscando seus dados no aparelho e montando os arquivos — isso costuma levar poucos segundos.");
  try {
    const areas = { ...S.areas }, hoje = hojeBR();
    const { dados, avisos } = await coletar(chamar, areas);
    let metaEstudoLocal = null;
    try { metaEstudoLocal = Number(localStorage.getItem("estudo_meta")) || null; } catch {}
    const r = montar(dados, { hoje, desde: S.periodo ? somaDias(hoje, -S.periodo) : null, areas, geradoEm: new Date().toISOString(), avisos, metaEstudoLocal });
    if (!r.tabelas.length) {
      const msg = (r.avisos.length ? r.avisos.join(" ") + " " : "") + "Nenhum registro encontrado neste recorte — tente um período maior ou marque outras áreas.";
      avisoPrep(msg);
      mostrarErro(msg);
    }
    else { S.pronto = { ...r, hoje }; avisoPrep(""); }
  } catch (e) {
    if (!e.login) {
      const bruto = String((e && e.message) || e || "");
      const msg = /aborted|timeout|network|fetch|load failed|ERR_/i.test(bruto)
        ? "A conexão falhou antes de concluir. Confira sua internet e toque em Preparar dados de novo."
        : "Não foi possível preparar seus dados desta vez: " + bruto.slice(0, 160);
      mostrarErro(msg);
      avisoPrep("Algo impediu o preparo. Tente novamente; se o problema persistir, recarregue esta página.");
    }
  }
  finally { S.ocupado = false; btn.disabled = false; btn.textContent = "Preparar dados"; desenhaResultado(); }
}

function limpar() { S.pronto = null; desenhaResultado(); avisoPrep(""); }

// ----- importação / restauração -----
const AREA_NOMES = { tarefas: "Tarefas e Casa", tempo: "Tempo", leitura: "Leitura", estudo: "Estudo" };

function cardImportacao() {
  return h("div", { class: "card" },
    h("h2", {}, "Importar ou restaurar"),
    h("p", { class: "mut" }, "Restaura dados dos próprios arquivos exportados daqui. Recomendado: o arquivo ", h("b", {}, "dados-completos.json"), " (restaura tudo). Também aceita um CSV de uma tabela só. O que já existe é pulado; nada é alterado nem apagado."),
    h("input", { type: "file", id: "imp-arquivo", accept: ".json,.csv,application/json,text/csv", hidden: "", onchange: escolherArquivo }),
    h("div", { class: "acoes" },
      h("button", { class: "btn sec", type: "button", onclick: () => { const el = $("imp-arquivo"); if (el) el.click(); } }, "Escolher arquivo…"),
      h("button", { class: "btn", type: "button", id: "imp-executar", hidden: "", onclick: importarAgora }, "Importar")),
    h("p", { class: "mut", id: "imp-msg", role: "status", "aria-live": "polite" }),
    h("pre", { class: "log", id: "imp-log", hidden: "" }));
}

async function escolherArquivo(ev) {
  const f = ev.target.files && ev.target.files[0];
  if (!f) return;
  const msg = $("imp-msg"); msg.textContent = "";
  try {
    const texto = await f.text();
    const p = analisar(texto);
    if (!p.registramentos || !totalDoPlano(p)) {
      IMP.plano = null;
      return mostrarErro("Não encontrei registros reconhecíveis neste arquivo. Use a exportação gerada pelo próprio app.");
    }
    IMP.plano = p;
    const contagens = Object.entries(p.contagens).map(([a, n]) => n + " × " + AREA_NOMES[a]).join(", ");
    msg.textContent = "Reconhecido: " + contagens + (p.avisos.length ? " — " + p.avisos.join(" ") : "");
    const execBtn = $("imp-executar"); execBtn.hidden = false; execBtn.disabled = false;
    const logEl = $("imp-log"); logEl.hidden = true; logEl.textContent = "";
  } catch (e) { mostrarErro("Não foi possível ler este arquivo: " + e.message); }
}
function totalDoPlano(p) { return Object.values(p.registramentos).reduce((n, l) => n + l.length, 0); }

async function importarAgora() {
  if (!IMP.plano || IMP.rodando) return;
  IMP.rodando = true;
  const btn = $("imp-executar"); btn.disabled = true; btn.textContent = "Importando…";
  const logEl = $("imp-log"); logEl.hidden = false; let acc = "";
  try {
    const r = await executar(IMP.plano, { chamar }, (linha) => {
      acc = (acc + linha + "\n").slice(-3000);
      logEl.textContent = acc;
    });
    const partes = r.resumo.map((x) => x.nome + ": " + x.criadas + " criadas" + (x.puladas ? ", " + x.puladas + " já existiam" : "") + (x.erros ? ", " + x.erros + " falhas" : "")).join(" · ");
    logEl.textContent = (partes + "\n\n" + r.detalhes.join("\n")).slice(-6000);
    if (r.totalCriadas) mostrarErro(null);
    const msg = $("imp-msg");
    msg.textContent = r.totalCriadas ? "Importação concluída. Recarregue esta página para ver os dados novos." : "Nada para importar: todos os registros já existem.";
  } catch (e) {
    if (!e.login) { mostrarErro(e); logEl.textContent = (logEl.textContent + "\nErro: " + e.message).slice(-4000); }
  } finally {
    IMP.rodando = false; btn.disabled = false; btn.textContent = "Importar";
  }
}

// ----- tela -----
const milhares = (n) => (n >= 1000 ? Math.round(n / 1000) + " mil" : String(n));

function resultado() {
  const p = S.pronto, tokens = Math.round(p.tudoEmUm.length / 3.5), kb = Math.max(1, Math.round(p.tudoEmUm.length / 1024));
  return h("div", { class: "card" },
    h("h2", {}, "Pronto para enviar"),
    h("table", { class: "tabela-dados" }, h("tbody", {}, ...p.resumo.map((x) => h("tr", {}, h("td", {}, x.titulo), h("td", { class: "n" }, x.linhas + (x.linhas === 1 ? " linha" : " linhas")))))),
    p.avisos.length ? h("p", { class: "mut" }, p.avisos.join(" ")) : null,
    h("p", { class: "mut" }, `Texto completo: ${kb} KB, cerca de ${milhares(tokens)} tokens. Dentro dele já vão a explicação de cada coluna, as metas em vigor e sugestões de perguntas.`),
    h("div", { class: "acoes" },
      h("button", { class: "btn", type: "button", onclick: baixarMd }, "⬇ Baixar arquivo único (.md)"),
      h("button", { class: "btn sec", type: "button", onclick: copiar }, "Copiar texto"),
      podeCompartilhar() ? h("button", { class: "btn sec", type: "button", onclick: compartilhar }, "Compartilhar…") : null,
      h("button", { class: "btn sec", type: "button", onclick: baixarZip }, "⬇ Planilhas (.zip)")),
    h("p", { class: "mut", id: "dados-msg", role: "status", "aria-live": "polite" }));
}
function desenhaResultado() {
  const el = $("resultado");
  if (el) {
    el.replaceChildren(...(S.pronto ? [resultado()] : []));
    if (S.pronto) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function render() {
  $("app").replaceChildren(
    h("div", { class: "card" },
      h("h2", {}, "O que exportar"),
      h("div", { class: "opcoes", role: "group", "aria-label": "Áreas" },
        ...AREAS.map(([k, nome]) => h("label", { class: "chk" },
          h("input", { type: "checkbox", checked: S.areas[k] ? "" : false, onchange: (e) => { S.areas[k] = e.target.checked; limpar(); } }), nome))),
      h("label", { class: "campo" }, h("span", { class: "mut" }, "Período dos registros de tempo, leitura, estudo e pedal"),
        h("select", { onchange: (e) => { S.periodo = Number(e.target.value); limpar(); } },
          ...PERIODOS.map(([n, nome]) => h("option", { value: n, selected: n === S.periodo ? "" : false }, nome)))),
      h("p", { class: "mut" }, "Tarefas, Casa, livros e assuntos saem sempre completos, porque mostram o estado de hoje."),
      h("p", { class: "mut", id: "prep-msg", role: "status", "aria-live": "polite", hidden: "" }),
      h("button", { class: "btn", type: "button", id: "preparar", onclick: preparar }, "Preparar dados")),
    h("div", { id: "resultado" }),
    cardImportacao(),
    h("div", { class: "card" },
      h("h2", {}, "Como usar com uma IA"),
      h("ol", { class: "passos" },
        h("li", {}, "Toque em ", h("b", {}, "Preparar dados"), " e depois em ", h("b", {}, "Baixar arquivo único"), " (ou em ", h("b", {}, "Copiar texto"), ")."),
        h("li", {}, "Na IA que preferir (Gemini, ChatGPT, Claude…), anexe o arquivo ou cole o texto e faça a pergunta. O arquivo já traz sugestões."),
        h("li", {}, "Para gráficos e contas mais confiáveis, use uma IA com análise de dados ou execução de código e envie os CSVs do ", h("b", {}, "pacote .zip"), ".")),
      h("p", { class: "mut" }, "Os arquivos são gerados neste aparelho e nada é enviado a nenhuma IA a partir daqui. Ao enviar, os dados (incluindo nomes de tarefas, livros e assuntos) passam a seguir a política de privacidade do serviço escolhido.")));
}

async function iniciar() {
  try { await chamar("/api/config"); }
  catch (e) {
    if (e.login) return mostrarErro(null); // formulário de senha já está na tela
    mostrarErro(e);
  }
  render();
}

$("recarregar").onclick = () => window.location.reload();
$("sair").onclick = sair;
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
iniciar();
