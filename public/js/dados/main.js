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
const S = { areas: { tempo: true, leitura: true, estudo: true, tarefas: true, pedal: true }, periodo: 0, ocupado: false, pronto: null };
const IMP = { plano: null, rodando: false };
let ultimoRelatorio = "";

// ----- persistência: áreas/período sobrevivem à recarga e cabem numa URL compartilhável -----
const LS_AREAS = "dados_areas", LS_PERIODO = "dados_periodo";
function salvarEstado() {
  try {
    const ativos = AREAS.map(([k]) => k).filter((k) => S.areas[k]);
    localStorage.setItem(LS_AREAS, ativos.join(","));
    localStorage.setItem(LS_PERIODO, String(S.periodo));
    history.replaceState(null, "", "#areas=" + encodeURIComponent(ativos.join("-")) + "&periodo=" + S.periodo);
  } catch { /* fora do navegador ou restrito */ }
}
function restaurarEstado() {
  let areas = null, periodo = null;
  try {
    const h = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
    const ha = h.get("areas"); if (ha) areas = decodeURIComponent(ha).split("-").filter(Boolean);
    const hp = h.get("periodo"); if (hp !== null && hp !== "" && !isNaN(Number(hp))) periodo = Number(hp);
    if (areas === null) { const la = localStorage.getItem(LS_AREAS); if (la !== null) areas = la.split(",").filter(Boolean); }
    if (periodo === null) { const lp = localStorage.getItem(LS_PERIODO); if (lp !== null && !isNaN(Number(lp))) periodo = Number(lp); }
  } catch { /* ignora */ }
  if (areas) { for (const [k] of AREAS) S.areas[k] = areas.includes(k); }
  if (periodo !== null) S.periodo = periodo;
}

// ----- área ao vivo discreta: só serve para leitores de tela anunciarem eventos -----
let _av = null;
function areaViva() {
  if (_av && _av.isConnected) return _av;
  _av = document.createElement("div");
  _av.setAttribute("role", "status");
  _av.setAttribute("aria-live", "polite");
  _av.style.cssText = "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;";
  document.body.appendChild(_av);
  return _av;
}
const anunciar = (t) => { if (!t) return; const el = areaViva(); el.textContent = ""; setTimeout(() => { el.textContent = t; }, 80); };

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
function baixarJson() {
  baixar(new Blob([JSON.stringify(S.pronto.jsonCompleto, null, 1)], { type: "application/json;charset=utf-8" }), nomeBase() + "-completos.json");
  aviso("JSON completo baixado — é o mesmo arquivo que vai dentro do pacote (.zip).");
}
async function copiar() {
  try { await navigator.clipboard.writeText(S.pronto.tudoEmUm); aviso("Texto copiado. Cole na conversa com a IA."); }
  catch { aviso("Não foi possível copiar neste navegador. Use \"Baixar arquivo único\"."); }
}
async function compartilhar() {
  let f = new File([S.pronto.tudoEmUm], nomeBase() + ".md", { type: "text/markdown" });
  try {
    if (typeof navigator.canShare === "function" && !navigator.canShare({ files: [f] }))
      f = new File([S.pronto.tudoEmUm], nomeBase() + ".txt", { type: "text/plain" });
    await navigator.share({ files: [f], title: "Meus dados — Meu Dia" });
  } catch (e) {
    if (e && e.name === "AbortError") return; // o usuário cancelou no painel do sistema
    // Navegador recusou (permissão/suporte): cai na rota garantida, sem mensagem técnica crua
    baixar(new Blob([S.pronto.tudoEmUm], { type: "text/markdown;charset=utf-8" }), nomeBase() + ".md");
    aviso("O compartilhamento não funcionou aqui — baixei “" + nomeBase() + ".md” para você anexar na conversa.");
    anunciar("Compartilhamento indisponível neste navegador: o arquivo único foi baixado como alternativa.");
  }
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
  avisoPrep("Preparando seus dados — isso costuma levar poucos segundos.");
  try {
    const areas = { ...S.areas }, hoje = hojeBR();
    const { dados, avisos } = await coletar(chamar, areas, (t) => avisoPrep(t));
    let metaEstudoLocal = null;
    try { metaEstudoLocal = Number(localStorage.getItem("estudo_meta")) || null; } catch {}
    const r = montar(dados, { hoje, desde: S.periodo ? somaDias(hoje, -S.periodo) : null, areas, geradoEm: new Date().toISOString(), avisos, metaEstudoLocal });
    if (!r.tabelas.length) {
      const msg = (r.avisos.length ? r.avisos.join(" ") + " " : "") + "Nenhum registro encontrado neste recorte — tente um período maior ou marque outras áreas.";
      avisoPrep(msg);
      mostrarErro(msg);
    }
    else {
      S.pronto = { ...r, hoje }; avisoPrep("");
      anunciar("Dados prontos: " + r.resumo.length + " tabela(s) montada(s). Você pode baixar ou copiar agora.");
    }
  } catch (e) {
    if (!e.login) {
      const bruto = String((e && e.message) || e || "");
      const msg = /aborted|timeout|network|fetch|load failed|ERR_/i.test(bruto)
        ? "A conexão falhou antes de concluir. Confira sua internet e toque em Preparar dados de novo."
        : "Não foi possível preparar seus dados desta vez: " + bruto.slice(0, 160);
      mostrarErro(msg);
      avisoPrep("Algo impediu o preparo. Tente novamente; se o problema persistir, recarregue esta página.");
      anunciar(msg);
    }
  }
  finally { S.ocupado = false; btn.disabled = false; btn.textContent = "Preparar dados"; desenhaResultado(); }
}

function limpar() { S.pronto = null; desenhaResultado(); avisoPrep(""); }

// ----- importação / restauração -----
const AREA_NOMES = { tarefas: "Tarefas e Casa", tempo: "Tempo", leitura: "Leitura", estudo: "Estudo", pedal: "Pedal" };

function cardImportacao() {
  return h("div", { class: "card" },
    h("h2", {}, "Importar ou restaurar"),
    h("p", { class: "mut" }, "Restaura os dados dos próprios arquivos exportados daqui. Caminho completo: baixe o “", h("b", {}, "Planilhas (.zip)"), "” e use dentro dele o ", h("b", {}, "dados-completos.json"), " (restaura tudo). Também aceita um CSV de uma tabela só. O que já existe é pulado; nada é alterado nem apagado."),
    h("div", { class: "zona-solta", ondragover: (ev) => { ev.preventDefault(); ev.currentTarget.classList.add("arrastando"); }, ondragleave: (ev) => { ev.currentTarget.classList.remove("arrastando"); }, ondrop: (ev) => { ev.preventDefault(); ev.currentTarget.classList.remove("arrastando"); const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0]; if (f) processarArquivo(f); } },
      h("span", { class: "mut" }, "Arraste o arquivo para cá ou use o botão abaixo"),
      h("input", { type: "file", id: "imp-arquivo", accept: ".json,.csv,application/json,text/csv", hidden: "", onchange: escolherArquivo }),
    ),
    h("div", { class: "acoes" },
      h("button", { class: "btn sec", type: "button", onclick: () => { const el = $("imp-arquivo"); if (el) el.click(); } }, "Escolher arquivo…"),
      h("button", { class: "btn", type: "button", id: "imp-executar", hidden: "", onclick: importarAgora }, "Importar"),
      h("button", { class: "btn sec", type: "button", id: "imp-copiar", hidden: "", onclick: copiarRelatorio }, "Copiar relatório")),
    h("p", { class: "mut", id: "imp-msg", role: "status", "aria-live": "polite" }),
    h("pre", { class: "log", id: "imp-log", hidden: "" }));
}

async function escolherArquivo(ev) {
  const f = ev.target.files && ev.target.files[0];
  if (f) await processarArquivo(f);
}
async function processarArquivo(f) {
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
    anunciar("Arquivo lido: " + contagens + ". Toque em Importar para criar o que falta.");
    const execBtn = $("imp-executar"); execBtn.hidden = false; execBtn.disabled = false;
    const cpBtn = $("imp-copiar"); if (cpBtn) cpBtn.hidden = true;
    const logEl = $("imp-log"); logEl.hidden = true; logEl.textContent = "";
    ultimoRelatorio = "";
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
    const cabecalho = partes + (r.interrompidaPor ? ("\n⚠️ Interrompida (" + (r.interrompidaPor === "sessao" ? "sessão expirada" : "muitos erros seguidos") + "). Rode de novo depois — o que já foi criado será pulado.") : "");
    logEl.textContent = (cabecalho + "\n\n" + r.detalhes.join("\n")).slice(-6000);
    ultimoRelatorio = cabecalho + "\n\n" + r.detalhes.join("\n");
    if (r.totalCriadas) mostrarErro(null);
    const msg = $("imp-msg");
    if (r.interrompidaPor) {
      msg.textContent = "Importação interrompida. Confirme seu login, se for o caso, e rode de novo: o que já foi criado será pulado.";
      anunciar(msg.textContent);
    } else {
      msg.textContent = r.totalCriadas ? "Importação concluída. Recarregue esta página para ver os dados novos." : "Nada para importar: todos os registros já existem.";
      anunciar(msg.textContent);
    }
  } catch (e) {
    if (!e.login) { mostrarErro(e); logEl.textContent = (logEl.textContent + "\nErro: " + e.message).slice(-4000); anunciar("A importação parou com um erro: " + e.message); }
  } finally {
    IMP.rodando = false; btn.disabled = false; btn.textContent = "Importar";
    const cpBtn = $("imp-copiar"); if (cpBtn) cpBtn.hidden = !ultimoRelatorio;
  }
}

// Copia o último relatório de importação (parte consolidada + detalhes)
async function copiarRelatorio() {
  const m = $("imp-msg");
  try {
    await navigator.clipboard.writeText(ultimoRelatorio);
    if (m) m.textContent = "Relatório copiado. Cole na conversa com a IA para conferência.";
    anunciar("Relatório copiado para a área de transferência.");
  }
  catch { if (m) m.textContent = "Não foi possível copiar neste navegador."; }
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
    h("p", { class: "mut" }, "No pacote “Planilhas (.zip)” vão também o configuracao.json e o dados-completos.json (as mesmas tabelas em JSON)."),
    h("div", { class: "acoes" },
      h("button", { class: "btn", type: "button", onclick: baixarMd }, "⬇ Baixar arquivo único (.md)"),
      h("button", { class: "btn sec", type: "button", onclick: copiar }, "Copiar texto"),
      h("button", { class: "btn sec", type: "button", onclick: baixarJson }, "⬇ JSON completo"),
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
          h("input", { type: "checkbox", checked: S.areas[k] ? "" : false, onchange: (e) => { S.areas[k] = e.target.checked; salvarEstado(); limpar(); } }), nome))),
      h("label", { class: "campo" }, h("span", { class: "mut" }, "Período dos registros de tempo, leitura, estudo e pedal"),
        h("select", { onchange: (e) => { S.periodo = Number(e.target.value); salvarEstado(); limpar(); } },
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
  restaurarEstado();
  render();
}

$("recarregar").onclick = () => window.location.reload();
$("sair").onclick = sair;
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
iniciar();
