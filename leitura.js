// ===== Configuração =====
const API = ""; // o site e a API ficam no mesmo endereço
const R = "/api/leitura";
const CACHE = "leitura_pag_cache", ULT = "leitura_ult_gravacao", PEND = "tempo_status_pend";
const STATUS = ["Quero ler", "Lendo", "Lido"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// ===== Estado =====
let D = { hoje: "", livros: [], sessoes: [], metas: { dia: 20, mes: null, ano: null, livros: {} }, minPorPagina: 2 };
let aba = "metas", statusFiltro = "Todos", janAnalise = 30;
let editLivro = null, formAtual = null; // o formulário de meta do livro é reaproveitado entre redesenhos
let formMetas = null;                  // idem para o formulário das metas gerais
let logado = true, temDados = false;
let pendentes = 0, versao = 0, recarregar = false, seqTmp = 0, msgCarga = "", reenviando = false;
const abertos = new Set(); // blocos recolhíveis que o usuário abriu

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
const n1 = (x) => (Math.round(x * 10) / 10).toLocaleString("pt-BR");
const plural = (n, s, p) => `${n} ${Math.abs(n) === 1 ? s : p}`;
const pag = (n) => plural(n, "página", "páginas");
const ultimoDiaDoMes = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10); // mes de 1 a 12
const livroPor = (id) => D.livros.find((l) => l.id === id);

// ===== Cache local (só vale para o mesmo dia) =====
function lerCache() {
  try {
    if (localStorage.getItem("tempo_logado") === "false") return null;
    const c = JSON.parse(localStorage.getItem(CACHE));
    return c && c.hoje === hojeBR() && Array.isArray(c.livros) && Array.isArray(c.sessoes) && c.metas ? c : null;
  } catch { return null; }
}
function salvaCache() {
  if (!logado || !temDados) return;
  const sessoes = D.sessoes.filter((s) => !String(s.id).startsWith("tmp:"));
  try { localStorage.setItem(CACHE, JSON.stringify({ ...D, sessoes })); } catch {}
}
function limpaCacheLocal() { try { localStorage.removeItem(CACHE); } catch {} }
const marcaGravacao = () => { try { localStorage.setItem(ULT, String(Date.now())); } catch {} };
const gravouHaPouco = () => { try { return Date.now() - Number(localStorage.getItem(ULT) || 0) < 60000; } catch { return true; } };

// Mudanças de status de livro que o servidor não conseguiu fazer (ficam na fila até dar certo)
const filaPend = () => { try { return JSON.parse(localStorage.getItem(PEND)) || {}; } catch { return {}; } };
const gravaFila = (f) => { try { localStorage.setItem(PEND, JSON.stringify(f)); } catch {} };
const guardaPendente = (id, status) => gravaFila({ ...filaPend(), [id]: status });
const tiraPendente = (id) => { const f = filaPend(); delete f[id]; gravaFila(f); };

// ===== API =====
async function chamar(caminho, corpo, metodo) {
  const grava = metodo && metodo !== "GET";
  if (grava) marcaGravacao();
  let r;
  try {
    r = await fetch(API + caminho, {
      method: metodo || "GET", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(20000) : undefined,
    });
  } catch { throw new Error("Sem conexão com o servidor"); }
  finally { if (grava) marcaGravacao(); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { mostrarLogin("Sessão expirada. Entre novamente."); const e = new Error("Sessão expirada. Entre novamente."); e.login = true; throw e; }
  if (!r.ok) throw new Error(d.erro || "Falha na conexão (" + r.status + ")");
  return d;
}
function mostrarLogin(msg) {
  logado = false; temDados = false; editLivro = null; formAtual = null; formMetas = null;
  D = { hoje: hojeBR(), livros: [], sessoes: [], metas: { dia: 20, mes: null, ano: null, livros: {} }, minPorPagina: 2 };
  limpaCacheLocal();
  $("resumo").textContent = "";
  $("novo").reset(); $("novo").hidden = true; $("estima").hidden = true;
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
    try { localStorage.setItem("tempo_logado", "true"); } catch {} // mantém os outros sites cientes da sessão
    logado = true; mostrarErro(null);
    $("app").replaceChildren(h("p", { class: "vazio" }, "Carregando…"));
    carregar();
  } catch { btn.disabled = false; mostrarLogin("Sem conexão com o servidor."); }
}
async function sair() {
  try { await fetch(API + "/api/sair", { method: "POST", credentials: "same-origin" }); } catch {}
  try { localStorage.setItem("tempo_logado", "false"); localStorage.removeItem(PEND); } catch {}
  mostrarLogin("");
  mostrarErro(null);
}
function mostrarErro(e) { $("erro").replaceChildren(e ? h("div", { class: "erro", role: "alert" }, h("span", {}, e.message || e), h("button", { type: "button", class: "fechar", "aria-label": "Fechar aviso", onclick: () => mostrarErro(null) }, "✕")) : ""); }
const erroAtual = () => $("erro").querySelector("span")?.textContent;

// Atualiza em segundo plano. Respostas que cruzam com uma gravação são descartadas e pedidas de novo.
async function carregar(forcar) {
  const marca = versao;
  try {
    const novo = await chamar(R + (forcar === true || gravouHaPouco() ? "?fresco=1" : ""));
    if (!logado) return;
    if (pendentes) { recarregar = true; return; }
    if (marca !== versao) return carregar(forcar);
    D = { ...D, ...novo }; temDados = true; salvaCache();
    if (erroAtual() === msgCarga) mostrarErro(null);
    render();
    reenviaStatus();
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

// Refaz mudanças de status que ficaram pendentes (o servidor ajusta o status ao registrar leitura)
async function reenviaStatus() {
  if (reenviando) return;
  const fila = Object.entries(filaPend());
  if (!fila.length) return;
  reenviando = true;
  let mudou = false;
  for (const [id, status] of fila) {
    try { await chamar("/api/livro", { id, status }, "PATCH"); tiraPendente(id); mudou = true; }
    catch (e) { if (e.message === "Registro não encontrado") tiraPendente(id); if (e.login) break; }
  }
  reenviando = false;
  if (mudou && logado) carregar(true);
}

// ===== Regras de leitura =====
function paginasPorDia() {
  const mp = {};
  for (const s of D.sessoes) if (s.paginas > 0) { const d = String(s.data).slice(0, 10); mp[d] = (mp[d] || 0) + s.paginas; }
  return mp;
}
const lidasEntre = (pd, ini, fim) => Object.entries(pd).reduce((a, [d, v]) => a + (d >= ini && d <= fim ? v : 0), 0);
function sequencia(pd) {
  let n = 0, d = pd[D.hoje] ? D.hoje : somaDias(D.hoje, -1);
  while (pd[d]) { n++; d = somaDias(d, -1); }
  return n;
}
// mesma regra do servidor: média das sessões com minutos e páginas; sem histórico, o padrão
function ritmoMinPag() {
  let m = 0, p = 0;
  for (const s of D.sessoes) if (s.minutos > 0 && s.paginas > 0) { m += s.minutos; p += s.paginas; }
  return p ? m / p : D.minPorPagina || 2;
}
const lidasDoLivro = (l) => (l.status === "Lido" ? l.paginas : D.sessoes.filter((s) => s.livro === l.id).reduce((a, s) => a + s.paginas, 0));

function plano(ini, fim, meta, lidas, hoje, lidasHoje) {
  const total = dias(ini, fim) + 1;
  const passou = hoje > fim, futuro = hoje < ini;
  const d = passou ? total : futuro ? 0 : dias(ini, hoje) + 1;
  const diasRest = passou ? 0 : futuro ? total : total - d + 1;
  const q = meta / total;
  const e1 = passou ? meta : q * d, e0 = passou ? meta : q * Math.max(0, d - 1), eps = 1e-6;
  const atrasadas = Math.max(0, Math.ceil(e0 - lidas - eps));
  const acima = Math.max(0, Math.floor(lidas - e1 + eps));
  const falta = Math.max(0, meta - lidas);
  return {
    ini, fim, meta, lidas, lidasHoje, total, d, passou, futuro, diasRest, q, e0, e1, atrasadas, acima, falta,
    hojeFalta: !atrasadas && !acima && lidas < e1 ? Math.ceil(e1 - lidas - eps) : 0,
    ritmoNec: diasRest ? Math.max(0, meta - (lidas - lidasHoje)) / diasRest : null,
    ritmoAtual: d > 0 ? lidas / d : 0,
  };
}
function estadoPlano(p) {
  if (p.lidas >= p.meta) return { nivel: "ok", texto: p.lidas > p.meta ? `✅ Meta cumprida · ${pag(p.lidas - p.meta)} além da meta` : "✅ Meta cumprida" };
  if (p.passou) return { nivel: "ruim", texto: `⌛ Prazo encerrado · faltaram ${pag(p.falta)}` };
  if (p.futuro) return { nivel: "ok", texto: `Começa em ${fmt(p.ini)}` };
  if (p.atrasadas > 0) return { nivel: p.atrasadas <= 2 * p.q ? "media" : "ruim", texto: `⚠️ ${pag(p.atrasadas)} atrasadas` };
  if (p.acima > 0) return { nivel: "ok", texto: `🚀 ${pag(p.acima)} acima da meta` };
  return { nivel: "ok", texto: "✅ Em dia" + (p.hojeFalta ? ` · leia ${pag(p.hojeFalta)} hoje para fechar o dia` : "") };
}

function ritmoVisual(p) {
  if (p.futuro || p.passou || p.lidas >= p.meta) return null;
  const nec = Math.ceil(p.ritmoNec * 10) / 10, mx = Math.max(nec, p.q, p.ritmoAtual, 1);
  const lin = (rot, v, cor) => h("div", { class: "ritmo-lin" }, h("span", { class: "ritmo-r" }, rot),
    h("div", { class: "regua ritmo-b", "aria-hidden": "true" }, h("i", { style: `width:${v ? Math.max(2, Math.round((v / mx) * 100)) : 0}%;background:${cor}` })),
    h("b", { class: "ritmo-v" }, n1(v)));
  return h("div", { class: "ritmo" },
    h("div", { class: "ritmo-cab" }, h("span", { class: "mut" }, "Páginas por dia"), h("span", { class: "chip-d" }, plural(p.diasRest, "dia restante", "dias restantes"))),
    lin("Necessário", nec, nec > p.ritmoAtual + 1e-9 ? "var(--warn)" : "var(--ok)"),
    lin("Plano", p.q, "var(--mute)"),
    lin("Seu ritmo", p.ritmoAtual, "var(--primary)"),
    h("div", { class: "linha-info mut" }, `Ritmo ideal: ${Math.round(p.e0)} páginas lidas até ontem e ${Math.round(p.e1)} até hoje`));
}

// ===== Telas =====
const regua = (pct, marca) => h("div", { class: "regua", "aria-hidden": "true" }, h("i", { "data-w": String(Math.max(0, Math.min(100, pct))) }), marca != null ? h("b", { class: "marca", "data-w": String(Math.max(0, Math.min(100, marca))) }) : null);
const numero = (n, rot, cls) => h("div", {}, h("b", { class: cls || "" }, n), h("span", {}, rot));

function painelPeriodo(titulo, sub, ini, fim, meta, pd) {
  if (!meta) return h("div", { class: "painel neutro" }, h("div", { class: "topo" }, h("span", { class: "tit" }, titulo)),
    h("div", { class: "linha-info mut" }, "Meta não definida. Use “Definir metas” abaixo."));
  const p = plano(ini, fim, meta, lidasEntre(pd, ini, fim), D.hoje, pd[D.hoje] || 0);
  const est = estadoPlano(p);
  const proj = p.d > 0 && !p.passou ? Math.round((p.lidas / p.d) * p.total) : null;
  return h("div", { class: "painel " + (est.nivel === "ok" ? "" : est.nivel) },
    h("div", { class: "topo" }, h("span", { class: "tit" }, titulo, h("small", {}, sub))),
    h("div", { class: "numeros" },
      numero(p.lidas, "lidas"), numero(p.meta, "meta"),
      numero(p.atrasadas, "atrasadas", p.atrasadas ? "ruim" : "zero"), numero(p.acima, "acima da meta", p.acima ? "bom" : "zero")),
    regua(Math.round((p.lidas / p.meta) * 100), (p.e1 / p.meta) * 100),
    h("div", { class: "linha-info estado " + est.nivel }, est.texto),
    ritmoVisual(p),
    proj != null && p.lidas < p.meta ? h("div", { class: "linha-info mut" }, `Projeção no ritmo atual: ${proj} páginas no período (${proj >= p.meta ? "bate a meta" : `${pag(p.meta - proj)} a menos que a meta`})`) : null);
}

function painelHoje(pd) {
  const feitas = pd[D.hoje] || 0, dia = D.metas.dia, pct = Math.round((feitas / dia) * 100), seq = sequencia(pd);
  return h("div", { class: "painel " + (feitas >= dia ? "" : "neutro") },
    h("div", { class: "hoje-box" },
      h("div", { class: "anel" + (feitas >= dia ? " ok" : ""), style: `--p:${Math.min(100, pct)}`, role: "img", "aria-label": `${pct}% da meta diária` }, h("span", {}, pct + "%")),
      h("div", { class: "hoje-txt" },
        h("b", { class: "grande" }, `${feitas} / ${dia}`, h("small", {}, " páginas hoje")),
        h("span", { class: "chip-d" + (seq ? " ok" : "") }, `🔥 ${plural(seq, "dia seguido", "dias seguidos")}`))),
    h("div", { class: "linha-info mut" }, feitas >= dia ? `✅ Meta diária batida${feitas > dia ? ` · +${feitas - dia}` : ""}` : `Faltam ${pag(dia - feitas)} para a meta diária`));
}

function graficoDias(pd) {
  const lista = Array.from({ length: 14 }, (_, i) => somaDias(D.hoje, i - 13));
  const v = lista.map((x) => pd[x] || 0), max = Math.max(D.metas.dia, ...v), soma = v.reduce((a, x) => a + x, 0);
  const ativos = v.filter((x) => x > 0);
  const GL = { ok: ["✓", "Em dia", "bateu a meta"], atrasada: ["▼", "Atrasada", "abaixo da meta"], andamento: ["…", "Em andamento", "hoje"] };
  const estado = (dia, n) => (n >= D.metas.dia ? "ok" : dia === D.hoje ? "andamento" : "atrasada");
  const caixa = h("div", { class: "barras", role: "group", "aria-label": "Páginas lidas nos últimos 14 dias" },
    lista.map((x, i) => { const k = estado(x, v[i]);
      return h("div", { class: "coluna", title: `${fmt(x)}: ${pag(v[i])} (meta ${D.metas.dia}) · ${GL[k][1]}` },
        h("div", { class: "topo-barra" }, h("i", { class: v[i] >= D.metas.dia ? "bateu" : "", style: `height:${(v[i] / max) * 100}%` })),
        h("span", {}, x.slice(8)),
        h("span", { class: "gl " + k, "aria-label": GL[k][1] }, GL[k][0])); }));
  const leg = h("div", { class: "leg" }, ["ok", "atrasada", "andamento"].map((k) => h("span", {}, h("b", { class: "gl " + k, "aria-hidden": "true" }, GL[k][0]), `${GL[k][1]} (${GL[k][2]})`)));
  return [h("h2", {}, "Últimos 14 dias"), h("div", { class: "painel" }, caixa, leg,
    h("div", { class: "linha-info mut" }, `Média: ${n1(soma / 14)} págs/dia · ${n1(v.slice(7).reduce((a, x) => a + x, 0) / 7)} nos últimos 7 · ${n1(ativos.length ? soma / ativos.length : 0)} nos dias em que leu. Barra cheia = meta diária batida.`))];
}

function resumoEstante() {
  const concl = D.livros.filter((l) => l.status === "Lido").length, tot = D.livros.reduce((a, l) => a + l.paginas, 0);
  const lidas = D.livros.reduce((a, l) => a + Math.min(l.paginas, lidasDoLivro(l)), 0);
  const pL = D.livros.length ? Math.round((concl / D.livros.length) * 100) : 0, pP = tot ? Math.round((lidas / tot) * 100) : 0;
  const pd = paginasPorDia(), sem = Array.from({ length: 14 }, (_, i) => somaDias(D.hoje, i - 13)).filter((x) => !pd[x]).length;
  const linha = (a, b) => h("div", { class: "meta", style: "display:flex;justify-content:space-between;gap:8px;margin:4px 0" }, h("span", {}, a), h("span", {}, b));
  return [h("h2", {}, "Resumo da leitura"), h("div", { class: "painel neutro" },
    linha("Dias sem leitura (últimos 14, contando hoje)", h("b", {}, sem)),
    h("div", { class: "tira", role: "img", "aria-label": `${14 - sem} de 14 dias com leitura` }, Array.from({ length: 14 }, (_, i) => { const d = somaDias(D.hoje, i - 13); return h("i", { class: pd[d] ? "on" : "", title: `${fmt(d)}: ${pag(pd[d] || 0)}` }); })),
    linha("Livros concluídos", [h("b", {}, concl), ` de ${D.livros.length}`]), regua(pL),
    linha("Páginas da estante", [h("b", {}, lidas), ` de ${tot} (${pP}%)`]), regua(pP))];
}

function historicoMensal(pd) {
  const ano = D.hoje.slice(0, 4), mAtual = Number(D.hoje.slice(5, 7)), meta = D.metas.mes;
  const linhas = [];
  for (let m = mAtual; m >= 1; m--) {
    const ini = `${ano}-${String(m).padStart(2, "0")}-01`, fim = ultimoDiaDoMes(Number(ano), m), lidas = lidasEntre(pd, ini, fim);
    linhas.push(h("div", { class: "mes-linha" + (m === mAtual ? " atual" : "") },
      h("span", {}, MESES[m - 1].slice(0, 3)),
      meta ? h("div", { class: "regua", style: "margin:0" }, h("i", { style: `width:${Math.min(100, (lidas / meta) * 100)}%;background:${lidas >= meta ? "var(--ok)" : "var(--primary)"}` })) : h("span", {}),
      h("span", {}, meta ? `${lidas} / ${meta}${lidas >= meta ? " ✓" : ""}` : `${lidas}`)));
  }
  return linhas;
}

const detalhes = (chave, titulo, filhos, abrirSempre) => h("details", { open: abertos.has(chave) || abrirSempre ? "" : false, ontoggle: (e) => { if (e.target.isConnected) e.target.open ? abertos.add(chave) : abertos.delete(chave); } }, h("summary", {}, titulo), ...filhos);

function formDeMetas() {
  if (!formMetas) {
    const campoN = (rot, nome, ph) => h("label", {}, rot, h("input", { name: nome, type: "number", min: 1, max: 1000000, inputmode: "numeric", placeholder: ph, oninput: () => { formMetas.dataset.sujo = "1"; } }));
    formMetas = h("form", { class: "metas", onsubmit: salvarMetas },
      campoN("Meta diária (páginas)", "dia", "ex.: 20"), campoN("Meta do mês (páginas)", "mes", "vazio = sem meta"), campoN("Meta do ano (páginas)", "ano", "vazio = sem meta"),
      h("button", { class: "btn" }, "Salvar metas"));
  }
  if (!formMetas.dataset.sujo && !formMetas.contains(document.activeElement)) {
    const f = formMetas.elements, m = D.metas;
    f.dia.value = m.dia || ""; f.mes.value = m.mes || ""; f.ano.value = m.ano || "";
  }
  return formMetas;
}
async function salvarMetas(ev) {
  ev.preventDefault();
  const f = ev.target.elements, corpo = {};
  corpo.dia = Math.round(Number(f.dia.value));
  if (!(corpo.dia >= 1)) return mostrarErro("A meta diária deve ser de pelo menos 1 página.");
  for (const [k, nome] of [["mes", "mensal"], ["ano", "anual"]]) {
    const s = f[k].value.trim();
    corpo[k] = s === "" ? null : Math.round(Number(s));
    if (corpo[k] !== null && !(corpo[k] >= 1)) return mostrarErro(`A meta ${nome} deve ser de pelo menos 1 página (ou deixe vazio).`);
  }
  const btn = ev.target.querySelector("button"); btn.disabled = true;
  inicioGravacao();
  try {
    const r = await chamar(R + "/metas", corpo, "PUT");
    D.metas = r.metas; delete formMetas.dataset.sujo; abertos.delete("metas");
  } catch (e) { if (!e.login) { recarregar = true; mostrarErro(e); } }
  finally { btn.disabled = false; fimGravacao(); }
}

function telaMetas() {
  const pd = paginasPorDia(), hoje = D.hoje, ano = Number(hoje.slice(0, 4)), mes = Number(hoje.slice(5, 7));
  const feitas = pd[hoje] || 0;
  $("resumo").textContent = `${feitas} de ${D.metas.dia} páginas hoje · ${plural(sequencia(pd), "dia seguido", "dias seguidos")}`;
  const iniMes = `${hoje.slice(0, 8)}01`, fimMes = ultimoDiaDoMes(ano, mes);
  return [
    painelHoje(pd),
    h("h2", {}, "Meta do mês"),
    painelPeriodo(MESES[mes - 1][0].toUpperCase() + MESES[mes - 1].slice(1), `dia ${Number(hoje.slice(8))} de ${Number(fimMes.slice(8))}`, iniMes, fimMes, D.metas.mes, pd),
    h("h2", {}, "Meta do ano"),
    painelPeriodo(String(ano), `dia ${dias(`${ano}-01-01`, hoje) + 1} de ${dias(`${ano}-01-01`, `${ano}-12-31`) + 1}`, `${ano}-01-01`, `${ano}-12-31`, D.metas.ano, pd),
    ...graficoDias(pd),
    ...resumoEstante(),
    detalhes("hist", "Páginas por mês neste ano", historicoMensal(pd)),
    detalhes("metas", "Definir metas", [formDeMetas()], !D.metas.mes || !D.metas.ano),
  ];
}

// ----- Capa do livro (envio de imagem) -----
async function reduzImagem(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error("Escolha um arquivo de imagem.");
  const bmp = typeof createImageBitmap === "function" ? await createImageBitmap(file).catch(() => null) : null;
  let img = bmp;
  if (!img) img = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error("Não foi possível ler a imagem.")); }; i.src = u; });
  const w0 = img.width, h0 = img.height, k = Math.min(1, 480 / Math.max(w0, h0));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  if (bmp && bmp.close) bmp.close();
  let q = 0.85, url = c.toDataURL("image/jpeg", q);
  while (url.length > 700000 && q > 0.4) { q -= 0.15; url = c.toDataURL("image/jpeg", q); }
  if (url.length > 900000) throw new Error("Imagem grande demais. Escolha uma menor.");
  return url;
}
const capaSrc = (l) => `/api/capa?id=${encodeURIComponent(l.id)}&v=${encodeURIComponent(l.capa)}`;
async function gravaCapa(l, imagem, el) {
  if (el) { el.classList.add("enviando"); el.setAttribute("aria-busy", "true"); }
  inicioGravacao();
  try {
    const r = await chamar("/api/livro/capa", { id: l.id, imagem }, "PUT");
    l.capa = r.capa || null; salvaCache();
  } catch (e) { if (!e.login) mostrarErro(e); }
  finally { fimGravacao(); render(); }
}
function escolherCapa(l, el) {
  const inp = h("input", { type: "file", accept: "image/*", style: "display:none" });
  inp.addEventListener("change", async () => {
    const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
    try { await gravaCapa(l, await reduzImagem(f), el); } catch (e) { mostrarErro(e); }
  });
  document.body.append(inp); inp.click();
}

// ----- Livros -----
const fecharEdicao = () => { editLivro = null; formAtual = null; };
const campo = (rot, el) => h("label", {}, rot, el);

function formMeta(l) {
  if (formAtual?.dataset.id === l.id) return formAtual;
  const m = D.metas.livros[l.id];
  const ini = h("input", { name: "inicio", type: "date", value: m?.inicio || D.hoje, required: true });
  const fim = h("input", { name: "fim", type: "date", value: m?.fim || "", required: true });
  const sugestoes = h("div", { class: "chips mini", role: "group", "aria-label": "Prazos sugeridos" },
    [["1 semana", 7], ["2 semanas", 14], ["1 mês", 30], ["2 meses", 60]].map(([t, n]) => h("button", { type: "button", class: "chip", onclick: () => { fim.value = somaDias(D.hoje, n); } }, t)));
  const f = h("form", { class: "item editar", "data-id": l.id },
    h("div", { class: "nome" }, "Meta de leitura: " + l.titulo),
    h("div", { class: "linha" }, campo("Começa em", ini), campo("Terminar até", fim)),
    sugestoes,
    h("div", { class: "meta" }, `O livro tem ${pag(l.paginas)}. As páginas lidas antes da data de início não entram no ritmo.`),
    h("div", { class: "linha" },
      h("button", { class: "btn" }, "Salvar meta"),
      h("button", { type: "button", class: "btn sec", onclick: () => { fecharEdicao(); render(); } }, "Cancelar"),
      m ? h("button", { type: "button", class: "btn perigo", onclick: (e) => confirmar(e.currentTarget, () => removerMeta(l.id)) }, "Remover meta") : null));
  f.addEventListener("submit", (e) => salvarMetaLivro(e, l.id));
  formAtual = f;
  return f;
}
function confirmar(btn, fn) {
  if (btn.dataset.c === "1") { btn._desarma(); return fn(); }
  const orig = btn.textContent, fora = (e) => { if (!btn.contains(e.target)) btn._desarma(); };
  btn.dataset.c = "1"; btn.textContent = "Confirmar?"; btn.classList.add("armado");
  btn._desarma = () => { clearTimeout(btn._t); document.removeEventListener("pointerdown", fora, true); btn.dataset.c = ""; btn.textContent = orig; btn.classList.remove("armado"); };
  btn._t = setTimeout(btn._desarma, 6000);
  document.addEventListener("pointerdown", fora, true);
}
async function gravaMetaLivro(id, livro, botoes) {
  botoes.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    const r = await chamar(R + "/metas", { livro: { id, ...livro } }, "PUT");
    D.metas = r.metas; if (editLivro === id) fecharEdicao();
  } catch (e) { botoes.forEach((b) => (b.disabled = false)); if (!e.login) { recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}
function salvarMetaLivro(ev, id) {
  ev.preventDefault();
  const v = new FormData(ev.target), inicio = v.get("inicio"), fim = v.get("fim");
  if (!inicio || !fim) return mostrarErro("Informe a data de início e o prazo.");
  if (fim < inicio) return mostrarErro("O prazo não pode ser antes do início.");
  if (fim < D.hoje) return mostrarErro("O prazo não pode estar no passado.");
  return gravaMetaLivro(id, { inicio, fim }, ev.target.querySelectorAll("button"));
}
const removerMeta = (id) => gravaMetaLivro(id, { fim: null }, formAtual ? formAtual.querySelectorAll("button") : []);

async function mudarStatus(id, status) {
  const l = livroPor(id); if (!l || l.status === status) return;
  const antes = l.status;
  tiraPendente(id);
  inicioGravacao(); D.livros = D.livros.map((x) => (x.id === id ? { ...x, status } : x)); render();
  try { await chamar("/api/livro", { id, status }, "PATCH"); }
  catch (e) { D.livros = D.livros.map((x) => (x.id === id ? { ...x, status: antes } : x)); falhaGravacao(`mudar o status de "${l.titulo}"`, e); }
  finally { fimGravacao(); }
}

function itemLivro(l, ctx) {
  if (editLivro === l.id) return formMeta(l);
  const lidas = Math.min(l.paginas, lidasDoLivro(l)), pct = l.paginas ? Math.round((lidas / l.paginas) * 100) : 0;
  const meta = D.metas.livros[l.id] || null;
  let nivel = l.status === "Lido" ? "m-ok" : "m-prog", extra = [];
  if (l.status !== "Lido" && meta) {
    const ss = D.sessoes.filter((s) => s.livro === l.id);
    const base = Math.min(l.paginas, ss.filter((s) => String(s.data).slice(0, 10) < meta.inicio).reduce((a, s) => a + s.paginas, 0));
    const hojeLivro = ss.filter((s) => String(s.data).slice(0, 10) === D.hoje).reduce((a, s) => a + s.paginas, 0);
    const p = plano(meta.inicio, meta.fim, Math.max(1, l.paginas - base), Math.max(0, lidas - base), D.hoje, hojeLivro);
    const est = estadoPlano(p);
    nivel = { ok: "m-ok", media: "m-warn", ruim: "m-bad" }[est.nivel];
    extra.push(h("div", { class: "meta" }, `🎯 Terminar até ${fmt(meta.fim)}` + (p.futuro ? ` · começa em ${fmt(meta.inicio)}` : p.passou ? " · prazo encerrado" : ` · ${plural(p.diasRest, "dia restante", "dias restantes")}`)));
    extra.push(h("div", { class: "meta" }, h("span", { class: "estado " + est.nivel }, est.texto)));
    { const rv = ritmoVisual(p); if (rv) extra.push(rv); }
    if (p.ritmoAtual > 0 && p.falta > 0 && !p.passou && !p.futuro) {
      const fimPrev = somaDias(D.hoje, Math.ceil(p.falta / p.ritmoAtual)), dif = dias(meta.fim, fimPrev);
      extra.push(h("div", { class: "meta" }, `No seu ritmo, termina por volta de ${fmt(fimPrev)}` + (dif > 0 ? ` (${plural(dif, "dia", "dias")} depois do prazo)` : " (dentro do prazo)")));
    }
  } else if (l.status === "Lendo" && ctx.ritmo > 0 && l.paginas > lidas) {
    const falta = l.paginas - lidas;
    const ns = [...new Set([ctx.ritmoAtivo, ctx.ritmo].filter((x) => x > 0).map((x) => Math.ceil(falta / x)))].sort((a, b) => a - b);
    extra.push(h("div", { class: "meta" }, ns.length > 1 ? `Termina entre ${fmt(somaDias(D.hoje, ns[0]))} e ${fmt(somaDias(D.hoje, ns[1]))} (pelo ritmo recente)` : `Termina por volta de ${fmt(somaDias(D.hoje, ns[0]))} (pelo ritmo recente)`));
  }
  const sel = h("select", { "aria-label": "Status de " + l.titulo, onchange: (e) => mudarStatus(l.id, e.target.value) }, STATUS.map((s) => h("option", { selected: s === l.status ? "" : false }, s)));
  const hue = [...l.titulo].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  const ini = l.titulo.split(/\s+/).filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || l.titulo.slice(0, 1).toUpperCase();
  const arte = l.capa
    ? h("img", { class: "capa capa-img", src: capaSrc(l), alt: "", loading: "lazy", decoding: "async" })
    : h("div", { class: "capa", style: `background:hsl(${hue} 45% 36%)`, "aria-hidden": "true" }, h("span", {}, ini), l.status === "Lido" ? h("small", {}, "✓") : l.status === "Lendo" ? h("small", {}, "▶") : null);
  const capa = h("button", { type: "button", class: "capa-btn", "aria-label": (l.capa ? "Trocar capa de " : "Adicionar capa de ") + l.titulo, onclick: (e) => escolherCapa(l, e.currentTarget) }, arte, h("span", { class: "capa-cam", "aria-hidden": "true" }, "📷"));
  return h("div", { class: "item col " + nivel },
    h("div", { class: "livro-cab" }, capa,
      h("div", { class: "livro-info" },
        h("div", { class: "topo" }, h("div", { class: "nome" }, l.titulo), sel),
        l.autor ? h("div", { class: "meta" }, l.autor) : null)),
    regua(pct),
    h("div", { class: "prog-linha" }, h("span", { class: "meta" }, `${lidas} de ${l.paginas} páginas`), h("b", { class: "pct-chip" + (pct >= 100 ? " ok" : "") }, pct + "%")),
    extra.length ? h("div", { class: "meta-livro" }, extra) : null,
    (l.status !== "Lido" || l.capa) ? h("div", { class: "acoes-livro" },
      l.status !== "Lido" ? h("button", { class: "btn sec peq", "aria-label": (meta ? "Editar meta de " : "Definir meta de ") + l.titulo, onclick: () => { fecharEdicao(); editLivro = l.id; render(); } }, meta ? "Editar meta" : "Definir meta") : null,
      l.capa ? h("button", { class: "btn sec peq", "aria-label": "Remover capa de " + l.titulo, onclick: (e) => confirmar(e.currentTarget, () => gravaCapa(l, null)) }, "Remover capa") : null) : null);
}

function telaLivros() {
  const ordem = { Lendo: 0, "Quero ler": 1, Lido: 2 };
  const contagem = (s) => D.livros.filter((l) => s === "Todos" || l.status === s).length;
  const pd = paginasPorDia();
  const v14 = Array.from({ length: 14 }, (_, i) => pd[somaDias(D.hoje, i - 13)] || 0), soma = v14.reduce((a, x) => a + x, 0), ativos = v14.filter((x) => x > 0);
  const ctx = { ritmo: soma / 14, ritmoAtivo: ativos.length ? soma / ativos.length : 0 };
  $("resumo").textContent = `${contagem("Lendo")} lendo · ${contagem("Quero ler")} para ler · ${contagem("Lido")} lidos`;
  const filtros = ["Todos", ...STATUS];
  const lista = [...D.livros].filter((l) => statusFiltro === "Todos" || l.status === statusFiltro || l.id === editLivro)
    .sort((a, b) => (ordem[a.status] ?? 9) - (ordem[b.status] ?? 9) || a.titulo.localeCompare(b.titulo, "pt-BR"));
  return [
    h("div", { class: "filtro" }, "Status"),
    h("div", { class: "chips", role: "group", "aria-label": "Status" }, filtros.map((s) => h("button", { class: "chip", "aria-pressed": String(s === statusFiltro), onclick: () => { statusFiltro = s; render(); } }, `${s} (${contagem(s)})`))),
    ...(lista.length ? lista.map((l) => itemLivro(l, ctx)) : [h("p", { class: "vazio" }, D.livros.length ? "Nenhum livro com esse status." : "Sua estante está vazia. Adicione um livro abaixo.")]),
    detalhes("novoLivro", "Adicionar livro", [formNovoLivro()], !D.livros.length),
  ];
}

// ===== Análises de leitura =====
const JANELAS_L = [[14, "14 dias"], [30, "30 dias"], [90, "90 dias"], [0, "Tudo"]];
const fmtMin = (m) => { const r = Math.round(m); const h0 = Math.floor(r / 60), min = r % 60; return h0 ? `${h0}h${String(min).padStart(2, "0")}` : `${min} min`; };

function telaAnalises() {
  const hoje = D.hoje;
  const iniJan = janAnalise > 0 ? somaDias(hoje, -(janAnalise - 1)) : "0000-01-01";
  const sessJan = D.sessoes.filter((s) => s.paginas > 0 && String(s.data).slice(0, 10) >= iniJan && String(s.data).slice(0, 10) <= hoje);
  const totPagJan = sessJan.reduce((a, s) => a + s.paginas, 0);

  const ritmoPad = ritmoMinPag();
  let minInformados = 0, pagComMin = 0, minEstimados = 0;
  for (const s of sessJan) {
    if (s.minutos > 0) { minInformados += s.minutos; pagComMin += s.paginas; }
    else minEstimados += Math.max(1, Math.round(s.paginas * ritmoPad));
  }
  const minTotais = minInformados + minEstimados;
  const velPagHora = minInformados > 0 ? (pagComMin / minInformados) * 60 : (ritmoPad > 0 ? 60 / ritmoPad : 0);
  const diasJan = janAnalise > 0 ? janAnalise : Math.max(1, dias(sessJan.reduce((m, s) => (String(s.data).slice(0, 10) < m ? String(s.data).slice(0, 10) : m), hoje), hoje) + 1);
  const diasAtivos = new Set(sessJan.map((s) => String(s.data).slice(0, 10))).size;
  const pd = paginasPorDia();
  const seqAtual = sequencia(pd);

  $("resumo").textContent = `${totPagJan} páginas em ${janAnalise > 0 ? `${janAnalise} dias` : "todo o histórico"} · ${fmtMin(minTotais)} · ${plural(seqAtual, "dia seguido", "dias seguidos")}`;

  const seletor = [
    h("div", { class: "filtro" }, "Janela de análise"),
    h("div", { class: "chips", role: "group", "aria-label": "Janela de análise" },
      JANELAS_L.map(([d, rot]) => h("button", { type: "button", class: "chip", "aria-pressed": String(d === janAnalise), onclick: () => { janAnalise = d; render(); } }, rot))),
  ];

  const cardRitmo = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Ritmo, tempo e constância"),
    h("div", { class: "l-grade" },
      h("div", { class: "l-st" }, h("b", {}, String(totPagJan)), h("span", {}, "Páginas lidas")),
      h("div", { class: "l-st" }, h("b", {}, (minInformados === 0 && minEstimados > 0 ? "~" : "") + fmtMin(minTotais)), h("span", {}, "Tempo total")),
      h("div", { class: "l-st" }, h("b", {}, velPagHora > 0 ? n1(velPagHora) + " p/h" : "—"), h("span", {}, "Velocidade média")),
      h("div", { class: "l-st" }, h("b", {}, `${diasAtivos}/${diasJan}`), h("span", {}, "Dias ativos")),
      h("div", { class: "l-st" }, h("b", {}, n1(totPagJan / diasJan)), h("span", {}, "Págs./dia (jan.)")),
      h("div", { class: "l-st" }, h("b", {}, String(seqAtual)), h("span", {}, "Sequência atual"))),
    h("div", { class: "l-sub" }, `Tempo informado: ${fmtMin(minInformados)} · Tempo estimado: ${fmtMin(minEstimados)} · Ritmo base: ${n1(ritmoPad)} min/pág.`));

  // Distribuição por dia da semana
  const nomesDia = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const somaSem = Array(7).fill(0), cntSem = Array(7).fill(0);
  for (let d = 0; d < 7; d++) {
    for (let k = 0; k < Math.min(diasJan, 84); k++) {
      const dt = somaDias(hoje, -k);
      const dow = new Date(dt + "T12:00:00Z").getUTCDay();
      if (dow === d) { somaSem[d] += pd[dt] || 0; cntSem[d]++; }
    }
  }
  const medSem = somaSem.map((v, i) => (cntSem[i] ? v / cntSem[i] : 0));
  const mxSem = Math.max(1, ...medSem);
  const cardSem = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Média diária por dia da semana"),
    medSem.map((m, i) => h("div", { class: "l-sem-lin" },
      h("span", {}, nomesDia[i]),
      h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(m > 0 ? Math.max(3, Math.round((m / mxSem) * 100)) : 0), "data-bg": "var(--primary)" })),
      h("span", { class: "mut" }, `${n1(m)} p/d`))),
    h("div", { class: "l-sub" }, "Calculado sobre o recorte analisado (até 12 semanas recentes); dias sem registro contam como 0."));

  // Progresso, tempo e prazos por livro
  const livrosOrd = [...D.livros].map((l) => {
    const lidas = Math.min(l.paginas, lidasDoLivro(l));
    const pct = l.paginas ? Math.round((lidas / l.paginas) * 100) : 0;
    const ss = D.sessoes.filter((s) => s.livro === l.id && s.paginas > 0);
    const pagsJan = ss.filter((s) => String(s.data).slice(0, 10) >= iniJan && String(s.data).slice(0, 10) <= hoje).reduce((a, s) => a + s.paginas, 0);
    const minLiv = ss.reduce((a, s) => a + (s.minutos > 0 ? s.minutos : Math.max(1, Math.round(s.paginas * ritmoPad))), 0);
    const ultData = ss.reduce((m, s) => { const d = String(s.data).slice(0, 10); return d > m ? d : m; }, "");
    const metaLiv = D.metas.livros[l.id] || null;
    return { l, lidas, pct, pagsJan, minLiv, ultData, metaLiv };
  }).sort((a, b) => (a.l.status === "Lido" ? 1 : 0) - (b.l.status === "Lido" ? 1 : 0) || b.pagsJan - a.pagsJan || a.l.titulo.localeCompare(b.l.titulo, "pt-BR"));

  const cardLivros = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Desempenho e prazos por livro"),
    livrosOrd.length ? livrosOrd.map((x) => {
      const detalhesLiv = [
        `${x.lidas}/${x.l.paginas} págs.`,
        `${x.pagsJan} págs. na janela`,
        `~${fmtMin(x.minLiv)}`,
        x.ultData ? `última: ${fmt(x.ultData)}` : "sem sessão",
      ];
      if (x.metaLiv) detalhesLiv.push(`prazo: ${fmt(x.metaLiv.inicio)}–${fmt(x.metaLiv.fim)}`);
      if (x.l.nota != null) detalhesLiv.push(`nota: ${x.l.nota}`);
      return h("div", { class: "l-livro-lin" },
        h("div", { class: "l-livro-topo" },
          h("span", { class: "l-livro-tit" }, x.l.titulo, " ", h("span", { class: "pill tipo" }, x.l.status)),
          h("span", { class: "l-livro-pct" + (x.pct >= 100 ? " up" : "") }, x.pct + "%")),
        h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(x.pct), "data-bg": x.pct >= 100 ? "var(--ok)" : "var(--primary)" })),
        h("div", { class: "l-sub" }, detalhesLiv.join(" · ")));
    }) : h("p", { class: "vazio" }, "Nenhum livro cadastrado na estante."));

  return [...seletor, cardRitmo, cardSem, cardLivros];
}

let formLivro = null;
function formNovoLivro() {
  if (!formLivro) {
    formLivro = h("form", { class: "novo", onsubmit: addLivro },
      h("input", { name: "titulo", placeholder: "Título", "aria-label": "Título", required: true, maxlength: 200, style: "flex:1 1 220px" }),
      h("input", { name: "autor", placeholder: "Autor", "aria-label": "Autor", maxlength: 200, style: "flex:1 1 160px" }),
      h("input", { name: "paginas", type: "number", min: 1, max: 10000, inputmode: "numeric", placeholder: "Total de páginas", "aria-label": "Total de páginas", required: true, style: "flex:1 1 120px" }),
      h("label", { class: "capa-novo" }, h("span", { class: "capa-prev", "aria-hidden": "true" }, "📷"), h("span", { class: "capa-txt" }, "Capa (opcional)"),
        h("input", { name: "capa", type: "file", accept: "image/*", style: "display:none", onchange: (e) => {
          const f = e.target.files && e.target.files[0], lab = e.target.closest("label");
          lab.querySelector(".capa-txt").textContent = f ? f.name : "Capa (opcional)";
          const pv = lab.querySelector(".capa-prev"); pv.textContent = f ? "✓" : "📷";
        } })),
      h("button", { class: "btn" }, "Adicionar à estante"));
  }
  return formLivro;
}
async function addLivro(ev) {
  ev.preventDefault();
  const f = ev.target.elements, titulo = f.titulo.value.trim(), paginas = Math.round(Number(f.paginas.value));
  if (!titulo || !(paginas > 0)) return mostrarErro("Informe o título e o total de páginas.");
  const btn = ev.target.querySelector("button"); btn.disabled = true;
  inicioGravacao();
  try {
    const arq = f.capa && f.capa.files && f.capa.files[0];
    const corpoLivro = { titulo, autor: f.autor.value.trim(), paginas };
    if (arq) corpoLivro.imagem = await reduzImagem(arq);
    const r = await chamar("/api/livro", corpoLivro, "POST");
    ev.target.reset(); recarregar = true;
    const lab = ev.target.querySelector(".capa-novo"); if (lab) { lab.querySelector(".capa-txt").textContent = "Capa (opcional)"; lab.querySelector(".capa-prev").textContent = "📷"; }
    if (r.capaErro) mostrarErro(new Error("Livro adicionado, mas a capa não foi enviada: " + r.capaErro));
  } catch (e) { if (!e.login) { recarregar = true; mostrarErro(e); } }
  finally { btn.disabled = false; fimGravacao(); }
}

// ===== Registrar leitura =====
function atualizaLivrosForm() {
  const sel = $("novo").elements.livro;
  const naoLidos = D.livros.filter((l) => l.status !== "Lido").sort((a, b) => (a.status === "Lendo" ? 0 : 1) - (b.status === "Lendo" ? 0 : 1) || a.titulo.localeCompare(b.titulo, "pt-BR"));
  const assinatura = naoLidos.map((l) => l.id + l.titulo).join("|");
  if (sel.dataset.l === assinatura) return;
  const atual = sel.value;
  sel.replaceChildren(...naoLidos.map((l) => h("option", { value: l.id }, l.titulo)));
  if (naoLidos.some((l) => l.id === atual)) sel.value = atual;
  sel.dataset.l = assinatura;
}
let modo = "pag";
function defineModo(m) {
  modo = m;
  const el = $("novo").elements.valor, pct = m === "pct";
  el.placeholder = el.ariaLabel = pct ? "% do livro lida" : "Página em que parou";
  el.setAttribute("aria-label", el.placeholder);
  el.max = pct ? 100 : 10000; el.step = pct ? "any" : 1; el.min = pct ? 0.1 : 1; el.inputMode = pct ? "decimal" : "numeric";
  $("modo").querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === m)));
  estima();
}
function calcLeitura() {
  const f = $("novo").elements, l = livroPor(f.livro.value), v = Number(String(f.valor.value).replace(",", "."));
  if (!l || !(v > 0)) return null;
  const antes = Math.min(l.paginas, lidasDoLivro(l));
  const atual = modo === "pct" ? Math.round((v / 100) * l.paginas) : Math.round(v);
  return { l, antes, atual, lidas: atual - antes, v };
}
function estima() {
  const f = $("novo").elements, el = $("estima"), c = calcLeitura();
  el.hidden = aba !== "metas" || !c;
  if (el.hidden) return;
  const ate = `${pag(c.atual)} de ${c.l.paginas} (${Math.round((c.atual / c.l.paginas) * 100)}%)`;
  if (c.atual > c.l.paginas) el.textContent = `Este livro tem ${pag(c.l.paginas)}.`;
  else if (c.lidas <= 0) el.textContent = `Você já estava na página ${c.antes}. Informe um ponto depois dela.`;
  else {
    el.textContent = `Estava na página ${c.antes} → vai para ${ate}: +${pag(c.lidas)} lidas.` +
      (f.minutos.value === "" ? ` Estimativa: ~${Math.max(1, Math.round(c.lidas * ritmoMinPag()))} min (deixe Minutos em branco para usar).` : "");
  }
}
async function registrar(ev) {
  ev.preventDefault();
  if (!temDados) return;
  const f = ev.target.elements;
  const livro = f.livro.value, c = calcLeitura(), paginas = c ? c.lidas : 0, minutos = Number(f.minutos.value) || 0, data = f.data.value;
  if (!livro) return mostrarErro("Escolha um livro (ou adicione um na aba Livros).");
  if (!c) return mostrarErro(modo === "pct" ? "Informe a porcentagem do livro em que você parou." : "Informe a página em que você parou.");
  if (modo === "pct" && c.v > 100) return mostrarErro("A porcentagem não pode passar de 100%.");
  if (c.atual > c.l.paginas) return mostrarErro(`Este livro tem ${pag(c.l.paginas)}. Informe um ponto até lá.`);
  if (!(paginas > 0)) return mostrarErro(`Você já estava na página ${c.antes}. Informe um ponto depois dela.`);
  if (!data) return mostrarErro("Informe a data da leitura.");
  const tmp = { id: "tmp:" + ++seqTmp, livro, data, paginas, minutos };
  const valores = { valor: f.valor.value, minutos: f.minutos.value };
  inicioGravacao(); D.sessoes = [...D.sessoes, tmp];
  f.valor.value = ""; f.minutos.value = ""; estima(); render();
  try {
    const d = await chamar("/api/sessao", { livro, paginas, minutos, data }, "POST");
    recarregar = true;
    if (d.statusPendente) guardaPendente(livro, d.statusPendente);
    if (d.statusErro) mostrarErro("Leitura registrada, mas o status do livro não foi atualizado: " + d.statusErro + (d.statusPendente ? ". Vou tentar de novo." : ". Confira em Livros."));
  } catch (e) {
    D.sessoes = D.sessoes.filter((s) => s.id !== tmp.id);
    if (!e.login) {
      if (!f.valor.value && !f.minutos.value) { f.valor.value = valores.valor; f.minutos.value = valores.minutos; estima(); }
      falhaGravacao("registrar a leitura", e);
    }
  } finally { fimGravacao(); }
}

// ===== Tela =====
function render() {
  if (!logado || !temDados) return;
  const foco = document.activeElement;
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("t-metas").setAttribute("aria-selected", aba === "metas");
  $("t-livros").setAttribute("aria-selected", aba === "livros");
  $("t-analises").setAttribute("aria-selected", aba === "analises");
  $("novo").hidden = aba !== "metas";
  if (!$("novo").elements.data.value) $("novo").elements.data.value = D.hoje;
  atualizaLivrosForm(); estima();
  $("app").replaceChildren(...(aba === "metas" ? telaMetas() : aba === "livros" ? telaLivros() : telaAnalises()));
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}

// ===== Eventos =====
$("t-metas").onclick = () => { aba = "metas"; fecharEdicao(); render(); };
$("t-livros").onclick = () => { aba = "livros"; fecharEdicao(); render(); };
$("t-analises").onclick = () => { aba = "analises"; fecharEdicao(); render(); };
$("recarregar").onclick = () => { if (!logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
$("novo").addEventListener("submit", registrar);
$("novo").elements.valor.addEventListener("input", estima);
$("novo").elements.livro.addEventListener("change", estima);
$("modo").addEventListener("click", (e) => { const b = e.target.closest("[data-modo]"); if (b) defineModo(b.dataset.modo); });
$("novo").elements.minutos.addEventListener("input", estima);
document.addEventListener("visibilitychange", () => { if (!document.hidden && logado) carregar(); });
D.hoje = hojeBR();
$("novo").elements.data.value = D.hoje;
const guardado = lerCache();
if (guardado) { D = { ...D, ...guardado }; temDados = true; render(); }
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar();

/* ----- editar / apagar registros de leitura ----- */
let editSessao = null, formSess = null;
const fechaSess = () => { editSessao = null; formSess = null; };
function formEditarSessao(s) {
  if (formSess && formSess.dataset.id === s.id) return formSess;
  const sel = h("select", { name: "livro" }, D.livros.map((l) => h("option", { value: l.id, selected: l.id === s.livro ? "" : false }, l.titulo)));
  const f = h("form", { class: "item editar", "data-id": s.id },
    campo("Livro", sel),
    h("div", { class: "linha" },
      campo("Páginas", h("input", { name: "paginas", type: "number", min: 1, max: 10000, required: true, value: s.paginas })),
      campo("Minutos", h("input", { name: "minutos", type: "number", min: 0, max: 1440, value: s.minutos || "" })),
      campo("Data", h("input", { name: "data", type: "date", required: true, value: String(s.data).slice(0, 10) }))),
    h("div", { class: "linha" },
      h("button", { class: "btn" }, "Salvar"),
      h("button", { type: "button", class: "btn sec", onclick: () => { fechaSess(); render(); } }, "Cancelar"),
      h("button", { type: "button", class: "btn perigo", onclick: (e) => confirmar(e.currentTarget, () => apagarSessao(s.id)) }, "Apagar")));
  f.addEventListener("submit", (e) => salvarSessao(e, s));
  formSess = f;
  return f;
}
async function salvarSessao(ev, s) {
  ev.preventDefault();
  const v = new FormData(ev.target), livro = v.get("livro"), paginas = Math.round(Number(v.get("paginas"))), minutos = Number(v.get("minutos")) || 0, data = v.get("data");
  if (!(paginas > 0) || !data) return mostrarErro("Informe páginas e data.");
  const bt = ev.target.querySelectorAll("button"); bt.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    const d = await chamar("/api/sessao?id=" + s.id, { livro, paginas, minutos, data }, "PATCH");
    D.sessoes = D.sessoes.map((x) => (x.id === s.id ? { ...x, livro, paginas, minutos, data } : x));
    if (d.statusPendente) guardaPendente(livro, d.statusPendente);
    recarregar = true; fechaSess();
  } catch (e) { bt.forEach((b) => (b.disabled = false)); if (!e.login) { recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}
async function apagarSessao(id) {
  const bt = formSess ? formSess.querySelectorAll("button") : []; bt.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    await chamar("/api/sessao?id=" + id, null, "DELETE");
    D.sessoes = D.sessoes.filter((x) => x.id !== id); fechaSess(); recarregar = true;
  } catch (e) { bt.forEach((b) => (b.disabled = false)); if (!e.login) { recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}
function listaSessoes() {
  const tit = (id) => (livroPor(id) || {}).titulo || "Livro";
  const ss = [...D.sessoes].filter((s) => !String(s.id).startsWith("tmp:")).sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, 30);
  if (!ss.length) return [h("p", { class: "vazio" }, "Nenhum registro ainda.")];
  return ss.map((s) => (editSessao === s.id ? formEditarSessao(s) : h("div", { class: "item sessao" },
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, tit(s.livro)),
      h("div", { class: "meta" }, fmt(String(s.data).slice(0, 10)) + (s.minutos ? " · " + s.minutos + " min" : "")),
      h("div", { class: "regua sess-b", "aria-hidden": "true" }, h("i", { style: `width:${Math.min(100, Math.round((s.paginas / D.metas.dia) * 100))}%;background:${s.paginas >= D.metas.dia ? "var(--ok)" : "var(--primary)"}` }))),
    h("div", { class: "sess-lado" }, h("b", { class: "sess-pg" }, s.paginas), h("span", { class: "meta" }, s.paginas === 1 ? "pág." : "págs."),
      h("button", { class: "btn sec peq", "aria-label": "Editar registro de " + tit(s.livro), onclick: () => { fechaSess(); editSessao = s.id; render(); } }, "Editar")))));
}
const _telaMetas = telaMetas;
telaMetas = () => [..._telaMetas(), detalhes("regs", "Registros de leitura (editar ou apagar)", listaSessoes(), !!editSessao)];
