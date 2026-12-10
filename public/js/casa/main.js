// Página Casa (/casa): tarefas domésticas. Usa a mesma base e a mesma API das Tarefas (/api/tarefas/*),
// mostrando só as tarefas do tipo "Doméstica", organizadas por cômodo. Ponto de entrada (módulo).
import { criaApi } from "../lib/api.js";
import { dias, fmt, hojeBR, somaDias } from "../lib/datas.js";
import { $, campoDataLimpavel, confirmar, detalhes, h } from "../lib/dom.js";
import { erroAtual, mostrarErro } from "../lib/erro.js";
import { plural } from "../lib/formato.js";
import { pendenteHa } from "../lib/resumo.js";
import { primeiraData, proximaDe, rotuloRepete as rotuloRepeteBase } from "../lib/repeticao.js";
import { campoRepete, repeteDoForm, repeteDoRapido, repeteRapido } from "../lib/repeticao-ui.js";
import { encerrarSessao, mostrarFormLogin, tentarEntrar } from "../lib/login.js";
import { campoBusca, passaBusca } from "../lib/busca-tarefa.js";
import { legendaTaxonomia } from "../lib/taxonomia.js";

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
const S = { aba: "hoje", logado: true, temDados: false, pendentes: 0, versao: 0, recarregar: false, msgCarga: "", editId: null, formAtual: null, seq: 0, filtroComodo: "Todos", filtroSit: "Todas" };
S.busca = ""; // busca única da página
const baseTarefas = () => (S.busca ? D.tarefas.filter((t) => passaBusca(t, S.busca)) : D.tarefas);
const anterior = new Map(); // estado antes de concluir (para desfazer nesta sessão)

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const ehCasa = (t) => norm(t.tipo) === norm(TIPO);
const pt = (a, b) => a.localeCompare(b, "pt-BR");
const porId = (id) => D.tarefas.find((t) => t.id === id);
const troca = (id, nova) => { D.tarefas = D.tarefas.map((t) => (t.id === id ? nova : t)); };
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

// ===== Regras =====
const feitaHoje = (t) => t.ultima === D.hoje;
const concluida = (t) => feitaHoje(t) || t.status === "Feito";
function situacao(t) {
  if (t.status === "Feito") return { cls: "m-ok", texto: "Feita", restantes: null, pct: 100 };
  if (!t.venc) return { cls: "m-none", texto: "Sem data", restantes: null, pct: 0 };
  const restantes = dias(D.hoje, t.venc), passados = t.ultima ? dias(t.ultima, D.hoje) : null;
  const pct = t.ciclo && passados != null ? Math.min(100, Math.max(4, Math.round((passados / t.ciclo) * 100))) : restantes < 0 ? 100 : 4;
  if (restantes >= 0) return { cls: "m-ok", texto: "Em dia", restantes, pct };
  const leve = -restantes <= ATRASO_LEVE;
  return { cls: leve ? "m-warn" : "m-bad", texto: leve ? "Pendente" : "Pendente há mais tempo", restantes, pct: 100 };
}
const atrasada = (t) => t.status !== "Feito" && ["m-warn", "m-bad"].includes(situacao(t).cls);
const nomeCiclo = (c) => NOMES_CICLO[c] || `a cada ${c} dias`;
const rotuloRepete = (t) => rotuloRepeteBase(t, nomeCiclo);
const urgencia = (a, b) => (situacao(a).restantes ?? 1e9) - (situacao(b).restantes ?? 1e9) || (ORDEM_PRIO[a.prioridade] ?? 3) - (ORDEM_PRIO[b.prioridade] ?? 3);
const andamento = (t) => (t.status === "Fazendo" ? 0 : 1);
const porPrio = (a, b) => andamento(a) - andamento(b) || (ORDEM_PRIO[a.prioridade] ?? 3) - (ORDEM_PRIO[b.prioridade] ?? 3) || pt(a.nome, b.nome);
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
    anterior.set(id, r.anterior); troca(id, r.tarefa);
  });
}
async function desfazer(id) {
  const t = porId(id), p = anterior.get(id); if (!t || t.pend) return;
  if (!p) return mostrarErro("O desfazer só funciona até recarregar a página. Corrija a data em Editar.");
  troca(id, { ...t, ...p, pend: true });
  await gravar(`desfazer "${t.nome}"`, () => troca(id, t), async () => {
    await post("/restaurar", { id, ...p });
    troca(id, { ...t, ...p }); anterior.delete(id);
  });
}
async function pular(id) {
  const t = porId(id); if (!t || t.pend) return;
  const base = t.venc && t.venc > D.hoje ? t.venc : D.hoje;
  anterior.delete(id);
  troca(id, { ...t, venc: proximaDe(t, base), status: "A fazer", pend: true });
  await gravar(`pular "${t.nome}"`, () => troca(id, t), async () => { troca(id, (await post("/pular", { id })).tarefa); });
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
  });
}
async function excluir(id) {
  const t = porId(id); if (!t) return;
  const ant = D.tarefas;
  fecharEdicao(); D.tarefas = D.tarefas.filter((x) => x.id !== id);
  await gravar(`excluir "${t.nome}"`, () => { D.tarefas = ant; }, async () => { await post("/excluir", { id }); });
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
    troca(id, r.tarefa); anterior.delete(id); if (S.editId === id) fecharEdicao();
  } catch (e) { botoes.forEach((b) => (b.disabled = false)); if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}

// ===== Itens =====
function btnPular(t) {
  if (!(t.ciclo > 0) || concluida(t)) return null;
  return h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Pular: " + t.nome,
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
  const vazio = !D.tarefas.length ? [h("p", { class: "vazio" }, "Nenhuma tarefa doméstica ainda. Use “＋ Nova tarefa doméstica” acima. Tarefas já cadastradas no Notion com Tipo “" + TIPO + "” aparecem aqui sozinhas.")] : [];
  return [...bloco("Pendentes", atrasadas), ...bloco("Vence hoje", hoje), ...bloco("Concluídas hoje", feitas),
    ...recolhido("h:semana", "Próximos 7 dias", semana), ...recolhido("h:depois", "Mais adiante", depois), ...recolhido("h:sem", "Sem data", semData), ...vazio];
}

function telaComodos() {
  const ativas = baseTarefas().filter((t) => t.status !== "Feito");
  const grupos = porComodo(ativas);
  const nAtr = ativas.filter(atrasada).length;
  $("resumo").textContent = ativas.length ? `${plural(grupos.length, "cômodo", "cômodos")} · ${plural(ativas.length, "tarefa", "tarefas")} · ${nAtr ? plural(nAtr, "pendente", "pendentes") : "nenhuma pendente"}` : "Nenhuma tarefa doméstica.";
  if (!grupos.length) return [h("p", { class: "vazio" }, "Cadastre tarefas com cômodos para ver o painel por cômodo.")];
  return grupos.map(([nome, lista]) => {
    const atr = lista.filter(atrasada).length, comData = lista.filter((t) => t.venc), ok = comData.filter((t) => !atrasada(t)).length;
    const titulo = `${nome} (${lista.length})` + (atr ? ` · ${plural(atr, "pendente", "pendentes")}` : comData.length ? ` · ${Math.round((ok / comData.length) * 100)}% em dia` : "");
    return detalhes("c:" + nome, titulo, lista.sort(urgencia).map((t) => item(t, { regua: true, mostraComodos: false })), atr > 0 || lista.some((t) => t.id === S.editId));
  });
}

function telaTodas() {
  const ativas = baseTarefas().filter((t) => t.status !== "Feito");
  const comodos = ["Todos", ...porComodo(ativas).map(([n]) => n)];
  if (!comodos.includes(S.filtroComodo)) S.filtroComodo = "Todos";
  const doComodo = ativas.filter((t) => S.filtroComodo === "Todos" || (t.comodos.length ? t.comodos : [SEM_COMODO]).includes(S.filtroComodo));
  const filtroSit = FILTROS_SIT.find(([n]) => n === S.filtroSit)[1];
  const lista = doComodo.filter((t) => filtroSit(t) || t.id === S.editId).sort(urgencia);
  const feitas = baseTarefas().filter((t) => t.status === "Feito").sort((a, b) => (b.ultima || "").localeCompare(a.ultima || ""));
  const nAtr = ativas.filter(atrasada).length, nNunca = ativas.filter((t) => t.ciclo && !t.ultima).length;
  $("resumo").textContent = `${plural(ativas.length, "tarefa", "tarefas")} · ${nAtr ? plural(nAtr, "pendente", "pendentes") : "nenhuma pendente"}` + (nNunca ? ` · ${nNunca} nunca feitas` : "");
  const chips = (rotulo, opcoes, atual, escolher) => [h("div", { class: "filtro" }, rotulo),
    h("div", { class: "chips", role: "group", "aria-label": rotulo }, opcoes.map(([valor, texto]) => h("button", { class: "chip", "aria-pressed": String(valor === atual), onclick: () => { escolher(valor); render(); } }, texto)))];
  return [
    legendaTaxonomia(),
    ...chips("Cômodo", comodos.map((x) => [x, x]), S.filtroComodo, (v) => { S.filtroComodo = v; }),
    ...chips("Situação", FILTROS_SIT.map(([n, f]) => [n, `${n} (${doComodo.filter(f).length})`]), S.filtroSit, (v) => { S.filtroSit = v; }),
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
function render() {
  if (!S.logado || !S.temDados) return;
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  for (const a of Object.keys(TELAS)) $("t-" + a).setAttribute("aria-selected", String(S.aba === a));
  $("nova-caixa").hidden = false;
  atualizaFormNova();
  $("app").replaceChildren(...TELAS[S.aba]().flat(Infinity).filter(Boolean));
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}
const irAba = (a) => { S.aba = a; try { history.replaceState(null, "", "#" + a); } catch {} fecharEdicao(); render(); };

const buscaBox = campoBusca({ onInput: (v) => { S.busca = v; render(); } });
document.querySelector(".pg-casa header").after(buscaBox);

// ===== Eventos e inicialização =====
for (const a of Object.keys(TELAS)) $("t-" + a).onclick = () => irAba(a);
$("recarregar").onclick = () => { if (!S.logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
$("nova").addEventListener("submit", criar);
$("nova").elements.quando.addEventListener("change", () => { $("nova").elements.data.hidden = $("nova").elements.quando.value !== "data"; });
$("nova").elements.ciclo.replaceChildren(...REPETE.map(([n, v]) => h("option", { value: v }, n)));
repeteRapido($("nova").elements.ciclo); // acrescenta "Dias da semana…"
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.logado) carregar(); });
setInterval(() => { if (S.logado && S.temDados && D.hoje !== hojeBR()) carregar(true); }, 60000); // virou o dia com a página aberta
{
  const h0 = String(location.hash || "").replace(/^#/, "");
  if (Object.keys(TELAS).includes(h0)) S.aba = h0;
}
const guardado = lerCache();
if (guardado) { D = guardado; S.temDados = true; render(); } // mostra na hora; atualiza em seguida
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar();
