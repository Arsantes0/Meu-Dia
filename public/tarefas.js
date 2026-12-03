// ===== Configuração =====
const API = ""; // o site e a API ficam no mesmo endereço
const R = "/api/tarefas"; // rotas de tarefas no Worker único
const ATRASO_LEVE = 7; // até 7 dias de atraso = amarelo; acima = vermelho
const EM_BREVE = 3; // "vencendo em breve" = de hoje até daqui a 3 dias
const REPETE = [["Única", ""], ["Diária", "1"], ["Semanal", "7"], ["Mensal", "30"]];
const CACHE = "tarefas_cache", ULT = "tarefas_ult_gravacao";

// ===== Estado =====
let D = { hoje: "", tarefas: [] };
let aba = "hoje", tipoFiltro = "Todas", sitFiltro = "Todas", anEscopo = "todas";
let editId = null, formAtual = null; // o formulário de edição é reaproveitado entre redesenhos
let logado = true, temDados = false;
let pendentes = 0, versao = 0, recarregar = false, seqTmp = 0, msgCarga = "";
const abertos = new Set(); // blocos recolhíveis que o usuário abriu
const STATUS = ["A fazer", "Fazendo", "Feito"], PRIORIDADES = ["Alta", "Média", "Baixa"];
const anterior = new Map(); // estado antes de concluir (para desfazer nesta sessão)

// ===== Utilidades =====
const $ = (id) => document.getElementById(id);
function h(tag, attrs, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") { // a CSP não aceita style="..." inline: aplica pelo CSSOM (el.style), que ela permite
      for (const d of String(v).split(";")) { const i = d.indexOf(":"); if (i > 0) el.style.setProperty(d.slice(0, i).trim(), d.slice(i + 1).trim()); }
    }
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const f of filhos.flat()) if (f != null) el.append(f.nodeType ? f : document.createTextNode(f));
  return el;
}
const hojeBR = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const dias = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const somaDias = (data, n) => { const d = new Date(data + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fmt = (iso) => (iso ? iso.split("-").reverse().slice(0, 2).join("/") : "");
const plural = (n, s, p) => `${n} ${Math.abs(n) === 1 ? s : p}`;
const porId = (id) => D.tarefas.find((t) => t.id === id);
// Tarefas do tipo "Doméstica" têm página própria (/casa) e não aparecem aqui
const ehCasa = (t) => String(t.tipo || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "domestica";
const semCasa = (lista) => lista.filter((t) => !ehCasa(t));
const troca = (id, nova) => { D.tarefas = semCasa(D.tarefas.map((t) => (t.id === id ? nova : t))); };

// ===== Cache local (só vale para o mesmo dia) =====
function lerCache() {
  try {
    if (localStorage.getItem("tempo_logado") === "false") return null;
    const c = JSON.parse(localStorage.getItem(CACHE));
    return c && c.hoje === hojeBR() && Array.isArray(c.tarefas) ? { ...c, tarefas: semCasa(c.tarefas) } : null;
  } catch { return null; }
}
function salvaCache() {
  if (!logado || !temDados) return;
  // tarefa nova sem confirmação do Notion não é guardada
  const tarefas = D.tarefas.filter((t) => !String(t.id).startsWith("tmp:")).map(({ pend, ...t }) => t);
  try { localStorage.setItem(CACHE, JSON.stringify({ hoje: D.hoje, tarefas })); } catch {}
}
function limpaCacheLocal() { try { localStorage.removeItem(CACHE); } catch {} }
const marcaGravacao = () => { try { localStorage.setItem(ULT, String(Date.now())); } catch {} };
const gravouHaPouco = () => { try { return Date.now() - Number(localStorage.getItem(ULT) || 0) < 60000; } catch { return true; } };

// ===== API =====
async function chamar(caminho, corpo) {
  if (corpo) marcaGravacao();
  let r;
  try {
    r = await fetch(API + caminho, {
      method: corpo ? "POST" : "GET", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(20000) : undefined,
    });
  } catch { throw new Error("Sem conexão com o servidor"); }
  finally { if (corpo) marcaGravacao(); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { mostrarLogin("Sessão expirada. Entre novamente."); const e = new Error("Sessão expirada. Entre novamente."); e.login = true; throw e; }
  if (!r.ok) throw new Error(d.erro || "Falha na conexão (" + r.status + ")");
  return d;
}
function mostrarLogin(msg) {
  logado = false; temDados = false; editId = null; formAtual = null; anterior.clear();
  D = { hoje: hojeBR(), tarefas: [] };
  limpaCacheLocal();
  $("resumo").textContent = "";
  $("novo").reset(); $("novo").hidden = true;
  mostrarErro(msg);
  const inp = h("input", { type: "password", placeholder: "Senha", "aria-label": "Senha", autocomplete: "current-password", required: true, style: "flex:1 1 200px" });
  const form = h("form", { class: "novo", onsubmit: entrar }, inp, h("button", { class: "btn" }, "Entrar"));
  $("app").replaceChildren(form);
  inp.focus();
}
async function entrar(ev) {
  ev.preventDefault();
  const inp = ev.target.querySelector("input"), btn = ev.target.querySelector("button");
  if (!inp.value) return;
  btn.disabled = true;
  try {
    const r = await fetch(API + "/api/auth", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha: inp.value }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { btn.disabled = false; return mostrarLogin(d.erro || "Erro " + r.status); }
    try { localStorage.setItem("tempo_logado", "true"); } catch {} // mantém o site de tempo ciente da sessão
    logado = true; mostrarErro(null);
    $("app").replaceChildren(h("p", { class: "vazio" }, "Carregando…"));
    carregar();
  } catch { btn.disabled = false; mostrarLogin("Sem conexão com o servidor."); }
}
async function sair() {
  try { await fetch(API + "/api/sair", { method: "POST", credentials: "same-origin" }); } catch {}
  try { localStorage.setItem("tempo_logado", "false"); } catch {}
  mostrarLogin("");
  mostrarErro(null);
}
function mostrarErro(e) { $("erro").replaceChildren(e ? h("div", { class: "erro", role: "alert" }, h("span", {}, e.message || e), h("button", { type: "button", class: "fechar", "aria-label": "Fechar aviso", onclick: () => mostrarErro(null) }, "✕")) : ""); }
const erroAtual = () => $("erro").querySelector("span")?.textContent;

// Atualiza em segundo plano. Respostas que cruzam com uma gravação são descartadas e pedidas de novo.
async function carregar(forcar) {
  const marca = versao;
  try {
    const novo = await chamar(R + "/dados" + (forcar === true || gravouHaPouco() ? "?fresco=1" : ""));
    if (!logado) return;
    if (pendentes) { recarregar = true; return; }
    if (marca !== versao) return carregar(forcar);
    D = { ...novo, tarefas: semCasa(novo.tarefas) }; temDados = true; salvaCache();
    if (erroAtual() === msgCarga) mostrarErro(null);
    render();
  } catch (e) {
    if (e.login) return;
    msgCarga = temDados ? "Mostrando dados salvos neste aparelho. (" + e.message + ")" : e.message;
    mostrarErro(msgCarga);
    if (!temDados) $("app").replaceChildren();
  }
}
function inicioGravacao() { pendentes++; versao++; mostrarErro(null); }
function fimGravacao() {
  pendentes--; versao++;
  salvaCache(); render();
  if (!pendentes && recarregar && logado) { recarregar = false; carregar(true); }
}
function falhaGravacao(oQue, e) {
  if (e.login) return;
  recarregar = true; // confere no servidor se chegou a gravar
  mostrarErro(`Não foi possível ${oQue}: ${e.message}. A tela foi restaurada; confira antes de tentar de novo.`);
}
window.addEventListener("beforeunload", (e) => { if (pendentes) { e.preventDefault(); e.returnValue = ""; } });

// ===== Regras =====
// Manutenção = repete a cada 7 dias ou mais. Rotina = repete a cada 1 a 6 dias.
const MIN_MANUT = 7;
const ehManut = (t) => t.ciclo >= MIN_MANUT;
const ehRotina = (t) => t.ciclo > 0 && t.ciclo < MIN_MANUT;
const feitaHoje = (t) => t.ultima === D.hoje;
function situacao(t) {
  if (t.status === "Feito") return { cls: "m-ok", texto: "Feita", restantes: null, passados: null, pct: 100 };
  if (!t.venc) return { cls: "m-none", texto: "Sem data", restantes: null, passados: null, pct: 0 };
  const restantes = dias(D.hoje, t.venc);
  const passados = t.ultima ? dias(t.ultima, D.hoje) : null;
  const pct = t.ciclo && passados != null ? Math.min(100, Math.max(4, Math.round((passados / t.ciclo) * 100))) : restantes < 0 ? 100 : 4;
  if (restantes >= 0) return { cls: "m-ok", texto: "Em dia", restantes, passados, pct };
  return { cls: -restantes <= ATRASO_LEVE ? "m-warn" : "m-bad", texto: -restantes <= ATRASO_LEVE ? "Atrasada" : "Muito atrasada", restantes, passados, pct: 100 };
}
const atrasada = (t) => ["m-warn", "m-bad"].includes(situacao(t).cls);
const emBreve = (t) => { const r = situacao(t).restantes; return r != null && r >= 0 && r <= EM_BREVE; };
const nomeCiclo = (c) => (c === 1 ? "diária" : c === 7 ? "semanal" : c === 30 ? "mensal" : `a cada ${c} dias`);

// ===== Ações =====
async function concluir(id) {
  const t = porId(id); if (!t || t.pend) return;
  const antes = { ultima: t.ultima, venc: t.venc, status: t.status };
  // mesma regra do servidor, aplicada na hora
  const previsto = t.ciclo > 0 ? { ultima: D.hoje, venc: somaDias(D.hoje, t.ciclo), status: "A fazer" } : { ultima: D.hoje, status: "Feito" };
  inicioGravacao(); troca(id, { ...t, ...previsto, pend: true }); render();
  try {
    const r = await chamar(R + "/concluir", { id });
    anterior.set(id, r.anterior); troca(id, r.tarefa);
  } catch (e) { troca(id, t); falhaGravacao(`concluir "${t.nome}"`, e); }
  finally { fimGravacao(); }
}
async function desfazer(id) {
  const t = porId(id), p = anterior.get(id); if (!t || t.pend) return;
  if (!p) return mostrarErro("O desfazer só funciona até recarregar a página. Corrija a data em Editar.");
  inicioGravacao(); troca(id, { ...t, ...p, pend: true }); render();
  try {
    await chamar(R + "/restaurar", { id, ...p });
    troca(id, { ...t, ...p }); anterior.delete(id);
  } catch (e) { troca(id, t); falhaGravacao(`desfazer "${t.nome}"`, e); }
  finally { fimGravacao(); }
}
async function criar(ev) {
  ev.preventDefault();
  if (!temDados) return;
  const form = ev.target, v = Object.fromEntries(new FormData(form));
  const nome = v.nome.trim(); if (!nome) return;
  if (v.quando === "data" && !v.data) return mostrarErro("Escolha a data de vencimento.");
  const venc = { hoje: D.hoje, amanha: somaDias(D.hoje, 1), sem: "", data: v.data }[v.quando];
  const envio = { nome, tipo: v.tipo || undefined, prioridade: v.prioridade, ciclo: v.ciclo || undefined, venc: venc || undefined };
  const tmp = { id: "tmp:" + ++seqTmp, nome, tipo: v.tipo, comodos: [], prioridade: v.prioridade, ciclo: v.ciclo ? Number(v.ciclo) : null, ultima: null, venc: venc || null, status: "A fazer", pend: true };
  inicioGravacao(); D.tarefas.push(tmp);
  form.elements.nome.value = ""; render();
  try {
    const r = await chamar(R + "/criar", envio);
    troca(tmp.id, r.tarefa);
  } catch (e) {
    D.tarefas = D.tarefas.filter((t) => t.id !== tmp.id);
    if (!e.login && !form.elements.nome.value) for (const [k, val] of Object.entries(v)) form.elements[k].value = val;
    ajustaData();
    falhaGravacao(`criar "${nome}"`, e);
  } finally { fimGravacao(); }
}
function ajustaData() { const f = $("novo").elements; f.data.hidden = f.quando.value !== "data"; }

// ===== Edição =====
const fecharEdicao = () => { editId = null; formAtual = null; };
const abrirEdicao = (id) => { fecharEdicao(); editId = id; render(); };
const btnEditar = (t) => h("button", { class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Editar: " + t.nome, onclick: () => abrirEdicao(t.id) }, "Editar");
const campo = (rot, el) => h("label", {}, rot, el);
const listaComodos = (txt) => txt.split(",").map((s) => s.trim()).filter(Boolean);
function valoresDo(f) {
  const v = new FormData(f);
  return {
    nome: v.get("nome").trim(), tipo: v.get("tipo").trim(), comodos: listaComodos(v.get("comodos")),
    prioridade: v.get("prioridade"), status: v.get("status"),
    ciclo: v.get("ciclo") || null, venc: v.get("venc") || null, ultima: v.get("ultima") || null,
  };
}
// Sugestões de cômodos já usados: tocar liga ou desliga no campo de texto
function chipsComodos(input) {
  const todos = [...new Set(D.tarefas.flatMap((x) => x.comodos))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (!todos.length) return null;
  const caixa = h("div", { class: "chips mini", role: "group", "aria-label": "Cômodos já cadastrados" });
  const marca = () => { const sel = listaComodos(input.value); [...caixa.children].forEach((b) => b.setAttribute("aria-pressed", String(sel.includes(b.textContent)))); };
  for (const c of todos) caixa.append(h("button", { type: "button", class: "chip", onclick: () => {
    const sel = listaComodos(input.value);
    input.value = (sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c]).join(", ");
    marca();
  } }, c));
  input.addEventListener("input", marca);
  marca();
  return caixa;
}
function formEditar(t) {
  if (formAtual?.dataset.id === t.id) return formAtual;
  const tipos = [...new Set(D.tarefas.map((x) => x.tipo).filter(Boolean))];
  const opc = (lista, atual, vazio) => (vazio ? [h("option", { value: "" }, vazio)] : []).concat(lista.map((v) => h("option", { value: v, selected: v === atual ? "" : false }, v)));
  const comodos = h("input", { name: "comodos", value: t.comodos.join(", ") });
  const f = h("form", { class: "item editar", "data-id": t.id },
    campo("Tarefa", h("input", { name: "nome", value: t.nome, required: true, maxlength: 200 })),
    h("div", { class: "linha" },
      campo("Tipo", h("input", { name: "tipo", value: t.tipo, list: "lista-tipos", maxlength: 40 })),
      campo("Cômodos (separe por vírgula)", comodos)),
    chipsComodos(comodos),
    h("datalist", { id: "lista-tipos" }, tipos.map((x) => h("option", { value: x }))),
    h("div", { class: "linha" },
      campo("Prioridade", h("select", { name: "prioridade" }, opc(PRIORIDADES, t.prioridade, "—"))),
      campo("Status", h("select", { name: "status" }, opc(STATUS, t.status))),
      campo("Repete a cada (dias)", h("input", { name: "ciclo", type: "number", min: 1, max: 3650, inputmode: "numeric", value: t.ciclo ?? "", placeholder: "vazio = única" }))),
    h("div", { class: "linha" },
      campo("Vencimento", h("input", { name: "venc", type: "date", value: t.venc || "" })),
      campo("Última conclusão", h("input", { name: "ultima", type: "date", value: t.ultima || "" }))),
    h("div", { class: "linha" },
      h("button", { class: "btn" }, "Salvar"),
      h("button", { type: "button", class: "btn sec", onclick: () => { fecharEdicao(); render(); } }, "Cancelar"),
      h("button", { type: "button", class: "btn perigo", onclick: (e) => confirmar(e.currentTarget, () => excluir(t.id)) }, "Excluir")));
  const inicial = valoresDo(f);
  f.addEventListener("submit", (e) => salvarEdicao(e, t.id, inicial));
  formAtual = f;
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
    const r = await chamar(R + "/editar", { id, ...mudou });
    troca(id, r.tarefa); anterior.delete(id); if (editId === id) fecharEdicao();
  } catch (e) { botoes.forEach((b) => (b.disabled = false)); if (!e.login) { recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}
// Confirmação no próprio botão: 1º toque pergunta, 2º toque (em até 4 s) executa
function confirmar(btn, fn) {
  if (btn.dataset.c === "1") { btn._desarma(); return fn(); }
  const orig = btn.textContent, fora = (e) => { if (!btn.contains(e.target)) btn._desarma(); };
  btn.dataset.c = "1"; btn.textContent = btn.dataset.txt || "Confirmar exclusão?"; btn.classList.add("armado");
  btn._desarma = () => { clearTimeout(btn._t); document.removeEventListener("pointerdown", fora, true); btn.dataset.c = ""; btn.textContent = orig; btn.classList.remove("armado"); };
  btn._t = setTimeout(btn._desarma, 6000);
  document.addEventListener("pointerdown", fora, true);
}
async function excluir(id) {
  const botoes = formAtual ? formAtual.querySelectorAll("button") : [];
  botoes.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    await chamar(R + "/excluir", { id });
    D.tarefas = D.tarefas.filter((x) => x.id !== id); anterior.delete(id); fecharEdicao();
  } catch (e) { botoes.forEach((b) => (b.disabled = false)); if (!e.login) { recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}

// ===== Telas =====
// Pular: 1º toque pergunta, 2º toque (em até 4 s) adia
function btnPular(t) {
  if (!(t.ciclo > 0) || t.ultima === D.hoje) return null;
  return h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Pular: " + t.nome,
    onclick: (e) => { e.currentTarget.dataset.txt = "Confirmar?"; confirmar(e.currentTarget, () => pular(t.id)); } }, "Pular");
}
async function pular(id) {
  const t = porId(id); if (!t || t.pend) return;
  const base = t.venc && t.venc > D.hoje ? t.venc : D.hoje;
  inicioGravacao(); anterior.delete(id);
  troca(id, { ...t, venc: somaDias(base, t.ciclo), status: "A fazer", ...(t.meuDia === undefined ? {} : { meuDia: null }), pend: true }); render();
  try {
    const r = await chamar(R + "/pular", { id });
    troca(id, r.tarefa);
  } catch (e) { troca(id, t); falhaGravacao(`pular "${t.nome}"`, e); }
  finally { fimGravacao(); }
}
// Botão de colocar/tirar do Meu dia (só aparece se a coluna "Meu dia" existir no Notion)
function btnDia(t) {
  if (t.meuDia === undefined) return null;
  const dentro = t.meuDia === D.hoje;
  if (!dentro && t.status === "Feito") return null;
  return h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-pressed": String(dentro),
    "aria-label": (dentro ? "Tirar do meu dia: " : "Adicionar ao meu dia: ") + t.nome, title: dentro ? "Tocar para tirar do meu dia" : false,
    onclick: () => marcarDia(t.id, !dentro) }, dentro ? "✓ No meu dia" : "＋ Meu dia");
}
function render() {
  if (!logado || !temDados) return;
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-hoje").setAttribute("aria-selected", aba === "hoje");
  $("t-manut").setAttribute("aria-selected", aba === "manut");
  $("t-analises").setAttribute("aria-selected", aba === "analises");
  $("novo").hidden = aba !== "hoje";
  atualizaTipos();
  $("app").replaceChildren(...(aba === "hoje" ? telaHoje() : aba === "manut" ? telaManutencao() : telaAnalises()));
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}
function atualizaTipos() {
  const sel = $("novo").elements.tipo, tipos = [...new Set(D.tarefas.map((t) => t.tipo).filter(Boolean))];
  if (sel.dataset.l === tipos.join("|")) return;
  const atual = sel.value;
  sel.replaceChildren(h("option", { value: "" }, "Tipo"), ...tipos.map((x) => h("option", {}, x)));
  sel.value = tipos.includes(atual) ? atual : "";
  sel.dataset.l = tipos.join("|");
}

function itemHoje(t) {
  if (editId === t.id) return formEditar(t);
  const feito = feitaHoje(t) || t.status === "Feito";
  const antiga = t.status === "Feito" && !feitaHoje(t);
  const cls = { Alta: "alta", "Média": "media", Baixa: "baixa" }[t.prioridade];
  const fazendo = !feito && t.status === "Fazendo";
  let prazo = null;
  if (!feito && t.venc) {
    const r = dias(D.hoje, t.venc);
    prazo = r < 0 ? h("span", { class: "prazo atraso" }, `${plural(-r, "dia", "dias")} de atraso (${fmt(t.venc)})`)
      : r === 0 ? h("span", { class: "prazo hoje" }, "vence hoje") : h("span", {}, "vence " + fmt(t.venc));
  }
  const resto = [t.tipo, ...t.comodos].filter(Boolean).join(" · ");
  return h("div", { class: "item" + (feito ? " feito" : "") + (fazendo ? " fazendo" : "") + (t.pend ? " pend" : "") },
    h("button", { class: "check", disabled: antiga || t.pend ? "" : false, "aria-label": (feito ? "Desfazer: " : "Concluir: ") + t.nome, onclick: () => (feito ? desfazer(t.id) : concluir(t.id)) }, feito ? "✓" : ""),
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, t.nome),
      h("div", { class: "meta" },
        fazendo ? [h("span", { class: "pill andamento" }, "Em andamento"), " "] : null,
        h("span", { class: "pill tipo" }, t.ciclo ? "↻ " + nomeCiclo(t.ciclo) : "Pontual"), " ",
        t.prioridade ? h("span", { class: "pill " + cls }, t.prioridade) : null),
      prazo || resto || t.pend ? h("div", { class: "meta" }, prazo, prazo && resto ? " · " : null, resto, t.pend ? " · salvando…" : null) : null),
    h("div", { class: "acoes" }, aba === "dia" ? null : btnDia(t), btnPular(t), btnEditar(t)));
}

function telaHoje() {
  const ordem = { Alta: 0, "Média": 1, Baixa: 2 };
  const andamento = (t) => (t.status === "Fazendo" ? 0 : 1);
  const ord = (a, b) => andamento(a) - andamento(b) || (ordem[a.prioridade] ?? 3) - (ordem[b.prioridade] ?? 3);
  const porVenc = (a, b) => andamento(a) - andamento(b) || a.venc.localeCompare(b.venc) || ord(a, b);
  const abertas = D.tarefas.filter((t) => t.status !== "Feito" && !feitaHoje(t));
  const atrasadas = abertas.filter((t) => t.venc && t.venc < D.hoje).sort(porVenc);
  const pontuais = atrasadas.filter((t) => !t.ciclo), rotina = atrasadas.filter(ehRotina), manut = atrasadas.filter(ehManut);
  const hoje = abertas.filter((t) => t.venc === D.hoje).sort((a, b) => andamento(a) - andamento(b) || (a.ciclo ? 1 : 0) - (b.ciclo ? 1 : 0) || ord(a, b));
  const feitas = D.tarefas.filter(feitaHoje);
  const proximas = abertas.filter((t) => t.venc && t.venc > D.hoje).sort(porVenc);
  const semData = abertas.filter((t) => !t.venc).sort(ord);
  const feitasAntes = D.tarefas.filter((t) => t.status === "Feito" && !feitaHoje(t));

  const total = hoje.length + feitas.length;
  const txtAtraso = atrasadas.length ? [pontuais.length ? plural(pontuais.length, "pontual atrasada", "pontuais atrasadas") : "", rotina.length ? `${rotina.length} de rotina em atraso` : "", manut.length ? `${manut.length} de manutenção em atraso` : ""].filter(Boolean).join(" · ") : "";
  $("resumo").textContent = total
    ? `${feitas.length} de ${total} tarefas de hoje concluídas` + (txtAtraso ? ` · ${txtAtraso}` : "")
    : txtAtraso || "Nenhuma tarefa para hoje.";

  const bloco = (titulo, lista) => (lista.length ? [h("h2", {}, titulo, h("small", {}, lista.length)), ...lista.map(itemHoje)] : []);
  const recolhido = (titulo, lista) => {
    if (!lista.length) return [];
    const aberto = abertos.has(titulo) || lista.some((t) => t.id === editId || t.status === "Fazendo");
    return [h("details", { open: aberto ? "" : false, ontoggle: (e) => { if (e.target.isConnected) e.target.open ? abertos.add(titulo) : abertos.delete(titulo); } },
      h("summary", {}, `${titulo} (${lista.length})`), ...lista.map(itemHoje))];
  };

  return [...bloco("Atrasadas pontuais", pontuais), ...bloco("Rotina em atraso", rotina), ...bloco("Manutenção em atraso", manut), ...bloco("Vence hoje", hoje), ...bloco("Concluídas hoje", feitas), ...recolhido("Sem data", semData), ...recolhido("Próximas", proximas), ...recolhido("Concluídas antes", feitasAntes)];
}

const FILTROS_SIT = [["Todas", () => true], ["Atrasadas", atrasada], ["Nunca feitas", (t) => !t.ultima]];

// Diagnóstico das recorrentes: saúde = parte das que têm vencimento e estão em dia
function painel(lista) {
  const ativas = lista.filter((t) => t.status !== "Feito" && t.venc);
  const ok = ativas.filter((t) => !atrasada(t)).length;
  const pct = ativas.length ? Math.round((ok / ativas.length) * 100) : null;
  const nivel = pct == null ? "" : pct >= 80 ? "boa" : pct >= 50 ? "media" : "ruim";
  const numero = (n, rot) => h("div", {}, h("b", {}, n), h("span", {}, rot));
  const semData = lista.filter((t) => t.status !== "Feito" && !t.venc).length;
  return h("div", { class: "painel " + nivel },
    h("div", { class: "numeros" },
      numero(lista.length, "tarefas"), numero(lista.filter(atrasada).length, "atrasadas"),
      numero(lista.filter(emBreve).length, `vencem em até ${EM_BREVE} dias`), numero(lista.filter((t) => !t.ultima).length, "nunca feitas")),
    h("div", {}, pct == null ? "Saúde do ciclo: sem tarefas com vencimento." : `Saúde do ciclo: ${{ boa: "boa", media: "pede atenção", ruim: "crítica" }[nivel]} — ${pct}% em dia (${ok} de ${ativas.length})` + (semData ? ` · ${semData} sem data` : "")),
    h("div", { class: "regua", "aria-hidden": "true" }, h("i", { "data-w": pct || 0 })));
}

function telaManutencao() {
  const rec = D.tarefas.filter(ehManut);
  const tipos = ["Todas", ...new Set(rec.map((t) => t.tipo).filter(Boolean))];
  if (!tipos.includes(tipoFiltro)) tipoFiltro = "Todas";
  const doTipo = rec.filter((t) => tipoFiltro === "Todas" || t.tipo === tipoFiltro);
  const filtroSit = FILTROS_SIT.find(([n]) => n === sitFiltro)[1];
  const lista = doTipo.filter((t) => filtroSit(t) || t.id === editId).map((t) => ({ t, s: situacao(t) }))
    .sort((a, b) => (a.s.restantes ?? 1e9) - (b.s.restantes ?? 1e9));
  const atrasadas = rec.filter(atrasada).length;
  const nunca = rec.filter((t) => !t.ultima).length;
  $("resumo").textContent = `${rec.length} tarefas de manutenção · ${atrasadas ? plural(atrasadas, "atrasada", "atrasadas") : "nenhuma atrasada"}` + (nunca ? ` · ${nunca} nunca feitas` : "");

  const chips = (rotulo, opcoes, atual, escolher) => [h("div", { class: "filtro" }, rotulo),
    h("div", { class: "chips", role: "group", "aria-label": rotulo }, opcoes.map(([valor, texto]) => h("button", { class: "chip", "aria-pressed": String(valor === atual), onclick: () => { escolher(valor); render(); } }, texto)))];
  const itens = lista.map(({ t, s }) => {
    if (editId === t.id) return formEditar(t);
    const detalhe = !t.ultima ? "nunca concluída" : `há ${plural(dias(t.ultima, D.hoje), "dia", "dias")}`;
    const venc = s.restantes == null ? `ciclo de ${t.ciclo}` : `ciclo de ${t.ciclo} · ` + (s.restantes === 0 ? "vence hoje" : s.restantes > 0 ? `vence em ${plural(s.restantes, "dia", "dias")}` : `${plural(-s.restantes, "dia", "dias")} de atraso`);
    return h("div", { class: "item " + s.cls + (t.status === "Fazendo" ? " fazendo" : "") + (t.pend ? " pend" : "") },
      h("div", { class: "corpo" },
        h("div", { class: "nome" }, t.nome),
        h("div", { class: "meta" }, t.status === "Fazendo" ? [h("span", { class: "pill andamento" }, "Em andamento"), " "] : null, [t.tipo, ...t.comodos].filter(Boolean).join(" · ")),
        h("div", { class: "meta" }, h("span", { class: "sit" }, s.texto), " · ", detalhe, " · ", venc, t.pend ? " · salvando…" : null),
        h("div", { class: "regua", "aria-hidden": "true" }, h("i", { "data-w": s.pct }))),
      h("div", { class: "acoes" },
        feitaHoje(t) ? h("button", { class: "btn sec", disabled: t.pend ? "" : false, onclick: () => desfazer(t.id) }, "Desfazer")
                     : h("button", { class: "btn", disabled: t.pend ? "" : false, onclick: () => concluir(t.id) }, "Concluí hoje"),
        btnDia(t),
        btnPular(t),
        btnEditar(t)));
  });
  return [painel(doTipo),
    ...chips("Tipo", tipos.map((x) => [x, x]), tipoFiltro, (v) => { tipoFiltro = v; }),
    ...chips("Situação", FILTROS_SIT.map(([n, f]) => [n, `${n} (${doTipo.filter(f).length})`]), sitFiltro, (v) => { sitFiltro = v; }),
    ...(itens.length ? itens : [h("p", { class: "vazio" }, "Nenhuma tarefa com esses filtros.")])];
}

// ===== Análises de tarefas =====
const ESCOPOS_AN = [["todas", "Todas"], ["pontuais", "Pontuais"], ["rotina", "Rotina (1–6d)"], ["manut", "Manutenção (7d+)"]];
const filtraEscopoAn = (lista) => lista.filter((t) => anEscopo === "pontuais" ? !t.ciclo : anEscopo === "rotina" ? ehRotina(t) : anEscopo === "manut" ? ehManut(t) : true);

function barraEstados(lista) {
  const abertas = lista.filter((t) => t.status !== "Feito");
  const atras = abertas.filter(atrasada).length;
  const hojeC = abertas.filter((t) => t.venc === D.hoje).length;
  const emDia = abertas.filter((t) => t.venc && t.venc > D.hoje).length;
  const semData = abertas.filter((t) => !t.venc).length;
  const feitas = lista.filter((t) => t.status === "Feito").length;
  const tot = lista.length || 1;
  const segs = [
    [atras, "an-s-bad", "Atrasadas"],
    [hojeC, "an-s-warn", "Vencem hoje"],
    [emDia, "an-s-ok", "Em dia"],
    [semData, "an-s-none", "Sem data"],
    [feitas, "an-s-ok", "Feitas"],
  ].filter(([n]) => n > 0);
  return h("div", { class: "an-barra", role: "img", "aria-label": segs.map(([n, , r]) => `${r}: ${n}`).join(", ") },
    segs.map(([n, cls, r]) => h("i", { class: cls, "data-flex": String(n), "data-w": String(Math.max(3, Math.round((n / tot) * 100))), title: `${r}: ${n}` })));
}

function blocoGrupoAn(titulo, rows) {
  if (!rows.length) return h("div", { class: "an-bloco" }, h("div", { class: "an-topo" }, h("b", {}, titulo)), h("div", { class: "an-sub" }, "Sem dados neste recorte."));
  const mx = Math.max(1, ...rows.map((x) => x.total));
  return h("div", { class: "an-bloco" },
    h("div", { class: "an-topo" }, h("b", {}, titulo), h("span", { class: "mut" }, "abertas · atrasadas")),
    rows.map((r) => {
      const pAtras = r.total ? Math.round((r.atrasadas / r.total) * 100) : 0;
      const pAberta = r.total ? Math.max(0, Math.round(((r.abertas - r.atrasadas) / r.total) * 100)) : 0;
      return h("div", { class: "an-bloco" },
        h("div", { class: "an-topo" },
          h("span", {}, h("b", {}, r.nome), " ", h("span", { class: "mut" }, `(${r.total})`)),
          h("span", {}, `${r.abertas} em aberto · `, h("b", { class: r.atrasadas ? "down" : "" }, `${r.atrasadas} atrasadas`))),
        h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(Math.round((r.total / mx) * 100)), "data-bg": r.atrasadas ? "var(--bad)" : "var(--primary)" })),
        r.total ? h("div", { class: "an-barra", "aria-hidden": "true" },
          r.atrasadas ? h("i", { class: "an-s-bad", "data-flex": String(r.atrasadas), "data-w": String(pAtras) }) : null,
          r.abertas > r.atrasadas ? h("i", { class: "an-s-warn", "data-flex": String(r.abertas - r.atrasadas), "data-w": String(pAberta) }) : null,
          r.feitas ? h("i", { class: "an-s-ok", "data-flex": String(r.feitas), "data-w": String(Math.max(0, 100 - pAtras - pAberta)) }) : null) : null);
    }));
}

function telaAnalises() {
  const base = filtraEscopoAn(D.tarefas);
  const abertas = base.filter((t) => t.status !== "Feito");
  const atras = abertas.filter(atrasada);
  const hojeVenc = abertas.filter((t) => t.venc === D.hoje);
  const breve = abertas.filter((t) => t.venc && t.venc > D.hoje && dias(D.hoje, t.venc) <= EM_BREVE);
  const semData = abertas.filter((t) => !t.venc);
  const feitas = base.filter((t) => t.status === "Feito");
  const feitasHoje = D.tarefas.filter(feitaHoje);
  const noDia = D.tarefas.filter((t) => t.meuDia === D.hoje);
  const nunca = abertas.filter((t) => !t.ultima);

  $("resumo").textContent = `${base.length} tarefas no recorte · ${abertas.length} em aberto · ${plural(atras.length, "atrasada", "atrasadas")}`;

  const seletor = [
    h("div", { class: "filtro" }, "Recorte analítico"),
    h("div", { class: "chips", role: "group", "aria-label": "Recorte analítico" },
      ESCOPOS_AN.map(([k, rot]) => h("button", { type: "button", class: "chip", "aria-pressed": String(k === anEscopo), onclick: () => { anEscopo = k; render(); } }, rot))),
  ];

  const cardResumo = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Panorama e prazos"),
    h("div", { class: "an-grade" },
      h("div", { class: "an-st" }, h("b", {}, String(abertas.length)), h("span", {}, "Em aberto")),
      h("div", { class: "an-st" }, h("b", { class: atras.length ? "down" : "" }, String(atras.length)), h("span", {}, "Atrasadas")),
      h("div", { class: "an-st" }, h("b", {}, String(hojeVenc.length)), h("span", {}, "Vencem hoje")),
      h("div", { class: "an-st" }, h("b", {}, String(breve.length)), h("span", {}, `Próx. ${EM_BREVE} dias`)),
      h("div", { class: "an-st" }, h("b", {}, String(semData.length)), h("span", {}, "Sem data")),
      h("div", { class: "an-st" }, h("b", {}, String(feitas.length)), h("span", {}, "Concluídas"))),
    barraEstados(base),
    h("div", { class: "leg" },
      h("span", {}, h("i", { class: "dot an-s-bad" }), `Atrasadas (${atras.length})`),
      h("span", {}, h("i", { class: "dot an-s-warn" }), `Hoje (${hojeVenc.length})`),
      h("span", {}, h("i", { class: "dot an-s-ok" }), `Em dia / Feitas (${emDiaOrFeitasCount(abertas, feitas)})`),
      h("span", {}, h("i", { class: "dot an-s-none" }), `Sem data (${semData.length})`)),
    h("div", { class: "an-sub" }, `Concluídas hoje: ${feitasHoje.length} · No Meu dia hoje: ${noDia.length} · Nunca concluídas (em aberto): ${nunca.length}`));

  // Recorrência e ciclos
  const ciclos = new Map();
  for (const t of base) if (t.ciclo > 0) {
    const rot = nomeCiclo(t.ciclo);
    const cur = ciclos.get(rot) || { nome: rot, total: 0, atrasadas: 0 };
    cur.total++; if (atrasada(t)) cur.atrasadas++;
    ciclos.set(rot, cur);
  }
  const pontCount = base.filter((t) => !t.ciclo).length;
  const rotCount = base.filter(ehRotina).length;
  const manCount = base.filter(ehManut).length;
  const cardCiclos = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Recorrência e cadência"),
    h("div", { class: "an-tags" },
      h("span", { class: "an-tag" }, `Pontuais: ${pontCount}`),
      h("span", { class: "an-tag" }, `Rotina (1–6d): ${rotCount}`),
      h("span", { class: "an-tag" }, `Manutenção (7d+): ${manCount}`)),
    ciclos.size ? h("div", { class: "an-bloco" },
      h("div", { class: "an-topo" }, h("b", {}, "Distribuição por ciclo"), h("span", { class: "mut" }, "total · atrasadas")),
      h("div", { class: "an-tags" }, [...ciclos.values()].sort((a, b) => b.total - a.total).map((c) =>
        h("span", { class: "an-tag" }, `${c.nome}: ${c.total}${c.atrasadas ? ` (${c.atrasadas} atras.)` : ""}`))))
      : h("div", { class: "an-sub" }, "Nenhuma tarefa recorrente neste recorte."));

  // Quebra por Prioridade, Tipo e Cômodo
  const agrega = (lista, chaveFn) => {
    const mp = new Map();
    for (const t of lista) {
      for (const k of chaveFn(t)) {
        const cur = mp.get(k) || { nome: k, total: 0, abertas: 0, atrasadas: 0, feitas: 0 };
        cur.total++;
        if (t.status === "Feito") cur.feitas++; else cur.abertas++;
        if (atrasada(t)) cur.atrasadas++;
        mp.set(k, cur);
      }
    }
    return [...mp.values()].sort((a, b) => b.atrasadas - a.atrasadas || b.abertas - a.abertas || a.nome.localeCompare(b.nome, "pt-BR"));
  };
  const prioRows = agrega(base, (t) => [t.prioridade || "Sem prioridade"]);
  const tipoRows = agrega(base, (t) => [t.tipo || "Sem tipo"]);
  const comodoRows = agrega(base, (t) => (t.comodos && t.comodos.length ? t.comodos : ["Sem cômodo"]));

  const cardGrupos = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Carga por prioridade, tipo e cômodo"),
    blocoGrupoAn("Prioridade", prioRows),
    blocoGrupoAn("Tipo", tipoRows),
    blocoGrupoAn("Cômodo (tarefas com vários cômodos contam em cada um)", comodoRows));

  // Gargalos: maior atraso ou nunca feitas em aberto
  const gargalos = abertas
    .map((t) => ({ t, s: situacao(t) }))
    .filter(({ t, s }) => s.restantes != null && s.restantes < 0 || !t.ultima)
    .sort((a, b) => ((a.s.restantes ?? 0) - (b.s.restantes ?? 0)) || String(a.t.ultima || "").localeCompare(String(b.t.ultima || "")))
    .slice(0, 8);

  const cardGargalos = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Gargalos e nunca concluídas"),
    gargalos.length ? gargalos.map(({ t, s }) => {
      const partes = [];
      if (s.restantes != null && s.restantes < 0) partes.push(`${plural(-s.restantes, "dia", "dias")} de atraso`);
      if (!t.ultima) partes.push("nunca concluída");
      else partes.push(`última: ${fmt(t.ultima)}`);
      if (t.tipo) partes.push(t.tipo);
      if (t.comodos?.length) partes.push(t.comodos.join(", "));
      return h("div", { class: "an-lista-item" },
        h("div", { class: "corpo" },
          h("div", { class: "an-lista-nome" }, t.nome),
          h("div", { class: "an-lista-meta" }, partes.join(" · "))),
        h("button", { type: "button", class: "btn sec peq", onclick: () => { aba = "hoje"; abrirEdicao(t.id); } }, "Abrir"));
    }) : h("p", { class: "vazio" }, "Nenhuma tarefa atrasada ou pendente de primeira conclusão neste recorte."),
    h("div", { class: "an-aviso" }, "Nota metodológica: a base de tarefas guarda a última conclusão e o vencimento atual, sem histórico de conclusões anteriores nem tempo por tarefa."));

  return [...seletor, cardResumo, cardCiclos, cardGrupos, cardGargalos];
}
const emDiaOrFeitasCount = (abertas, feitas) => abertas.filter((t) => t.venc && t.venc > D.hoje).length + feitas.length;

// ===== Eventos =====
$("t-hoje").onclick = () => { aba = "hoje"; fecharEdicao(); render(); };
$("t-manut").onclick = () => { aba = "manut"; fecharEdicao(); render(); };
$("t-analises").onclick = () => { aba = "analises"; fecharEdicao(); render(); };
$("recarregar").onclick = () => { if (!logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
$("novo").addEventListener("submit", criar);
$("novo").elements.quando.addEventListener("change", ajustaData);
$("novo").elements.ciclo.replaceChildren(...REPETE.map(([n, v]) => h("option", { value: v }, n)));
// virou o dia com a página aberta (ou voltou depois de um tempo): atualiza
document.addEventListener("visibilitychange", () => { if (!document.hidden && logado) carregar(); });
D.hoje = hojeBR();
const guardado = lerCache();
if (guardado) { D = guardado; temDados = true; render(); } // mostra na hora; atualiza em seguida
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar();

/* ----- cadastro de tarefas de manutenção ----- */
const PERIODOS = [["Semanal", 7], ["Quinzenal", 15], ["Mensal", 30], ["Trimestral", 90], ["Semestral", 180], ["Anual", 365]];

const TIPO_MANUT = "Manutenção";
const mTipo = h("select", { name: "tipo" }, h("option", { value: TIPO_MANUT }, TIPO_MANUT));
const mComodos = h("input", { name: "comodos", placeholder: "ex.: Cozinha, Banheiro" });
const mChips = h("div", {});
const mCiclo = h("input", { name: "ciclo", type: "number", min: 7, max: 3650, inputmode: "numeric", required: true, value: 30 });
const mUltima = h("input", { name: "ultima", type: "date" });

const formManut = h("form", { class: "item editar" },
  h("div", { class: "linha" }, campo("Tarefa", h("input", { name: "nome", required: true, maxlength: 200, placeholder: "ex.: Limpar filtro do ar-condicionado" }))),
  h("div", { class: "linha" }, campo("Tipo", mTipo), campo("Cômodos (separe por vírgula)", mComodos)),
  mChips,
  h("div", { class: "linha" },
    campo("Prioridade", h("select", { name: "prioridade" }, ["Média", "Alta", "Baixa"].map((p) => h("option", { value: p }, p)))),
    campo("Repete a cada (dias)", mCiclo)),
  h("div", { class: "chips mini", role: "group", "aria-label": "Períodos comuns" },
    PERIODOS.map((p) => h("button", { type: "button", class: "chip", onclick: () => { mCiclo.value = p[1]; } }, p[0]))),
  h("div", { class: "linha" },
    campo("Última vez que fez (opcional)", mUltima),
    campo("Próximo vencimento (opcional)", h("input", { name: "venc", type: "date" }))),
  h("div", { class: "meta" }, "Sem vencimento: conta o ciclo a partir da última vez. Se nunca foi feita, vence hoje."),
  h("div", { class: "linha" }, h("button", { class: "btn" }, "Adicionar tarefa")));

const caixaManut = h("details", {}, h("summary", {}, "＋ Nova tarefa de manutenção"), formManut);
caixaManut.hidden = true;
$("app").before(caixaManut);

let assinaturaComodos = null;
function atualizaFormManut() {
  caixaManut.hidden = !(logado && temDados && aba === "manut");
  if (caixaManut.hidden) return;
  mUltima.max = D.hoje;
  const escolhido = mTipo.value || TIPO_MANUT;
  mTipo.replaceChildren(...[...new Set([TIPO_MANUT, ...D.tarefas.map((t) => t.tipo).filter(Boolean)])].map((x) => h("option", { value: x }, x)));
  mTipo.value = escolhido;
  const assinatura = [...new Set(D.tarefas.flatMap((t) => t.comodos))].sort().join("|");
  if (assinatura !== assinaturaComodos) {
    assinaturaComodos = assinatura;
    const chips = chipsComodos(mComodos);
    mChips.replaceChildren(...(chips ? [chips] : []));
  }
}

async function criarManut(ev) {
  ev.preventDefault();
  if (!temDados) return;
  const el = formManut.elements, v = Object.fromEntries(new FormData(formManut));
  const nome = v.nome.trim(), ciclo = Math.round(Number(v.ciclo));
  if (!nome) return mostrarErro("Informe o nome da tarefa.");
  if (!(ciclo >= MIN_MANUT && ciclo <= 3650)) return mostrarErro("Na manutenção, o ciclo deve ser de 7 a 3650 dias.");
  if (v.ultima && v.ultima > D.hoje) return mostrarErro("A última conclusão não pode estar no futuro.");
  const tipo = v.tipo;
  const comodos = [...new Set(listaComodos(v.comodos))];
  const venc = v.venc || (v.ultima ? somaDias(v.ultima, ciclo) : D.hoje);
  const envio = { nome, tipo, comodos, prioridade: v.prioridade, ciclo, venc, ultima: v.ultima || undefined };
  const tmp = { id: "tmp:" + ++seqTmp, nome, tipo, comodos, prioridade: v.prioridade, ciclo, ultima: v.ultima || null, venc, status: "A fazer", pend: true };
  inicioGravacao(); D.tarefas.push(tmp);
  tipoFiltro = "Todas"; sitFiltro = "Todas"; // para a tarefa nova não ficar escondida
  formManut.reset(); mTipo.value = TIPO_MANUT; render();
  try {
    const r = await chamar(R + "/criar", envio);
    troca(tmp.id, r.tarefa);
  } catch (e) {
    D.tarefas = D.tarefas.filter((t) => t.id !== tmp.id);
    if (!e.login && !el.nome.value) for (const [k, val] of Object.entries(v)) el[k].value = val;
    falhaGravacao("criar a tarefa " + nome, e);
  } finally { fimGravacao(); }
}
formManut.addEventListener("submit", criarManut);

const _renderTarefas = render;
render = function () { _renderTarefas(); atualizaFormManut(); };
const _loginTarefas = mostrarLogin;
mostrarLogin = function (msg) { formManut.reset(); caixaManut.open = false; caixaManut.hidden = true; _loginTarefas(msg); };
render();

/* ----- Meu dia + gráfico em dia x atrasadas ----- */
/* (o CSS que estava aqui foi para tarefas.css: a CSP não permite injetar <style>) */

const tDia = h("button", { role: "tab", id: "t-dia", "aria-selected": "false" }, "Meu dia");
$("t-hoje").before(tDia);

const diaBusca = h("input", { name: "nome", maxlength: 200, autocomplete: "off", placeholder: "Buscar ou criar tarefa", "aria-label": "Buscar ou criar tarefa", style: "flex:1 1 200px" });
const diaForm = h("form", { class: "novo" }, diaBusca, h("button", { class: "btn" }, "Criar"));
const diaVer = h("button", { type: "button", class: "btn sec peq" }, "Escolher das existentes");
const diaOpcoes = h("div", {});
const caixaDia = h("div", {}, diaForm, diaVer, diaOpcoes);
caixaDia.hidden = true;
$("app").before(caixaDia);

let listaAberta = false;
const noMeuDia = (t) => t.meuDia === D.hoje;
const temColuna = () => !D.tarefas.length || D.tarefas.some((t) => t.meuDia !== undefined);

function opcoesDia() {
  const q = diaBusca.value.trim().toLocaleLowerCase("pt-BR");
  diaVer.textContent = listaAberta ? "Fechar lista" : "Escolher das existentes";
  if (!q && !listaAberta) return diaOpcoes.replaceChildren();
  const lista = D.tarefas
    .filter((t) => !noMeuDia(t) && !t.pend && t.status !== "Feito" && [t.nome, t.tipo, ...t.comodos].join(" ").toLocaleLowerCase("pt-BR").includes(q))
    .sort((a, b) => (a.venc || "9999").localeCompare(b.venc || "9999"));
  diaOpcoes.replaceChildren(...(lista.length ? lista.map((t) => h("div", { class: "item dia-op" },
    h("div", { class: "corpo" }, h("div", { class: "nome" }, t.nome),
      h("div", { class: "meta" }, [t.ciclo ? "↻ " + nomeCiclo(t.ciclo) : "Pontual", t.venc ? (atrasada(t) ? "atrasada desde " : "vence ") + fmt(t.venc) : "sem data", t.tipo, ...t.comodos].filter(Boolean).join(" · "))),
    h("button", { type: "button", class: "btn sec peq", "aria-label": "Adicionar ao meu dia: " + t.nome, onclick: () => marcarDia(t.id, true) }, "＋ Meu dia")))
    : [h("p", { class: "vazio" }, q ? "Nenhuma tarefa encontrada. Toque em Criar para adicionar." : "Não há mais tarefas para adicionar.")]));
}

async function marcarDia(id, incluir) {
  const t = porId(id); if (!t || t.pend) return;
  inicioGravacao(); troca(id, { ...t, meuDia: incluir ? D.hoje : null, ...(t.ordem === undefined ? {} : { ordem: null }), pend: true }); render();
  try {
    const r = await chamar(R + "/meudia", { id, incluir });
    troca(id, r.tarefa);
  } catch (e) { troca(id, t); falhaGravacao("atualizar o Meu dia (" + t.nome + ")", e); }
  finally { fimGravacao(); }
}

async function criarNoDia(ev) {
  ev.preventDefault();
  const nome = diaBusca.value.trim();
  if (!temDados || !nome) return;
  if (!temColuna()) return mostrarErro('Crie no Notion a coluna "Meu dia", do tipo Data.');
  const tmp = { id: "tmp:" + ++seqTmp, nome, tipo: "", comodos: [], prioridade: "Alta", ciclo: null, ultima: null, venc: D.hoje, status: "A fazer", meuDia: D.hoje, pend: true };
  inicioGravacao(); D.tarefas.push(tmp); diaBusca.value = ""; render();
  try {
    const r = await chamar(R + "/criar", { nome, prioridade: "Alta", venc: D.hoje, meuDia: true });
    troca(tmp.id, r.tarefa);
  } catch (e) {
    D.tarefas = D.tarefas.filter((t) => t.id !== tmp.id);
    if (!e.login && !diaBusca.value) diaBusca.value = nome;
    falhaGravacao("criar a tarefa " + nome, e);
  } finally { fimGravacao(); }
}

function grafico() {
  const abertas = D.tarefas.filter((t) => t.status !== "Feito");
  const comData = abertas.filter((t) => t.venc), semData = abertas.length - comData.length;
  const chave = (cls) => h("span", { class: "g-chave " + cls, "aria-hidden": "true" });
  const linha = (nome, lista) => {
    if (!lista.length) return null;
    const ruins = lista.filter(atrasada).length, boas = lista.length - ruins;
    const parte = (n, cls, rot) => (n ? h("i", { class: cls, style: "flex:" + n + " 1 0", title: nome + ": " + n + " " + rot + " (" + Math.round((n / lista.length) * 100) + "%)" }) : null);
    return h("div", { class: "g-linha" },
      h("div", { class: "g-rotulo" }, h("b", {}, nome),
        h("span", {}, chave("g-ok"), "✓ " + boas + " em dia   ", chave("g-bad"), "▼ " + plural(ruins, "atrasada", "atrasadas"))),
      h("div", { class: "g-barra", role: "img", "aria-label": nome + ": " + boas + " em dia, " + ruins + " atrasadas" },
        parte(boas, "g-ok", "em dia"), parte(ruins, "g-bad", "atrasadas")));
  };
  return h("section", { class: "painel grafico" },
    h("h2", {}, "Em dia × atrasadas"),
    h("div", { class: "meta" }, "Tarefas em aberto com vencimento" + (semData ? " · " + semData + " sem data fora do gráfico" : "")),
    comData.length ? [linha("Todas", comData), linha("Rotina", comData.filter(ehRotina)), linha("Manutenção", comData.filter(ehManut)), linha("Pontuais", comData.filter((t) => !t.ciclo))]
      : h("p", { class: "vazio" }, "Nenhuma tarefa com vencimento."));
}

/* ----- ordenação do Meu dia: automática (vários critérios) ou manual (▲ ▼) ----- */
const MODOS_ORDEM = [["prioridade", "Prioridade"], ["venc", "Vencimento"], ["andamento", "Em andamento"], ["tipo", "Tipo"], ["nome", "Nome (A–Z)"], ["manual", "Manual"]];
const LS_ORD = "tarefas_ordem_modo", LS_MAN = "tarefas_ordem_manual";
let modoOrdem = (() => { try { const v = localStorage.getItem(LS_ORD); return MODOS_ORDEM.some((m) => m[0] === v) ? v : "prioridade"; } catch { return "prioridade"; } })();
let ultimaIds = []; // tarefas em aberto do Meu dia, na ordem exibida
let modoEscolhido = (() => { try { return localStorage.getItem(LS_ORD) !== null; } catch { return false; } })();
const salvaModo = () => { modoEscolhido = true; try { localStorage.setItem(LS_ORD, modoOrdem); } catch {} };
// a ordem manual vale só para o dia em que foi feita (o Meu dia recomeça vazio no dia seguinte).
// Com a coluna "Ordem do dia" (Número) no Notion ela é guardada lá e vale em todos os aparelhos;
// sem a coluna, fica só neste aparelho (localStorage).
const ordemNoNotion = () => D.tarefas.some((t) => t.ordem !== undefined);
const ordemSalva = () => {
  if (ordemNoNotion()) return D.tarefas.filter((t) => noMeuDia(t) && t.ordem != null).sort((a, b) => a.ordem - b.ordem).map((t) => t.id);
  try { const o = JSON.parse(localStorage.getItem(LS_MAN)); return o && o.hoje === D.hoje && Array.isArray(o.ids) ? o.ids : []; } catch { return []; }
};
let ordemFila = null, ordemEnviando = false;
async function sincOrdem(ids) {                    // envia só a última ordem pedida, uma requisição por vez
  ordemFila = ids;
  if (ordemEnviando) return;
  ordemEnviando = true; inicioGravacao();
  try { while (ordemFila) { const x = ordemFila; ordemFila = null; await chamar(R + "/ordemdia", { ids: x }); } }
  catch (e) { ordemFila = null; falhaGravacao("salvar a ordem do Meu dia", e); }
  finally { ordemEnviando = false; fimGravacao(); }
}
function gravaOrdem(ids) {
  ids = ids.filter((id) => !String(id).startsWith("tmp:"));
  if (ordemNoNotion()) {
    D.tarefas.forEach((t) => { const i = ids.indexOf(t.id); if (i >= 0 && t.ordem !== undefined) t.ordem = i; });
    salvaCache(); sincOrdem(ids);
  } else { try { localStorage.setItem(LS_MAN, JSON.stringify({ hoje: D.hoje, ids })); } catch {} }
}

// concluídas sempre por último; depois o critério escolhido, com desempates
function comparador(feita, ordem) {
  const prio = (a, b) => (ordem[a.prioridade] ?? 3) - (ordem[b.prioridade] ?? 3);
  const venc = (a, b) => (a.venc || "9999-99-99").localeCompare(b.venc || "9999-99-99"); // mais atrasadas primeiro; sem data por último
  const nome = (a, b) => a.nome.localeCompare(b.nome, "pt-BR");
  const and = (a, b) => (a.status === "Fazendo" ? 0 : 1) - (b.status === "Fazendo" ? 0 : 1);
  const tipo = (a, b) => (a.tipo ? 0 : 1) - (b.tipo ? 0 : 1) || a.tipo.localeCompare(b.tipo, "pt-BR");
  const man = ordemSalva(), pos = (t) => { const i = man.indexOf(t.id); return i < 0 ? 1e9 : i; };
  const criterios = {
    prioridade: [prio, venc, nome], venc: [venc, prio, nome], andamento: [and, prio, venc, nome],
    tipo: [tipo, prio, venc, nome], nome: [nome], manual: [(a, b) => pos(a) - pos(b), prio, venc, nome],
  }[modoOrdem];
  return (a, b) => {
    const f = feita(a) - feita(b); if (f) return f;
    for (const c of criterios) { const r = c(a, b); if (r) return r; }
    return 0;
  };
}
function escolheOrdem(v) {
  if (v === "manual" && !ordemSalva().length) gravaOrdem(ultimaIds); // primeira vez: parte da ordem que está na tela
  modoOrdem = v; salvaModo(); render();
}
function fixarOrdem() { gravaOrdem(ultimaIds); modoOrdem = "manual"; salvaModo(); render(); }
function mover(id, delta) {
  const ids = ultimaIds.slice(), i = ids.indexOf(id), j = i + delta;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  gravaOrdem(ids); render();
  // o botão é recriado: devolve o foco a ele (ou ao oposto, se chegou ao fim da lista)
  const b = document.querySelector('[data-mv="' + id + ':' + delta + '"]:not([disabled])') || document.querySelector('[data-mv="' + id + ':' + (-delta) + '"]:not([disabled])');
  if (b) b.focus();
}
function botoesMover(t) {
  const i = ultimaIds.indexOf(t.id);
  const b = (delta, txt, rot) => h("button", { type: "button", class: "btn sec peq", "data-mv": t.id + ":" + delta,
    disabled: t.pend || i + delta < 0 || i + delta >= ultimaIds.length ? "" : false, "aria-label": rot + ": " + t.nome, onclick: () => mover(t.id, delta) }, txt);
  return h("div", { class: "mover" }, b(-1, "▲", "Mover para cima"), b(1, "▼", "Mover para baixo"));
}
/* ----- arrastar para reordenar (mouse e toque, via Pointer Events) -----
   O item arrastado nunca sai do DOM durante o gesto (mover o nó faz o navegador perder o toque):
   só recebe translateY; os vizinhos se deslocam; a ordem é gravada ao soltar. */
let arrastando = false;
function alcaArrastar(t) {
  const a = h("div", { class: "alca", role: "presentation", title: "Arrastar para reordenar", "aria-hidden": "true" }, "⠿");
  a.addEventListener("pointerdown", (ev) => iniciaArraste(ev, a.closest(".item")));
  a.addEventListener("contextmenu", (e) => e.preventDefault());
  return a;
}
function iniciaArraste(ev, item) {
  if (!item || arrastando || (ev.pointerType === "mouse" && ev.button !== 0)) return;
  ev.preventDefault();
  const caixa = item.parentElement, lista = [...caixa.querySelectorAll(":scope > [data-arr]")], i0 = lista.indexOf(item);
  if (i0 < 0) return;
  const y0 = ev.clientY, sc0 = window.scrollY, id = ev.pointerId;
  const rs = lista.map((el) => el.getBoundingClientRect());
  const centros = rs.map((r) => r.top + sc0 + r.height / 2);        // em coordenadas do documento
  const desloca = rs[i0].height + (parseFloat(getComputedStyle(item).marginBottom) || 0);
  let y = y0, alvo = i0, raf = 0;
  arrastando = true; item.classList.add("arrastado"); document.body.classList.add("arrastando");

  const atualiza = () => {
    const dy = y - y0 + (window.scrollY - sc0);
    item.style.transform = "translateY(" + dy + "px)";
    const c = centros[i0] + dy;
    alvo = 0; lista.forEach((_, j) => { if (j !== i0 && centros[j] < c) alvo++; });
    lista.forEach((el, j) => {
      if (j === i0) return;
      const d = i0 < alvo && j > i0 && j <= alvo ? -desloca : i0 > alvo && j >= alvo && j < i0 ? desloca : 0;
      el.style.transform = d ? "translateY(" + d + "px)" : "";
    });
  };
  const loop = () => {                                               // rola a página ao arrastar perto da borda
    const borda = 80, max = 18;
    const v = y < borda ? -Math.ceil(max * Math.min(1, (borda - y) / borda)) : y > innerHeight - borda ? Math.ceil(max * Math.min(1, (y - (innerHeight - borda)) / borda)) : 0;
    if (v) window.scrollBy(0, v);
    atualiza(); raf = requestAnimationFrame(loop);
  };
  const mover = (e) => { if (e.pointerId === id) { y = e.clientY; if (e.pointerType === "mouse" && e.buttons === 0) fim(e, false); } };
  const soltou = (e) => { if (e.pointerId === id) fim(e, false); };
  const cancelou = (e) => { if (e.pointerId === id) fim(e, true); };
  const fim = (e, cancela) => {
    if (!arrastando) return;
    arrastando = false; cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltou);
    window.removeEventListener("pointercancel", cancelou); window.removeEventListener("blur", sair);
    lista.forEach((el) => { el.style.transform = ""; });
    item.classList.remove("arrastado"); document.body.classList.remove("arrastando");
    if (!cancela && alvo !== i0) {
      const ids = lista.map((el) => el.dataset.arr); ids.splice(alvo, 0, ids.splice(i0, 1)[0]);
      gravaOrdem(ids); ultimaIds = ids; modoOrdem = "manual"; salvaModo();
    }
    render();
  };
  const sair = () => fim(null, true);
  window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltou);
  window.addEventListener("pointercancel", cancelou); window.addEventListener("blur", sair);
  raf = requestAnimationFrame(loop);
}
function barraOrdem(n) {
  if (n < 2) return null;
  return h("div", {},
    h("div", { class: "filtro" }, "Ordenar por"),
    h("div", { class: "chips", role: "group", "aria-label": "Ordenar o Meu dia" },
      MODOS_ORDEM.map(([v, t]) => h("button", { type: "button", class: "chip", "aria-pressed": String(v === modoOrdem), onclick: () => escolheOrdem(v) }, t))),
    modoOrdem === "manual"
      ? h("div", { class: "meta", style: "margin:-6px 0 12px" }, "Arraste pela alça ⠿ (ou use ▲ e ▼) para mover. A ordem manual vale só para hoje" + (ordemNoNotion() ? " e é salva em todos os seus aparelhos." : ' e fica neste aparelho. Para valer em todos, crie no Notion a coluna "Ordem do dia", do tipo Número.'))
      : h("div", { style: "margin:-6px 0 12px" }, h("button", { type: "button", class: "btn sec peq", onclick: fixarOrdem }, "Usar esta ordem como manual"), h("span", { class: "meta" }, "  ou arraste uma tarefa pela alça ⠿")));
}
/* (o CSS que estava aqui foi para tarefas.css: a CSP não permite injetar <style>) */

function telaDia() {
  const doDia = D.tarefas.filter(noMeuDia);
  if (!modoEscolhido && ordemSalva().length) modoOrdem = "manual"; // aparelho novo: já mostra a ordem manual que existe
  const feita = (t) => feitaHoje(t) || t.status === "Feito";
  const ordem = { Alta: 0, "Média": 1, Baixa: 2 };
  doDia.sort(comparador(feita, ordem));
  ultimaIds = doDia.filter((t) => !feita(t)).map((t) => t.id);
  const n = doDia.filter(feita).length;
  $("resumo").textContent = doDia.length ? n + " de " + doDia.length + " do meu dia concluídas" : "Seu dia está em branco.";
  const itens = doDia.map((t) => {
    const el = itemHoje(t);
    const aberta = editId !== t.id && !feita(t) && ultimaIds.length > 1;
    if (aberta) { el.dataset.arr = t.id; if (!t.pend) el.prepend(alcaArrastar(t)); }
    if (editId !== t.id && modoOrdem === "manual" && !feita(t)) el.append(botoesMover(t));
    if (editId !== t.id) el.append(h("button", { type: "button", class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Tirar do meu dia: " + t.nome, title: "Tirar do meu dia", onclick: () => marcarDia(t.id, false) }, "✕"));
    return el;
  });
  const aviso = temColuna() ? null : h("div", { class: "erro" }, 'Para usar o Meu dia, crie na base de tarefas do Notion uma coluna chamada "Meu dia", do tipo Data. Depois toque em Atualizar.');
  return [aviso, barraOrdem(doDia.length), ...(itens.length ? itens : [h("p", { class: "vazio" }, "Adicione acima o que é prioridade hoje.")]), grafico()].filter(Boolean);
}

const _renderBase = render;
render = function () {
  if (!logado || !temDados || arrastando) return;
  const dia = aba === "dia";
  tDia.setAttribute("aria-selected", String(dia));
  caixaDia.hidden = !dia;
  if (!dia) return _renderBase();
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-hoje").setAttribute("aria-selected", "false");
  $("t-manut").setAttribute("aria-selected", "false");
  $("t-analises").setAttribute("aria-selected", "false");
  $("novo").hidden = true;
  atualizaFormManut();
  opcoesDia();
  $("app").replaceChildren(...telaDia());
};
const _loginBase = mostrarLogin;
mostrarLogin = function (msg) { diaForm.reset(); listaAberta = false; diaOpcoes.replaceChildren(); caixaDia.hidden = true; _loginBase(msg); };
tDia.onclick = () => { aba = "dia"; fecharEdicao(); render(); };
diaForm.addEventListener("submit", criarNoDia);
diaBusca.addEventListener("input", opcoesDia);
diaVer.onclick = () => { listaAberta = !listaAberta; opcoesDia(); };
// virou o dia com a página aberta: recarrega, e o Meu dia começa vazio
setInterval(() => { if (logado && temDados && D.hoje !== hojeBR()) carregar(true); }, 60000);
aba = "dia";
tDia.setAttribute("aria-selected", "true");
$("t-hoje").setAttribute("aria-selected", "false");
render();
