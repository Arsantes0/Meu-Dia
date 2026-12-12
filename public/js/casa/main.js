// Página Casa (/casa): tarefas domésticas. Usa a mesma base e a mesma API das Tarefas (/api/tarefas/*),
// mostrando só as tarefas do tipo "Doméstica", organizadas por cômodo. Ponto de entrada (módulo).
import { criaApi } from "../lib/api.js";
import { DIAS_CURTO, dias, fmt, hojeBR, somaDias } from "../lib/datas.js";
import { $, campoDataLimpavel, confirmar, detalhes, h } from "../lib/dom.js";
import { concluida as conclusaoM, situacao as situaM, atrasada as atrasadaM, urgencia as urgenciaM, nomeCiclo as nomeCicloM, rotuloRepete as rotuloRepeteM } from "../lib/tarefa-motor.js";
import { erroAtual, mostrarErro } from "../lib/erro.js";
import { plural } from "../lib/formato.js";
import { pendenteHa } from "../lib/resumo.js";
import { primeiraData, proximaDe, rotuloRepete as rotuloRepeteBase } from "../lib/repeticao.js";
import { campoRepete, repeteDoForm, repeteDoRapido, repeteRapido } from "../lib/repeticao-ui.js";
import { encerrarSessao, mostrarFormLogin, tentarEntrar } from "../lib/login.js";
import { campoBusca, passaBusca } from "../lib/busca-tarefa.js";
import { legendaTaxonomia } from "../lib/taxonomia.js";
import { anel } from "../lib/indicadores.js";

// ===== Configuração =====
const R = "/api/tarefas", CACHE = "casa_cache", ULT = "casa_ult_gravacao";
const TIPO = "Doméstica"; // valor da coluna Tipo no Notion que esta página gerencia
const ATRASO_LEVE = 7; // até 7 dias com a data passada = tom neutro; acima = âmbar (nunca vermelho: pendência é informação)
const PRIORIDADES = ["Alta", "Média", "Baixa"], ORDEM_PRIO = { Alta: 0, "Média": 1, Baixa: 2 };
const REPETE = [["Única", ""], ["Diária", "1"], ["Semanal", "7"], ["Quinzenal", "15"], ["Mensal", "30"], ["Trimestral", "90"], ["Semestral", "180"], ["Anual", "365"]];
const NOMES_CICLO = { 1: "diária", 7: "semanal", 15: "quinzenal", 30: "mensal", 90: "trimestral", 180: "semestral", 365: "anual" };
const SUGESTOES = ["Cozinha", "Sala", "Quarto", "Banheiro", "Lavanderia", "Quintal", "Garagem", "Varanda"];
const SEM_COMODO = "Sem cômodo";
const FILTROS_SIT = [["Todas", () => true], ["Pendentes", (t) => atrasada(t)], ["Nunca feitas", (t) => !t.ultima], ["Repetem", (t) => t.ciclo > 0], ["Uma vez só", (t) => !t.ciclo]];

// ===== Estado =====
let D = { hoje: hojeBR(), tarefas: [] }; // só tarefas domésticas
const S = { aba: "hoje", logado: true, temDados: false, pendentes: 0, versao: 0, recarregar: false, msgCarga: "", editId: null, formAtual: null, seq: 0, filtroComodo: "Todos", filtroSit: "Todas", ordemTodas: "urg" };
S.busca = ""; // busca única da página
try { // filtros e ordenação continuam como você deixou neste aparelho
  const fc = localStorage.getItem("casa_filtro_comodo"), fs = localStorage.getItem("casa_filtro_sit"), fo = localStorage.getItem("casa_ordem_todas");
  if (fc) S.filtroComodo = fc; if (fs) S.filtroSit = fs; if (fo) S.ordemTodas = fo;
  const b = sessionStorage.getItem("casa_busca"); if (b) S.busca = b;
} catch {}
const baseTarefas = () => (S.busca ? D.tarefas.filter((t) => passaBusca(t, S.busca)) : D.tarefas);
// estado antes de concluir (para desfazer): agora sobrevive a recargas da página
const ANTERIOR_KEY = "casa_desfazer";
let anterior = new Map();
try { anterior = new Map(JSON.parse(localStorage.getItem(ANTERIOR_KEY) || "[]").map(({ id, v }) => [id, v])); } catch {}
function persistirAnteriores() {
  try { localStorage.setItem(ANTERIOR_KEY, JSON.stringify([...anterior.entries()].slice(-20).map(([id, v]) => ({ id, v })))); } catch {}
}
function guardarAnterior(id, v) { anterior.set(id, v); persistirAnteriores(); }
function removerAnterior(id) { anterior.delete(id); persistirAnteriores(); }
// anúncio para leitores de tela (concluir, desfazer, pular…)
const anunciar = (txt) => {
  const el = $("casa-live"); if (!el) return;
  el.textContent = ""; setTimeout(() => { el.textContent = txt; }, 40);
};
function escreveHash() {
  try {
    const p = new URLSearchParams();
    if (S.aba === "todas") { if (S.filtroComodo !== "Todos") p.set("comodo", S.filtroComodo); if (S.filtroSit !== "Todas") p.set("sit", S.filtroSit); }
    const qs = p.toString();
    history.replaceState(null, "", "#" + S.aba + (qs ? "?" + qs : ""));
  } catch {}
}
const salvarFiltrosCasa = () => { try { localStorage.setItem("casa_filtro_comodo", S.filtroComodo); localStorage.setItem("casa_filtro_sit", S.filtroSit); } catch {} escreveHash(); };
const salvarOrdemCasa = () => { try { localStorage.setItem("casa_ordem_todas", S.ordemTodas); } catch {} };

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const ehCasa = (t) => norm(t.tipo) === norm(TIPO);
const pt = (a, b) => a.localeCompare(b, "pt-BR");
const porId = (id) => D.tarefas.find((t) => t.id === id);
const troca = (id, nova) => { D.tarefas = D.tarefas.map((t) => (t.id === id ? nova : t)); };
const primeiroComodo = (t) => (Array.isArray(t.comodos) && t.comodos.length ? t.comodos[0] : "~~~"); // sem cômodo fica ao fim
const listaComodos = (txt) => String(txt || "").split(",").map((s) => s.trim()).filter(Boolean);

// ===== Cache local (só vale para o mesmo dia) =====
function lerCache() {
  try {
    if (localStorage.getItem("tempo_logado") === "false") return null;
    const c = JSON.parse(localStorage.getItem(CACHE));
    return c && c.hoje === hojeBR() && Array.isArray(c.tarefas) ? c : null;
  } catch { return null; }
}
function salvaCache() {
  if (!S.logado || !S.temDados) return;
  const tarefas = D.tarefas.filter((t) => !String(t.id).startsWith("tmp:")).map(({ pend, ...t }) => t); // tarefa sem confirmação do Notion não é guardada
  try { localStorage.setItem(CACHE, JSON.stringify({ hoje: D.hoje, tarefas })); } catch {}
}
const limpaCache = () => { try { localStorage.removeItem(CACHE); } catch {} };

// ===== API e sincronização =====
const { chamar, gravouHaPouco } = criaApi({ chaveUltimaGravacao: ULT, aoSessaoExpirada: (m) => mostrarLogin(m) });
const post = (sub, corpo) => chamar(R + sub, corpo, "POST");

async function carregar(forcar) {
  const marca = S.versao;
  try {
    const novo = await chamar(R + "/dados" + (forcar === true || gravouHaPouco() ? "?fresco=1" : ""));
    if (!S.logado) return;
    if (S.pendentes) { S.recarregar = true; return; }
    if (marca !== S.versao) return carregar(forcar);
    D = { hoje: novo.hoje, tarefas: novo.tarefas.filter(ehCasa) }; S.temDados = true; salvaCache();
    if (erroAtual() === S.msgCarga) mostrarErro(null);
    render();
  } catch (e) {
    if (e.login) return;
    S.msgCarga = S.temDados ? "Mostrando dados salvos neste aparelho. (" + e.message + ")" : e.message;
    mostrarErro(S.msgCarga);
    if (!S.temDados) $("app").replaceChildren();
    else $("app").replaceChildren(h("p", { class: "vazio" }, "Não consegui montar a lista com os dados guardados aqui. Toque em Atualizar quando estiver conectado para recarregar."));
  }
}
function inicioGravacao() { S.pendentes++; S.versao++; mostrarErro(null); }
function fimGravacao() {
  S.pendentes--; S.versao++;
  salvaCache(); render();
  if (!S.pendentes && S.recarregar && S.logado) { S.recarregar = false; carregar(true); }
}
// Executa uma gravação: `reverter` desfaz a mudança otimista se falhar
async function gravar(oQue, reverter, fn) {
  inicioGravacao(); render();
  try { await fn(); }
  catch (e) {
    reverter();
    if (!e.login) { S.recarregar = true; mostrarErro(`Não foi possível ${oQue}: ${e.message}. A tela foi restaurada; confira antes de tentar de novo.`); }
  } finally { fimGravacao(); }
}
window.addEventListener("beforeunload", (e) => { if (S.pendentes) { e.preventDefault(); e.returnValue = ""; } });

// ===== Login =====
function mostrarLogin(msg) {
  S.logado = false; S.temDados = false; S.editId = null; S.formAtual = null; anterior.clear();
  try { localStorage.removeItem(ANTERIOR_KEY); } catch {}
  D = { hoje: hojeBR(), tarefas: [] };
  limpaCache();
  $("resumo").textContent = "";
  $("nova").reset(); $("nova-caixa").open = false; $("nova-caixa").hidden = true;
  mostrarErro(msg);
  mostrarFormLogin(entrar);
}
async function entrar(ev) {
  const r = await tentarEntrar(ev);
  if (!r) return;
  if (!r.ok) return mostrarLogin(r.erro);
  S.logado = true; mostrarErro(null);
  $("app").replaceChildren(h("p", { class: "vazio" }, "Carregando…"));
  carregar();
}
async function sair() { await encerrarSessao(); mostrarLogin(""); mostrarErro(null); }

// ===== Regras (padrão compartilhado com as Tarefas — ver lib/tarefa-motor.js) =====
const feitaHoje = (t) => t.ultima === D.hoje;
const concluida = (t) => conclusaoM(t, D.hoje);
const situacao = (t) => situaM(t, D.hoje);
const atrasada = (t) => atrasadaM(t, D.hoje);
const nomeCiclo = nomeCicloM;
const rotuloRepete = rotuloRepeteM;
const urgencia = (a, b) => urgenciaM(a, b, D.hoje);
const andamento = (t) => (t.status === "Fazendo" ? 0 : 1);
const porPrio = (a, b) => andamento(a) - andamento(b) || (ORDEM_PRIO[a.prioridade] ?? 3) - (ORDEM_PRIO[b.prioridade] ?? 3) || pt(a.nome, b.nome);
// ordenações disponíveis na aba "Todas" (a padrão é a urgência, igual às outras telas)
const ORDENS_TODAS = {
  urg: (a, b) => urgencia(a, b),
  venc: (a, b) => String(a.venc || "9999-99-99").localeCompare(String(b.venc || "9999-99-99")) || urgencia(a, b),
  prio: (a, b) => (ORDEM_PRIO[a.prioridade] ?? 3) - (ORDEM_PRIO[b.prioridade] ?? 3) || urgencia(a, b),
  nome: (a, b) => pt(a.nome, b.nome),
  comodo: (a, b) => pt(primeiroComodo(a), primeiroComodo(b)) || urgencia(a, b),
  ult: (a, b) => String(b.ultima || "").localeCompare(String(a.ultima || "")) || pt(a.nome, b.nome),
};
const ORDEM_LABELS = [["urg", "Urgência"], ["venc", "Vence antes"], ["prio", "Prioridade"], ["nome", "Nome"], ["comodo", "Cômodo"], ["ult", "Última conclusão"]];
const temFiltroCasa = () => S.filtroComodo !== "Todos" || S.filtroSit !== "Todas" || Boolean(S.busca);
function limparFiltrosCasa() {
  S.filtroComodo = "Todos"; S.filtroSit = "Todas"; S.busca = "";
  try { sessionStorage.setItem("casa_busca", ""); } catch {}
  const inp = document.querySelector(".pg-casa .busca-tarefa input[type=search]"); if (inp) inp.value = "";
  salvarFiltrosCasa(); render();
}
function porComodo(lista) {
  const m = new Map();
  for (const t of lista) for (const c of t.comodos.length ? t.comodos : [SEM_COMODO]) { if (!m.has(c)) m.set(c, []); m.get(c).push(t); }
  return [...m].sort(([a], [b]) => (a === SEM_COMODO) - (b === SEM_COMODO) || pt(a, b));
}
const todosComodos = () => [...new Set([...SUGESTOES, ...D.tarefas.flatMap((t) => t.comodos)])].sort(pt);

// ===== Ações =====
async function concluir(id) {
  const t = porId(id); if (!t || t.pend) return;
  // mesma regra do servidor, aplicada na hora
  const baseRep = t.venc && t.venc > D.hoje ? t.venc : D.hoje;
  const previsto = t.repete ? { ultima: D.hoje, venc: proximaDe(t, baseRep), status: "A fazer" }
    : t.ciclo > 0 ? { ultima: D.hoje, venc: somaDias(D.hoje, t.ciclo), status: "A fazer" } : { ultima: D.hoje, status: "Feito" };
  troca(id, { ...t, ...previsto, pend: true });
  await gravar(`concluir "${t.nome}"`, () => troca(id, t), async () => {
    const r = await post("/concluir", { id });
    guardarAnterior(id, r.anterior); troca(id, r.tarefa);
    anunciar(r.tarefa.status === "Feito" ? `Concluída: ${t.nome}` : `Concluída: ${t.nome} — volta ${fmt(r.tarefa.venc)}`);
  });
}
async function desfazer(id) {
  const t = porId(id), p = anterior.get(id); if (!t || t.pend) return;
  if (!p) return mostrarErro("O desfazer deste item não está disponível. Ajuste a data em Editar.");
  troca(id, { ...t, ...p, pend: true });
  await gravar(`desfazer "${t.nome}"`, () => troca(id, t), async () => {
    await post("/restaurar", { id, ...p });
    troca(id, { ...t, ...p }); removerAnterior(id);
    anunciar(`Desfeita: ${t.nome}`);
  });
}
async function pular(id) {
  const t = porId(id); if (!t || t.pend) return;
  const base = t.venc && t.venc > D.hoje ? t.venc : D.hoje;
  removerAnterior(id);
  const novaData = proximaDe(t, base);
  troca(id, { ...t, venc: novaData, status: "A fazer", pend: true });
  await gravar(`pular "${t.nome}"`, () => troca(id, t), async () => {
    troca(id, (await post("/pular", { id })).tarefa);
    anunciar(`Pulada: ${t.nome} — próxima em ${fmt(novaData)}`);
  });
}
async function criar(ev) {
  ev.preventDefault();
  if (!S.temDados) return;
  const form = ev.target, v = Object.fromEntries(new FormData(form));
  const nome = v.nome.trim(); if (!nome) return;
  if (v.quando === "data" && !v.data) return mostrarErro("Escolha a data de vencimento.");
  const rep = repeteDoRapido(v);
  if (v.ciclo === "sem" && !rep.repete) return mostrarErro("Marque ao menos um dia da semana.");
  let venc = { hoje: D.hoje, amanha: somaDias(D.hoje, 1), sem: "", data: v.data }[v.quando];
  if (!venc && rep.repete) venc = primeiraData(rep.repete, D.hoje); // "sem data" + dias da semana: vence na primeira ocorrência
  const ciclo = rep.ciclo, comodos = [...new Set(listaComodos(v.comodos))];
  const tmp = { id: "tmp:" + ++S.seq, nome, tipo: TIPO, comodos, prioridade: v.prioridade, ciclo, repete: rep.repete, ultima: null, venc: venc || null, status: "A fazer", pend: true };
  D.tarefas.push(tmp);
  form.elements.nome.value = "";
  await gravar(`criar "${nome}"`, () => {
    D.tarefas = D.tarefas.filter((t) => t.id !== tmp.id);
    if (!form.elements.nome.value) form.elements.nome.value = nome;
  }, async () => {
    const r = await post("/criar", { nome, tipo: TIPO, comodos, prioridade: v.prioridade, ...(rep.repete ? { repete: rep.repete } : { ciclo: ciclo || undefined }), venc: venc || undefined });
    troca(tmp.id, r.tarefa);
    anunciar(`Criada: ${nome}`);
  });
}
async function excluir(id) {
  const t = porId(id); if (!t) return;
  const ant = D.tarefas;
  fecharEdicao(); D.tarefas = D.tarefas.filter((x) => x.id !== id);
  await gravar(`excluir "${t.nome}"`, () => { D.tarefas = ant; }, async () => { await post("/excluir", { id }); anunciar(`Excluída: ${t.nome}`); });
}

// ===== Edição =====
const fecharEdicao = () => { S.editId = null; S.formAtual = null; };
const abrirEdicao = (id) => { fecharEdicao(); S.editId = id; render(); };
const campo = (rot, el) => h("label", {}, rot, el);
const valoresDo = (f) => {
  const v = new FormData(f);
  return { nome: v.get("nome").trim(), comodos: listaComodos(v.get("comodos")), prioridade: v.get("prioridade"), ...repeteDoForm(v), venc: v.get("venc") || null, ultima: v.get("ultima") || null };
};
// Sugestões de cômodos: tocar liga ou desliga o nome no campo de texto
function chipsComodos(input, caixa = h("div", { class: "chips mini", role: "group", "aria-label": "Cômodos sugeridos" })) {
  caixa.replaceChildren();
  const marca = () => { const sel = listaComodos(input.value); [...caixa.children].forEach((b) => b.setAttribute("aria-pressed", String(sel.includes(b.textContent)))); };
  for (const c of todosComodos()) caixa.append(h("button", { type: "button", class: "chip", onclick: () => {
    const sel = listaComodos(input.value);
    input.value = (sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c]).join(", ");
    marca();
  } }, c));
  input.oninput = marca; // substitui o anterior: não acumula ouvintes a cada redesenho
  marca();
  return caixa;
}
function formEditar(t) {
  if (S.formAtual?.dataset.id === t.id) return S.formAtual;
  const comodos = h("input", { name: "comodos", value: t.comodos.join(", "), maxlength: 120, placeholder: "Separe por vírgula" });
  const f = h("form", { class: "item editar", "data-id": t.id },
    h("div", { class: "linha" }, campo("Tarefa", h("input", { name: "nome", value: t.nome, required: true, maxlength: 200 }))),
    h("div", { class: "linha" }, campo("Cômodos", comodos)),
    chipsComodos(comodos),
    h("div", { class: "linha" },
      campo("Prioridade", h("select", { name: "prioridade" }, [h("option", { value: "" }, "—"), ...PRIORIDADES.map((p) => h("option", { value: p, selected: p === t.prioridade ? "" : false }, p))])),
      ),
    campoRepete(t),
    h("div", { class: "linha" },
      campo("Vencimento", campoDataLimpavel({ name: "venc", value: t.venc || "" })),
      campo("Última conclusão", campoDataLimpavel({ name: "ultima", value: t.ultima || "", max: D.hoje }))),
    h("div", { class: "linha" },
      h("button", { class: "btn" }, "Salvar"),
      h("button", { type: "button", class: "btn sec", onclick: () => { fecharEdicao(); render(); } }, "Cancelar"),
      h("button", { type: "button", class: "btn perigo", onclick: (e) => { e.currentTarget.dataset.txt = "Confirmar exclusão?"; confirmar(e.currentTarget, () => excluir(t.id)); } }, "Excluir")));
  const inicial = valoresDo(f);
  f.addEventListener("submit", (e) => salvarEdicao(e, t.id, inicial));
  S.formAtual = f;
  return f;
}
async function salvarEdicao(ev, id, inicial) {
  ev.preventDefault();
  const form = ev.target, atual = valoresDo(form);
  // envia só o que mudou, para não sobrescrever mudanças feitas em outro aparelho
  const mudou = Object.fromEntries(Object.entries(atual).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(inicial[k])));
  if (!Object.keys(mudou).length) { fecharEdicao(); return render(); }
  const botoes = form.querySelectorAll("button");
  botoes.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    const r = await post("/editar", { id, ...mudou });
    troca(id, r.tarefa); removerAnterior(id); if (S.editId === id) fecharEdicao();
    anunciar(`Salva: ${atual.nome}`);
  } catch (e) { botoes.forEach((b) => (b.disabled = false)); if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}

// ===== Itens =====
function btnPular(t) {
  if (!(t.ciclo > 0) || concluida(t)) return null;
  return h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Pular: " + t.nome,
    title: "Pula até o próximo vencimento sem registrar como feita",
    onclick: (e) => { e.currentTarget.dataset.txt = "Confirmar?"; confirmar(e.currentTarget, () => pular(t.id)); } }, "Pular");
}
function prazoTxt(t) {
  if (concluida(t)) return null;
  if (!t.venc) return h("span", {}, "sem data");
  const r = dias(D.hoje, t.venc);
  return r < 0 ? h("span", { class: "prazo atraso cnt" }, `${pendenteHa(-r)} (${fmt(t.venc)})`)
    : r === 0 ? h("span", { class: "prazo hoje" }, "vence hoje") : h("span", {}, "vence " + fmt(t.venc));
}
// regua = mostra a barra do ciclo (telas Cômodos e Todas); mostraComodos = lista os cômodos na linha de detalhes
function item(t, { regua = false, mostraComodos = true } = {}) {
  if (S.editId === t.id) return formEditar(t);
  const feito = concluida(t), antiga = t.status === "Feito" && !feitaHoje(t), fazendo = !feito && t.status === "Fazendo", s = situacao(t);
  const cls = { Alta: "alta", "Média": "media", Baixa: "baixa" }[t.prioridade];
  const detalhe = [];
  const prazo = prazoTxt(t);
  if (prazo) detalhe.push(prazo);
  else if (feito && (t.ciclo > 0 || Boolean(t.repete)) && t.venc) detalhe.push(h("span", {}, "volta " + fmt(t.venc)));
  if (regua && t.ciclo) detalhe.push(t.ultima ? `feita há ${plural(dias(t.ultima, D.hoje), "dia", "dias")}` : "nunca feita");
  if (mostraComodos && t.comodos.length) detalhe.push(t.comodos.join(" · "));
  if (t.pend) detalhe.push("salvando…");
  const linhaDetalhe = detalhe.flatMap((d, i) => (i ? [" · ", d] : [d]));
  return h("div", { class: "item " + (regua && !feito ? s.cls : "") + (feito ? " feito" : "") + (fazendo ? " fazendo" : "") + (t.pend ? " pend" : "") },
    h("button", { class: "check", disabled: antiga || t.pend ? "" : false, "aria-label": (feito ? "Desfazer: " : "Concluir: ") + t.nome, onclick: () => (feito ? desfazer(t.id) : concluir(t.id)) }, feito ? "✓" : ""),
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, t.nome),
      h("div", { class: "meta" },
        fazendo ? [h("span", { class: "pill andamento" }, "Em andamento"), " "] : null,
        h("span", { class: "pill tipo" }, t.ciclo ? "↻ " + rotuloRepete(t) : "Uma vez só"), " ",
        t.prioridade ? h("span", { class: "pill " + cls }, t.prioridade) : null,
        regua && !feito ? [" ", h("span", { class: "sit" }, s.texto)] : null),
      linhaDetalhe.length ? h("div", { class: "meta" }, linhaDetalhe) : null,
      regua && t.ciclo && !feito ? h("div", { class: "regua", "aria-hidden": "true" }, h("i", { "data-w": s.pct })) : null),
    h("div", { class: "acoes" }, btnPular(t), h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Editar: " + t.nome, onclick: () => abrirEdicao(t.id) }, "Editar")));
}

// ===== Telas =====
function telaHoje() {
  const abertas = baseTarefas().filter((t) => !concluida(t));
  const porVenc = (a, b) => a.venc.localeCompare(b.venc) || porPrio(a, b);
  const atrasadas = abertas.filter((t) => t.venc && t.venc < D.hoje).sort(porVenc);
  const hoje = abertas.filter((t) => t.venc === D.hoje).sort(porPrio);
  const feitas = baseTarefas().filter(feitaHoje).sort((a, b) => pt(a.nome, b.nome));
  const em7 = somaDias(D.hoje, 7);
  const semana = abertas.filter((t) => t.venc && t.venc > D.hoje && t.venc <= em7).sort(porVenc);
  const depois = abertas.filter((t) => t.venc && t.venc > em7).sort(porVenc);
  const semData = abertas.filter((t) => !t.venc).sort(porPrio);
  const total = hoje.length + feitas.length;
  $("resumo").textContent = (total ? `${feitas.length} de ${total} tarefas de hoje concluídas` : "Nenhuma tarefa doméstica para hoje.") + (atrasadas.length ? ` · ${plural(atrasadas.length, "pendente", "pendentes")}` : "");

  const bloco = (titulo, lista) => (lista.length ? [h("h2", {}, titulo, h("small", {}, lista.length)), ...lista.map((t) => item(t))] : []);
  const recolhido = (chave, titulo, lista) => (lista.length ? [detalhes(chave, `${titulo} (${lista.length})`, lista.map((t) => item(t)), lista.some((t) => t.id === S.editId))] : []);
  // Próximos 7 dias agrupados por dia da semana: com os rótulos fica fácil bater o olho na agenda
  const cabDia = (data) => {
    const d = new Date(data + "T00:00:00Z");
    return h("div", { class: "sub-dia mut" }, `${DIAS_CURTO[d.getUTCDay()]}, ${fmt(data)}`);
  };
  const gruposSemana = [];
  const porDataSemana = new Map();
  for (const t of semana) { if (!porDataSemana.has(t.venc)) porDataSemana.set(t.venc, []); porDataSemana.get(t.venc).push(t); }
  for (const [data, grupo] of [...porDataSemana].sort(([a], [b]) => a.localeCompare(b))) gruposSemana.push(cabDia(data), ...grupo.map((t) => item(t)));
  const semanaBloco = semana.length ? [detalhes("h:semana", `Próximos 7 dias (${semana.length})`, gruposSemana, semana.some((t) => t.id === S.editId))] : [];
  // Concluídas enche rápido num dia cheio: recolhe quando passa de seis
  const feitasBloco = feitas.length > 6
    ? [detalhes("h:feitas", `Concluídas hoje (${feitas.length})`, feitas.map((t) => item(t)), feitas.some((t) => t.id === S.editId))]
    : bloco("Concluídas hoje", feitas);
  const vazio = !D.tarefas.length ? [h("p", { class: "vazio" }, "Nenhuma tarefa doméstica ainda. Use “＋ Nova tarefa doméstica” acima. Tarefas já cadastradas no Notion com Tipo “" + TIPO + "” aparecem aqui sozinhas.")] : [];
  return [...bloco("Pendentes", atrasadas), ...bloco("Vence hoje", hoje), ...feitasBloco,
    ...semanaBloco, ...recolhido("h:depois", "Mais adiante", depois), ...recolhido("h:sem", "Sem data", semData), ...vazio];
}

function telaComodos() {
  const ativas = baseTarefas().filter((t) => t.status !== "Feito");
  const grupos = porComodo(ativas);
  const nAtr = ativas.filter(atrasada).length;
  $("resumo").textContent = ativas.length ? `${plural(grupos.length, "cômodo", "cômodos")} · ${plural(ativas.length, "tarefa", "tarefas")} · ${nAtr ? plural(nAtr, "pendente", "pendentes") : "nenhuma pendente"}` : "Nenhuma tarefa doméstica.";
  if (!grupos.length) return [h("p", { class: "vazio" }, "Cadastre tarefas com cômodos para ver o painel por cômodo.")];
  return grupos.map(([nome, lista]) => {
    const atr = lista.filter(atrasada).length, comData = lista.filter((t) => t.venc), ok = comData.filter((t) => !atrasada(t)).length;
    const pct = comData.length ? Math.round((ok / comData.length) * 100) : null;
    const feitasSem = lista.filter((t) => t.ultima && t.ultima >= somaDias(D.hoje, -6)).length;
    const titulo = `${nome} (${lista.length})` + (atr ? ` · ${plural(atr, "pendente", "pendentes")}` : "");
    const mutTopo = (atr ? plural(atr, "pendente", "pendentes") : "nenhuma pendente") + (feitasSem ? ` · ${plural(feitasSem, "concluída", "concluídas")} na última semana` : "");
    const topo = pct == null && !feitasSem ? null : h("div", { class: "comodo-top" },
      pct != null ? anel(pct, atr === 0, `${pct}% das tarefas deste cômodo em dia`) : null,
      h("div", { class: "mut" }, mutTopo));
    const itens = lista.sort(urgencia).map((t) => item(t, { regua: true, mostraComodos: false }));
    return detalhes("c:" + nome, titulo, topo ? [topo, ...itens] : itens, atr > 0 || lista.some((t) => t.id === S.editId));
  });
}

function telaTodas() {
  const ativas = baseTarefas().filter((t) => t.status !== "Feito");
  const comodos = ["Todos", ...porComodo(ativas).map(([n]) => n)];
  if (!comodos.includes(S.filtroComodo)) S.filtroComodo = "Todos";
  const doComodo = ativas.filter((t) => S.filtroComodo === "Todos" || (t.comodos.length ? t.comodos : [SEM_COMODO]).includes(S.filtroComodo));
  const filtroSit = FILTROS_SIT.find(([n]) => n === S.filtroSit)[1];
  const lista = doComodo.filter((t) => filtroSit(t) || t.id === S.editId).sort(ORDENS_TODAS[S.ordemTodas] || urgencia);
  const feitas = baseTarefas().filter((t) => t.status === "Feito").sort((a, b) => (b.ultima || "").localeCompare(a.ultima || ""));
  const nAtr = ativas.filter(atrasada).length, nNunca = ativas.filter((t) => t.ciclo && !t.ultima).length;
  $("resumo").textContent = `${plural(ativas.length, "tarefa", "tarefas")} · ${nAtr ? plural(nAtr, "pendente", "pendentes") : "nenhuma pendente"}` + (nNunca ? ` · ${nNunca} nunca feitas` : "");
  const chips = (rotulo, opcoes, atual, escolher) => [h("div", { class: "filtro" }, rotulo),
    h("div", { class: "chips", role: "group", "aria-label": rotulo }, opcoes.map(([valor, texto]) => h("button", { class: "chip", "aria-pressed": String(valor === atual), onclick: () => { escolher(valor); render(); } }, texto)))];
  const comLimpeza = temFiltroCasa()
    ? [h("div", { class: "chips" },
        h("button", { type: "button", class: "chip", onclick: limparFiltrosCasa }, "✕ Limpar filtros"))]
    : [];
  return [
    legendaTaxonomia(),
    ...chips("Cômodo", comodos.map((x) => [x, x]), S.filtroComodo, (v) => { S.filtroComodo = v; salvarFiltrosCasa(); }),
    ...chips("Situação", FILTROS_SIT.map(([n, f]) => [n, `${n} (${doComodo.filter(f).length})`]), S.filtroSit, (v) => { S.filtroSit = v; salvarFiltrosCasa(); }),
    h("div", { class: "filtro" }, "Ordenar por"),
    h("div", { class: "chips" },
      h("select", { class: "ordem", "aria-label": "Ordenar tarefas", onchange: (e) => { S.ordemTodas = e.target.value; salvarOrdemCasa(); render(); } },
        ORDEM_LABELS.map(([v, n]) => h("option", { value: v, selected: v === S.ordemTodas ? "" : false }, n)))),
    ...comLimpeza,
    ...(lista.length ? lista.map((t) => item(t, { regua: true })) : [h("p", { class: "vazio" }, "Nenhuma tarefa com esses filtros.")]),
    ...(feitas.length ? [detalhes("t:feitas", `Concluídas (${feitas.length})`, feitas.map((t) => item(t)), feitas.some((t) => t.id === S.editId))] : []),
  ];
}

// ===== Desenho =====
const TELAS = { hoje: telaHoje, comodos: telaComodos, todas: telaTodas };
let assinaturaChips = null;
function atualizaFormNova() {
  const f = $("nova").elements;
  f.data.hidden = f.quando.value !== "data";
  const assin = todosComodos().join("|");
  if (assin !== assinaturaChips) { assinaturaChips = assin; chipsComodos(f.comodos, $("nova-chips")); }
}
// Prévia do primeiro vencimento no formulário "Nova tarefa doméstica"
function atualizaPrevNova() {
  const out = $("nova-prev"); if (!out) return;
  const f = $("nova").elements, q = f.quando.value;
  const rep = repeteDoRapido(Object.fromEntries(new FormData(f)));
  if (q === "sem") {
    out.textContent = rep.repete ? "Primeira vez: " + fmt(primeiraData(rep.repete, D.hoje)) + " — vence na primeira data marcada." : "Sem data: fica fora das listas até você definir um vencimento em Editar.";
    return;
  }
  const data = q === "amanha" ? somaDias(D.hoje, 1) : q === "data" ? (f.data.value || "") : D.hoje;
  if (!data) { out.textContent = "Escolha a data do primeiro vencimento."; return; }
  const wd = DIAS_CURTO[new Date(data + "T00:00:00Z").getUTCDay()];
  const extra = rep.repete ? " · repetição conforme os dias marcados." : rep.ciclo ? ` · repete a cada ${rep.ciclo} dia(s).` : "";
  out.textContent = `Começa ${wd}, ${fmt(data)}${extra}`;
}
function render() {
  if (!S.logado || !S.temDados) return;
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  let cnts = null;
  try { // contadores das abas não podem travar o desenho da página
    const abertasN = D.tarefas.filter((t) => !concluida(t));
    cnts = {
      hoje: abertasN.filter((t) => t.venc && t.venc <= D.hoje).length,
      comodos: new Set(abertasN.flatMap((t) => ((Array.isArray(t.comodos) && t.comodos.length) ? t.comodos : [SEM_COMODO]))).size,
      todas: abertasN.length,
    };
  } catch {}
  for (const a of Object.keys(TELAS)) {
    const b = $("t-" + a);
    b.setAttribute("aria-selected", String(S.aba === a));
    const rot = a === "hoje" ? "Hoje" : a === "comodos" ? "Cômodos" : "Todas";
    const n = cnts ? cnts[a] : 0;
    b.textContent = n ? `${rot} (${n})` : rot;
  }
  $("nova-caixa").hidden = false;
  atualizaFormNova();
  $("app").replaceChildren(...TELAS[S.aba]().flat(Infinity).filter(Boolean));
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}
const irAba = (a) => { S.aba = a; escreveHash(); fecharEdicao(); render(); };

const buscaBox = campoBusca({ valor: S.busca, onInput: (v) => { S.busca = v; try { sessionStorage.setItem("casa_busca", v); } catch {} render(); } });
document.querySelector(".pg-casa header").after(buscaBox);

// ===== Eventos e inicialização =====
for (const a of Object.keys(TELAS)) $("t-" + a).onclick = () => irAba(a);
$("recarregar").onclick = () => { if (!S.logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
$("nova").addEventListener("submit", criar);
$("nova").elements.quando.addEventListener("change", () => { $("nova").elements.data.hidden = $("nova").elements.quando.value !== "data"; });
$("nova").elements.ciclo.replaceChildren(...REPETE.map(([n, v]) => h("option", { value: v }, n)));
repeteRapido($("nova").elements.ciclo); // acrescenta "Dias da semana…"
try { // prévia do primeiro vencimento — nunca pode travar o início da página
  $("nova").addEventListener("change", atualizaPrevNova);
  $("nova").addEventListener("input", atualizaPrevNova);
  atualizaPrevNova();
} catch {}
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.logado) carregar(); });
setInterval(() => { if (S.logado && S.temDados && D.hoje !== hojeBR()) carregar(true); }, 60000); // virou o dia com a página aberta
{
  // #aba?comodo=X&sit=Y (link compartilhável) ou apenas #aba
  const bruto = String(location.hash || "").replace(/^#/, "");
  const [tab, qs] = bruto.split("?");
  if (Object.keys(TELAS).includes(tab)) S.aba = tab;
  if (qs) {
    const p = new URLSearchParams(qs);
    if (p.has("comodo")) S.filtroComodo = p.get("comodo");
    if (p.has("sit")) S.filtroSit = p.get("sit");
  }
}
const guardado = lerCache();
if (guardado) {
  D = guardado; S.temDados = true;
  try { render(); } // mesmo que o desenho falhe, a página não fica presa: tenta de novo pelos dados da conta
  catch { mostrarErro("Não consegui montar a lista salva aqui no aparelho. Vou buscar seus dados novamente."); }
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar();
