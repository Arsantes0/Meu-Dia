// ===== Configuração =====
const API = ""; // o site e a API ficam no mesmo endereço
const R = "/api/estudo";
const CACHE = "estudo_cache", ULT = "estudo_ult_gravacao", CRON = "estudo_cron", METAK = "estudo_meta";
const STATUS = ["A estudar", "Estudando", "Revisando", "Dominado"], TIPOS = ["Estudo", "Revisão"];
const COR_STATUS = { "A estudar": "var(--field)", Estudando: "var(--primary)", Revisando: "var(--warn)", Dominado: "var(--ok)" };
const DSEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// ===== Estado =====
let D = { hoje: "", assuntos: [], sessoes: [] };
let avalId = null; // assunto cuja avaliação de revisão está aberta
let aba = "estudar", filtro = "Todos", editId = null, selAssunto = "", tipoSel = "Estudo", metaDia = 60;
let logado = true, temDados = false, pendentes = 0, versao = 0, recarregar = false, seqTmp = 0, msgCarga = "";
let IDX = { dia: {}, assunto: {} };
const abertos = new Set();

// ===== Desempenho nas revisões (mesma regra do servidor; o servidor é quem grava) =====
const INTERVALOS = [1, 3, 7, 14, 30, 60, 120];
const NOTAS = [[1, "😵", "Errei"], [2, "😓", "Difícil"], [3, "🙂", "Bom"], [4, "😎", "Fácil"]];
const nomeNota = (n) => (NOTAS.find((x) => x[0] === n) || [])[2] || "";
function agendaRevisao(a, hoje, nota) {
  const ant = a.intervalo > 0 ? a.intervalo : INTERVALOS[Math.min(a.revs, INTERVALOS.length - 1)], f0 = a.facil > 0 ? a.facil : 2.5;
  const real = a.prox ? ant + Math.round((Date.parse(hoje + "T00:00:00Z") - Date.parse(a.prox + "T00:00:00Z")) / 86400000) : ant;
  const base = Math.min(Math.max(ant, real), ant * 2), bom = Math.max(Math.round(base * f0), ant + 1);
  let f = f0, d;
  if (nota === 1) { f = f0 - 0.2; d = 1; } else if (nota === 2) { f = f0 - 0.15; d = Math.max(Math.ceil(ant * 1.2), ant + 1); }
  else if (nota === 3) d = bom; else { f = f0 + 0.15; d = Math.max(Math.round(base * f * 1.3), bom + 1); }
  return { intervalo: Math.min(365, Math.max(1, d)), facil: Math.round(Math.min(3.2, Math.max(1.3, f)) * 100) / 100 };
}
const fmtIv = (d) => (d < 30 ? `${d} d` : d < 365 ? `${n1(d / 30)} m` : "1 ano");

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
const hm = (m) => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`; };
const fmtT = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), p = (x) => String(x).padStart(2, "0"); return (s >= 3600 ? p(Math.floor(s / 3600)) + ":" : "") + p(Math.floor((s % 3600) / 60)) + ":" + p(s % 60); };
const nomeDia = (d) => (d === D.hoje ? "Hoje" : d === somaDias(D.hoje, 1) ? "Amanhã" : `${DSEM[new Date(d + "T12:00:00").getDay()]} ${fmt(d)}`);
const corMateria = (m) => { if (!m) return "var(--mute)"; let x = 7; for (const c of m) x = (x * 31 + c.charCodeAt(0)) % 360; return `hsl(${x} 55% 55%)`; };
const assuntoPor = (id) => D.assuntos.find((a) => a.id === id);
const marcaGravacao = () => { try { localStorage.setItem(ULT, String(Date.now())); } catch {} };
const gravouHaPouco = () => { try { return Date.now() - Number(localStorage.getItem(ULT) || 0) < 60000; } catch { return true; } };
const detalhes = (chave, titulo, filhos, abrirSempre) => h("details", { open: abertos.has(chave) || abrirSempre ? "" : false, ontoggle: (e) => { if (e.target.isConnected) e.target.open ? abertos.add(chave) : abertos.delete(chave); } }, h("summary", {}, titulo), ...filhos);
function confirmar(btn, fn) {
  if (btn.dataset.c === "1") { btn._desarma(); return fn(); }
  const orig = btn.textContent, fora = (e) => { if (!btn.contains(e.target)) btn._desarma(); };
  btn.dataset.c = "1"; btn.textContent = "Confirmar?"; btn.classList.add("armado");
  btn._desarma = () => { clearTimeout(btn._t); document.removeEventListener("pointerdown", fora, true); btn.dataset.c = ""; btn.textContent = orig; btn.classList.remove("armado"); };
  btn._t = setTimeout(btn._desarma, 6000);
  document.addEventListener("pointerdown", fora, true);
}
function indexa() {
  IDX = { dia: {}, assunto: {} };
  for (const s of D.sessoes) { IDX.dia[s.data] = (IDX.dia[s.data] || 0) + s.minutos; IDX.assunto[s.assunto] = (IDX.assunto[s.assunto] || 0) + s.minutos; }
}
const sequencia = () => { let d = IDX.dia[D.hoje] ? D.hoje : somaDias(D.hoje, -1), n = 0; while (IDX.dia[d] > 0 && n < 400) { n++; d = somaDias(d, -1); } return n; };
const pendentesRev = () => D.assuntos.filter((a) => a.prox && a.prox <= D.hoje && a.status !== "Dominado").sort((a, b) => a.prox.localeCompare(b.prox));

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

// ===== Cache local (só vale para o mesmo dia) =====
function lerCache() {
  try {
    if (localStorage.getItem("tempo_logado") === "false") return null;
    const c = JSON.parse(localStorage.getItem(CACHE));
    return c && c.hoje === hojeBR() && Array.isArray(c.assuntos) && Array.isArray(c.sessoes) ? c : null;
  } catch { return null; }
}
function salvaCache() {
  if (!logado || !temDados) return;
  try { localStorage.setItem(CACHE, JSON.stringify({ ...D, sessoes: D.sessoes.filter((s) => !String(s.id).startsWith("tmp:")) })); } catch {}
}
function mostrarLogin(msg) {
  logado = false; temDados = false; editId = null;
  D = { hoje: hojeBR(), assuntos: [], sessoes: [] };
  try { localStorage.removeItem(CACHE); } catch {}
  $("resumo").textContent = "";
  mostrarErro(msg);
  const inp = h("input", { type: "password", placeholder: "Senha", "aria-label": "Senha", autocomplete: "current-password", required: true, style: "flex:1 1 200px" });
  $("app").replaceChildren(h("form", { class: "novo", onsubmit: entrar }, inp, h("button", { class: "btn" }, "Entrar")));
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
    try { localStorage.setItem("tempo_logado", "true"); } catch {}
    logado = true; mostrarErro(null);
    $("app").replaceChildren(h("p", { class: "vazio" }, "Carregando…"));
    carregar(); carregaMeta();
  } catch { btn.disabled = false; mostrarLogin("Sem conexão com o servidor."); }
}
async function sair() {
  try { await fetch(API + "/api/sair", { method: "POST", credentials: "same-origin" }); } catch {}
  try { localStorage.setItem("tempo_logado", "false"); } catch {}
  mostrarLogin(""); mostrarErro(null);
}
function mostrarErro(e) { $("erro").replaceChildren(e ? h("div", { class: "erro", role: "alert" }, h("span", {}, e.message || e), h("button", { type: "button", class: "fechar", "aria-label": "Fechar aviso", onclick: () => mostrarErro(null) }, "✕")) : ""); }
const erroAtual = () => $("erro").querySelector("span")?.textContent;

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
window.addEventListener("beforeunload", (e) => { if (pendentes) { e.preventDefault(); e.returnValue = ""; } });
// executa uma gravação com o controle de pendências; devolve true se deu certo
async function op(fn) {
  inicioGravacao();
  try { await fn(); return true; }
  catch (e) { if (!e.login) { recarregar = true; mostrarErro(e); } return false; }
  finally { fimGravacao(); }
}
const trocaAssunto = (a) => { if (a) D.assuntos = D.assuntos.map((x) => (x.id === a.id ? a : x)); };

// ===== Ações =====
const registrarSessao = (assunto, minutos, data, tipo, nota) => op(async () => {
  const r = await chamar(R + "/sessao", { assunto, minutos, data, tipo, ...(nota ? { nota } : {}) }, "POST");
  D.sessoes.push({ id: "tmp:" + ++seqTmp, assunto, data, minutos: Math.round(minutos), tipo, nota: nota || null });
  trocaAssunto(r.assunto); recarregar = true;
  if (r.aviso) setTimeout(() => mostrarErro(r.aviso), 0); // depois do fim da gravação, que limpa avisos antigos
});
// avaliação da revisão: grava uma sessão de Revisão com a nota; o servidor calcula a data da próxima
const avaliarRevisao = (a, nota, min) => { avalId = null; return registrarSessao(a.id, Math.max(0, Math.round(min || 0)), D.hoje, "Revisão", nota); };
function painelNota(a, aoEscolher, pedeMin) {
  const min = pedeMin ? h("input", { type: "number", min: 0, max: 1440, inputmode: "numeric", placeholder: "minutos (opcional)", "aria-label": "Minutos da revisão", class: "nota-min" }) : null;
  return h("div", { class: "nota-box" },
    h("div", { class: "meta" }, "Como foi essa revisão? A próxima será agendada conforme a sua resposta:"),
    h("div", { class: "notas" }, NOTAS.map(([n, ic, nome]) => h("button", { type: "button", class: "btn sec nota n" + n, onclick: () => aoEscolher(n, min ? Number(min.value) : 0) },
      h("span", {}, `${ic} ${nome}`), h("small", {}, "em " + fmtIv(agendaRevisao(a, D.hoje, n).intervalo))))),
    min);
}
const alternaAval = (id) => { avalId = avalId === id ? null : id; render(); };
const apagarSessao = (id) => op(async () => { await chamar(R + "/sessao?id=" + id, null, "DELETE"); D.sessoes = D.sessoes.filter((s) => s.id !== id); recarregar = true; });
const mudarAssunto = (id, campos) => op(async () => { const r = await chamar(R + "/assunto", { id, ...campos }, "PATCH"); trocaAssunto(r.assunto); });
const novoAssunto = (campos) => op(async () => { const r = await chamar(R + "/assunto", campos, "POST"); D.assuntos.push(r.assunto); recarregar = true; });
const apagarAssunto = (id) => op(async () => { await chamar(R + "/assunto?id=" + id, null, "DELETE"); D.assuntos = D.assuntos.filter((a) => a.id !== id); recarregar = true; });

// ===== Cronômetro (fica guardado no aparelho: sobrevive a recarregar a página) =====
const cronLer = () => { try { const c = JSON.parse(localStorage.getItem(CRON)); return c && c.assunto && c.t0 ? c : null; } catch { return null; } };
const cronSalvar = (c) => { try { c ? localStorage.setItem(CRON, JSON.stringify(c)) : localStorage.removeItem(CRON); } catch {} };
const cronMs = (c) => (c.acc || 0) + (c.pausado ? 0 : Date.now() - c.t0);
function cronIniciar() { if (!selAssunto) return; cronSalvar({ assunto: selAssunto, tipo: tipoSel, t0: Date.now(), acc: 0, pausado: false }); render(); }
function cronPausa() { const c = cronLer(); if (!c) return; if (c.pausado) { c.pausado = false; c.t0 = Date.now(); } else { c.acc = cronMs(c); c.pausado = true; } cronSalvar(c); render(); }
async function cronConcluir() {
  const c = cronLer(); if (!c) return;
  if (c.tipo === "Revisão") { c.acc = cronMs(c); c.pausado = true; c.avaliar = true; cronSalvar(c); return render(); } // pede a nota antes de registrar
  const min = Math.max(1, Math.round(cronMs(c) / 60000));
  if (await registrarSessao(c.assunto, min, hojeBR(), c.tipo)) { cronSalvar(null); render(); }
}
setInterval(() => { const c = cronLer(), el = $("cron-tempo"); if (c && el) el.textContent = fmtT(cronMs(c)); }, 1000);

// ===== Peças visuais =====
const anel = (pct, ok) => h("div", { class: "anel" + (ok ? " ok" : ""), style: `--p:${Math.min(100, pct)}`, role: "img", "aria-label": `${pct}% da meta` }, h("span", {}, pct + "%"));
const regua = (pct, cor) => h("div", { class: "regua", "aria-hidden": "true" }, h("i", { style: `width:${Math.max(0, Math.min(100, pct))}%;background:${cor || "var(--primary)"}` }));
const tag = (cls, txt, titulo) => h("span", { class: "pill " + (cls === "neu" ? "none" : cls), title: titulo || null }, txt);
const estadoRev = (a) => (!a.prox ? null : a.prox < D.hoje ? ["bad", `Revisão atrasada ${plural(dias(a.prox, D.hoje), "dia", "dias")}`] : a.prox === D.hoje ? ["warn", "Revisar hoje"] : ["neu", "Revisão " + fmt(a.prox)]);
const estadoPrazo = (a) => { if (!a.prazo) return null; const d = dias(D.hoje, a.prazo); return [d < 0 ? "bad" : d <= 3 ? "warn" : "neu", d < 0 ? `🎯 venceu em ${fmt(a.prazo)}` : d === 0 ? "🎯 prazo hoje" : `🎯 ${fmt(a.prazo)} · ${plural(d, "dia", "dias")}`]; };
const opcoesAssunto = (sel) => {
  const grupos = {};
  for (const a of D.assuntos) (grupos[a.materia || "Sem matéria"] ||= []).push(a);
  return Object.keys(grupos).sort((x, y) => x.localeCompare(y, "pt-BR")).map((m) => h("optgroup", { label: m }, grupos[m].sort((x, y) => x.titulo.localeCompare(y.titulo, "pt-BR")).map((a) => h("option", { value: a.id, selected: a.id === sel ? "" : false }, a.titulo + (a.status === "Dominado" ? " ✓" : "")))));
};

// ===== Aba Estudar =====
function telaEstudar() {
  const feitos = IDX.dia[D.hoje] || 0, pct = Math.round((feitos / metaDia) * 100), seq = sequencia(), ok = feitos >= metaDia;
  const painel = h("div", { class: "painel" },
    h("div", { class: "hoje-box" }, anel(pct, ok),
      h("div", { class: "hoje-txt" }, h("b", { class: "grande" }, hm(feitos), h("small", {}, ` de ${hm(metaDia)} hoje`)),
        h("span", { class: "pill " + (seq ? "ok" : "none") }, `🔥 ${plural(seq, "dia seguido", "dias seguidos")}`))),
    h("div", { class: "linha-info mut" }, ok ? `✅ Meta de hoje batida${feitos > metaDia ? ` · +${hm(feitos - metaDia)}` : ""}` : `Faltam ${hm(metaDia - feitos)} para a meta`));
  return [painel, cronometro(), ...semana(), ...(porMateria() || []),
    detalhes("manual", "Registrar manualmente", [formManual()]),
    detalhes("recentes", "Sessões recentes", listaSessoes()),
    detalhes("meta", "Meta diária de estudo", [formMeta()])];
}
function cronometro() {
  const c = cronLer();
  if (c) {
    const a = assuntoPor(c.assunto);
    if (c.avaliar && a) {
      const min = Math.max(1, Math.round(cronMs(c) / 60000));
      return h("div", { class: "painel cron pausado" },
        h("div", { class: "topo" }, h("span", { class: "tit" }, "✅ Revisão concluída"), h("span", { class: "pill none" }, hm(min))),
        h("div", { class: "cron-nome" }, a.titulo, a.materia ? h("small", {}, " · " + a.materia) : null),
        painelNota(a, async (nota) => { if (await registrarSessao(c.assunto, min, hojeBR(), "Revisão", nota)) { cronSalvar(null); render(); } }, false),
        h("div", { class: "cron-bt" }, h("button", { class: "btn sec", onclick: () => { delete c.avaliar; c.pausado = true; cronSalvar(c); render(); } }, "Voltar ao cronômetro")));
    }
    return h("div", { class: "painel cron" + (c.pausado ? " pausado" : "") },
      h("div", { class: "topo" }, h("span", { class: "tit" }, c.pausado ? "⏸ Pausado" : "⏱ Estudando"), h("span", { class: "pill none" }, c.tipo)),
      h("div", { class: "cron-nome" }, a ? a.titulo : "Assunto removido", a && a.materia ? h("small", {}, " · " + a.materia) : null),
      h("div", { class: "cron-tempo", id: "cron-tempo", role: "timer" }, fmtT(cronMs(c))),
      h("div", { class: "cron-bt" },
        h("button", { class: "btn sec", onclick: cronPausa }, c.pausado ? "Retomar" : "Pausar"),
        h("button", { class: "btn", onclick: cronConcluir }, "Concluir e registrar"),
        h("button", { class: "btn sec", onclick: (e) => confirmar(e.currentTarget, () => { cronSalvar(null); render(); }) }, "Descartar")));
  }
  if (!D.assuntos.length) return h("div", { class: "painel" }, h("div", { class: "tit" }, "⏱ Cronômetro"), h("p", { class: "vazio" }, "Cadastre um assunto para começar a estudar."), h("button", { class: "btn", onclick: () => irAba("assuntos") }, "Adicionar assunto"));
  if (!assuntoPor(selAssunto)) selAssunto = (pendentesRev()[0] || D.assuntos.find((a) => a.status !== "Dominado") || D.assuntos[0]).id;
  const sel = h("select", { "aria-label": "Assunto", onchange: (e) => { selAssunto = e.target.value; } }, opcoesAssunto(selAssunto));
  return h("div", { class: "painel" },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "⏱ Cronômetro"), h("div", { class: "chips mini" }, TIPOS.map((t) => h("button", { type: "button", class: "chip", "aria-pressed": String(tipoSel === t), onclick: () => { tipoSel = t; render(); } }, t)))),
    sel, h("button", { class: "btn cron-ini", onclick: cronIniciar }, "▶ Iniciar"));
}
function semana() {
  const dd = Array.from({ length: 7 }, (_, i) => somaDias(D.hoje, i - 6)), max = Math.max(metaDia, ...dd.map((d) => IDX.dia[d] || 0), 1);
  const total = dd.reduce((s, d) => s + (IDX.dia[d] || 0), 0), bateu = dd.filter((d) => (IDX.dia[d] || 0) >= metaDia).length;
  return [h("h2", {}, "Últimos 7 dias", h("small", {}, `${hm(total)} · ${bateu}/7 com meta`)), h("div", { class: "painel" },
    h("div", { class: "sem-area", role: "img", "aria-label": "Minutos estudados por dia" },
      dd.map((d) => { const v = IDX.dia[d] || 0; return h("div", { class: "sem-col" }, h("i", { class: v >= metaDia ? "bateu" : "", style: `height:${v ? Math.max(3, (v / max) * 100) : 0}%` })); }),
      h("div", { class: "sem-meta", style: `bottom:${(metaDia / max) * 100}%`, title: "Meta diária" })),
    h("div", { class: "sem-rot" }, dd.map((d) => h("div", { class: d === D.hoje ? "hoje" : "" }, h("b", {}, IDX.dia[d] ? hm(IDX.dia[d]).replace(" min", "m") : "–"), h("span", {}, DSEM[new Date(d + "T12:00:00").getDay()])))))];
}
function porMateria() {
  const ini = somaDias(D.hoje, -6), m = {};
  for (const s of D.sessoes) { if (s.data < ini || s.data > D.hoje) continue; const a = assuntoPor(s.assunto); if (!a) continue; const k = a.materia || "Sem matéria"; m[k] = (m[k] || 0) + s.minutos; }
  const lista = Object.entries(m).sort((x, y) => y[1] - x[1]);
  if (!lista.length) return null;
  const mx = lista[0][1];
  return [h("h2", {}, "Por matéria", h("small", {}, "7 dias")), h("div", { class: "painel" },
    lista.map(([k, v]) => h("div", { class: "mat-lin" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${corMateria(k === "Sem matéria" ? "" : k)}` }), k), regua((v / mx) * 100, corMateria(k === "Sem matéria" ? "" : k)), h("b", { class: "mat-v" }, hm(v)))))];
}
function formManual() {
  const sel = h("select", { name: "assunto", "aria-label": "Assunto", required: true }, h("option", { value: "" }, "Escolha o assunto"), opcoesAssunto(""));
  return h("form", { class: "novo", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target, minutos = Number(f.minutos.value);
    if (!f.assunto.value) return mostrarErro("Escolha o assunto.");
    if (!(minutos >= 1 && minutos <= 1440)) return mostrarErro("Informe os minutos (1 a 1440).");
    const bt = f.querySelector("button");
    const nota = Number(f.nota.value) || 0;
    if (f.tipo.value === "Revisão" && !nota) return mostrarErro("Avalie como foi a revisão.");
    bt.disabled = true;
    if (await registrarSessao(f.assunto.value, minutos, f.data.value || D.hoje, f.tipo.value, f.tipo.value === "Revisão" ? nota : 0)) f.minutos.value = ""; else bt.disabled = false;
  } }, sel,
    h("input", { name: "minutos", type: "number", min: 1, max: 1440, inputmode: "numeric", placeholder: "Minutos", "aria-label": "Minutos" }),
    h("input", { name: "data", type: "date", value: D.hoje, max: D.hoje, "aria-label": "Data" }),
    h("select", { name: "tipo", "aria-label": "Tipo", onchange: (e) => { e.target.form.nota.hidden = e.target.value !== "Revisão"; } }, TIPOS.map((t) => h("option", { value: t }, t))),
    h("select", { name: "nota", "aria-label": "Como foi a revisão", hidden: "" }, h("option", { value: "" }, "Como foi a revisão?"), NOTAS.map(([n, ic, nome]) => h("option", { value: n }, `${ic} ${nome}`))),
    h("button", { class: "btn" }, "Registrar"));
}
function listaSessoes() {
  const ss = [...D.sessoes].sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, 12);
  if (!ss.length) return [h("p", { class: "vazio" }, "Nenhuma sessão ainda.")];
  return ss.map((s) => { const a = assuntoPor(s.assunto);
    return h("div", { class: "item" }, h("i", { class: "faixa", style: `background:${corMateria(a && a.materia)}` }),
      h("div", { class: "corpo" }, h("div", { class: "nome" }, a ? a.titulo : "Assunto removido"), h("div", { class: "meta" }, `${nomeDia(s.data)}${a && a.materia ? " · " + a.materia : ""} · ${s.tipo}${s.nota ? " · " + nomeNota(s.nota) : ""}`)),
      h("b", { class: "sess-min" }, s.minutos ? hm(s.minutos) : "—"),
      String(s.id).startsWith("tmp:") ? null : h("button", { class: "btn sec peq", "aria-label": "Apagar sessão", onclick: (e) => confirmar(e.currentTarget, () => apagarSessao(s.id)) }, "Apagar")); });
}
function formMeta() {
  return h("form", { class: "novo", onsubmit: (e) => { e.preventDefault(); const v = Number(e.target.meta.value); if (!(v >= 1 && v <= 1440)) return mostrarErro("Meta entre 1 e 1440 minutos."); metaDia = Math.round(v); try { localStorage.setItem(METAK, String(metaDia)); } catch {} render(); } },
    h("input", { name: "meta", type: "number", min: 1, max: 1440, value: metaDia, inputmode: "numeric", "aria-label": "Meta diária em minutos" }), h("span", { class: "mut" }, "minutos por dia (guardado neste aparelho)"), h("button", { class: "btn" }, "Salvar"));
}
async function carregaMeta() {
  try { if (localStorage.getItem(METAK)) return; const r = await chamar("/api/config"); const m = r.config?.metas?.["Estudo"]; if (m > 0) { metaDia = m; render(); } } catch {}
}

// ===== Aba Assuntos =====
function telaAssuntos() {
  const cont = { Todos: D.assuntos.length }; for (const s of STATUS) cont[s] = D.assuntos.filter((a) => a.status === s).length;
  const filtros = h("div", {}, h("div", { class: "filtro" }, "Status"), h("div", { class: "chips", role: "group", "aria-label": "Filtrar por status" }, ["Todos", ...STATUS].map((s) => h("button", { type: "button", class: "chip", "aria-pressed": String(filtro === s), onclick: () => { filtro = s; render(); } }, `${s} · ${cont[s]}`))));
  const grupos = {};
  for (const a of D.assuntos) (grupos[a.materia || ""] ||= []).push(a);
  const chaves = Object.keys(grupos).sort((x, y) => (x === "" ? 1 : y === "" ? -1 : x.localeCompare(y, "pt-BR")));
  const blocos = chaves.map((m) => {
    const todos = grupos[m], vis = todos.filter((a) => filtro === "Todos" || a.status === filtro);
    if (!vis.length) return null;
    const dom = todos.filter((a) => a.status === "Dominado").length, min = todos.reduce((s, a) => s + (IDX.assunto[a.id] || 0), 0);
    return h("section", { class: "materia" },
      h("div", { class: "mat-cab" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${corMateria(m)}` }), m || "Sem matéria"),
        h("span", { class: "mut" }, `${plural(todos.length, "assunto", "assuntos")} · ${hm(min)}`), h("span", { class: "pill " + (dom === todos.length ? "ok" : "none") }, `${Math.round((dom / todos.length) * 100)}% dominado`)),
      h("div", { class: "empilhada", role: "img", "aria-label": STATUS.map((s) => `${s}: ${todos.filter((a) => a.status === s).length}`).join(", ") },
        STATUS.map((s) => { const n = todos.filter((a) => a.status === s).length; return n ? h("i", { style: `flex:${n};background:${COR_STATUS[s]}`, title: `${s}: ${n}` }) : null; })),
      vis.sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR")).map(cartaoAssunto));
  }).filter(Boolean);
  return [detalhes("novoAssunto", "Adicionar assunto", [formNovoAssunto()], !D.assuntos.length), D.assuntos.length ? filtros : null,
    blocos.length ? blocos : (D.assuntos.length ? h("p", { class: "vazio" }, "Nenhum assunto com esse status.") : null)];
}
function cartaoAssunto(a) {
  if (editId === a.id) return formEditarAssunto(a);
  const min = IDX.assunto[a.id] || 0, rev = estadoRev(a), pz = estadoPrazo(a);
  const btnRev = a.status === "Dominado" ? null
    : !a.prox ? h("button", { class: "btn sec peq", onclick: () => mudarAssunto(a.id, { acao: "agendar" }) }, "Agendar revisão")
    : h("button", { class: "btn peq" + (a.prox <= D.hoje ? "" : " sec"), "aria-expanded": String(avalId === a.id), onclick: () => alternaAval(a.id) }, "Revisei");
  return h("div", { class: "item col" + (rev && rev[0] === "bad" ? " atraso" : "") },
    h("div", { class: "topo" }, h("div", { class: "nome" }, a.titulo),
      h("select", { "aria-label": "Status de " + a.titulo, onchange: (e) => mudarAssunto(a.id, { status: e.target.value }) }, STATUS.map((s) => h("option", { value: s, selected: s === a.status ? "" : false }, s)))),
    a.meta ? h("div", { class: "prog" }, regua((min / a.meta) * 100, "var(--primary)"), h("span", { class: "meta" }, `${hm(min)} de ${hm(a.meta)}`)) : h("div", { class: "meta" }, min ? `${hm(min)} estudados` : "Ainda sem sessões"),
    h("div", { class: "tags" }, a.revs ? tag("neu", `🔁 ${plural(a.revs, "revisão", "revisões")}`) : null, rev ? tag(rev[0], rev[1]) : null, pz ? tag(pz[0], pz[1]) : null,
      a.status !== "Dominado" && a.prox && a.intervalo ? tag("neu", `⏳ intervalo ${fmtIv(a.intervalo)}`, "Intervalo atual entre revisões") : null,
      a.facil && a.facil < 1.8 ? tag("warn", "⚠️ difícil", "Você tem errado ou achado difícil; as revisões ficam mais frequentes") : null),
    h("div", { class: "acoes-linha" }, btnRev,
      h("button", { class: "btn sec peq", onclick: () => { editId = a.id; render(); } }, "Editar"),
      h("button", { class: "btn sec peq", onclick: (e) => confirmar(e.currentTarget, () => apagarAssunto(a.id)) }, "Apagar")),
    avalId === a.id ? painelNota(a, (n, m) => avaliarRevisao(a, n, m), true) : null);
}
const campo = (rot, el) => h("label", { class: "campo" }, rot, el);
function formNovoAssunto() {
  const mats = [...new Set(D.assuntos.map((a) => a.materia).filter(Boolean))].sort((x, y) => x.localeCompare(y, "pt-BR"));
  return h("form", { class: "novo form-a", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target, titulo = f.titulo.value.trim();
    if (!titulo) return mostrarErro("Informe o nome do assunto.");
    const bt = f.querySelector("button"); bt.disabled = true;
    if (await novoAssunto({ titulo, materia: f.materia.value.trim(), meta: f.meta.value, prazo: f.prazo.value })) f.reset(); else bt.disabled = false;
  } },
    h("input", { name: "titulo", placeholder: "Assunto (ex.: Funções do 2º grau)", "aria-label": "Assunto", maxlength: 200, required: true }),
    h("input", { name: "materia", placeholder: "Matéria (ex.: Matemática)", "aria-label": "Matéria", list: "lista-mat", maxlength: 60 }),
    h("datalist", { id: "lista-mat" }, mats.map((m) => h("option", { value: m }))),
    campo("Meta de tempo (min)", h("input", { name: "meta", type: "number", min: 1, inputmode: "numeric", placeholder: "opcional" })),
    campo("Prazo", h("input", { name: "prazo", type: "date", min: D.hoje })),
    h("button", { class: "btn" }, "Adicionar"));
}
function formEditarAssunto(a) {
  return h("form", { class: "item editar form-a", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target;
    if (!f.titulo.value.trim()) return mostrarErro("Informe o nome do assunto.");
    f.querySelectorAll("button").forEach((b) => (b.disabled = true));
    if (await mudarAssunto(a.id, { titulo: f.titulo.value, materia: f.materia.value, meta: f.meta.value, prazo: f.prazo.value, prox: f.prox.value })) editId = null;
    else f.querySelectorAll("button").forEach((b) => (b.disabled = false));
    render();
  } },
    campo("Assunto", h("input", { name: "titulo", value: a.titulo, maxlength: 200, required: true })),
    campo("Matéria", h("input", { name: "materia", value: a.materia, maxlength: 60, list: "lista-mat" })),
    campo("Meta de tempo (min)", h("input", { name: "meta", type: "number", min: 1, inputmode: "numeric", value: a.meta ?? "" })),
    campo("Prazo", h("input", { name: "prazo", type: "date", value: a.prazo || "" })),
    campo("Próxima revisão", h("input", { name: "prox", type: "date", value: a.prox || "" })),
    h("div", { class: "acoes-linha" }, h("button", { class: "btn" }, "Salvar"), h("button", { type: "button", class: "btn sec", onclick: () => { editId = null; render(); } }, "Cancelar")));
}

// ===== Aba Plano =====
function telaPlano() {
  const pend = pendentesRev();
  const secPend = h("div", { class: "painel" }, h("div", { class: "topo" }, h("span", { class: "tit" }, "Revisões pendentes"), h("span", { class: "pill " + (pend.length ? "warn" : "ok") }, String(pend.length))),
    pend.length ? pend.map((a) => { const atraso = dias(a.prox, D.hoje);
      return h("div", { class: "rev-lin" }, h("i", { class: "faixa", style: `background:${corMateria(a.materia)}` }),
        h("div", { class: "corpo" }, h("div", { class: "nome" }, a.titulo), h("div", { class: "meta" }, `${a.materia || "Sem matéria"} · ${atraso ? `atrasada ${plural(atraso, "dia", "dias")}` : "hoje"}`)),
        h("button", { class: "btn peq", "aria-expanded": String(avalId === a.id), onclick: () => alternaAval(a.id) }, "Revisei"),
        avalId === a.id ? painelNota(a, (n, m) => avaliarRevisao(a, n, m), true) : null); })
      : h("p", { class: "vazio" }, "✅ Nenhuma revisão pendente."));
  // calendário dos próximos 14 dias: revisões e prazos
  const ev = {};
  for (const a of D.assuntos) {
    if (a.status === "Dominado") continue;
    if (a.prox && a.prox > D.hoje) (ev[a.prox] ||= []).push({ t: "rev", a });
    if (a.prazo && a.prazo >= D.hoje) (ev[a.prazo] ||= []).push({ t: "prazo", a });
  }
  const dd = Array.from({ length: 14 }, (_, i) => somaDias(D.hoje, i));
  const cal = h("div", { class: "cal", role: "img", "aria-label": "Calendário dos próximos 14 dias" }, dd.map((d) => { const n = (ev[d] || []).length || (d === D.hoje ? pend.length : 0);
    return h("div", { class: "cal-d" + (d === D.hoje ? " hoje" : "") + (n ? " tem" : "") }, h("span", {}, DSEM[new Date(d + "T12:00:00").getDay()]), h("b", {}, d.slice(8)), h("i", {}, n ? String(n) : "")); }));
  const diasComEv = dd.filter((d) => ev[d]);
  const agenda = h("div", { class: "painel" }, h("div", { class: "topo" }, h("span", { class: "tit" }, "Próximos 14 dias")), cal,
    diasComEv.length ? diasComEv.map((d) => h("div", { class: "ag-dia" }, h("div", { class: "ag-d" }, nomeDia(d)),
      ev[d].map((e) => h("div", { class: "ag-it" }, h("span", { class: "ag-ic" }, e.t === "rev" ? "🔁" : "🎯"), h("span", { class: "ag-t" }, e.a.titulo, h("small", {}, ` · ${e.t === "rev" ? "revisão" : "prazo"}${e.a.materia ? " · " + e.a.materia : ""}`))))))
      : h("p", { class: "vazio" }, "Nada agendado. Registre sessões de estudo para as revisões entrarem aqui."));
  // prazos com o ritmo necessário
  const comPrazo = D.assuntos.filter((a) => a.prazo && a.status !== "Dominado").sort((a, b) => a.prazo.localeCompare(b.prazo));
  const secPrazos = comPrazo.length ? h("div", { class: "painel" }, h("div", { class: "topo" }, h("span", { class: "tit" }, "Prazos")),
    comPrazo.map((a) => { const min = IDX.assunto[a.id] || 0, d = dias(D.hoje, a.prazo), pz = estadoPrazo(a), falta = a.meta ? Math.max(0, a.meta - min) : null;
      return h("div", { class: "prazo-lin" }, h("div", { class: "topo" }, h("div", { class: "nome" }, a.titulo), tag(pz[0], pz[1])),
        a.meta ? [regua((min / a.meta) * 100, "var(--primary)"), h("div", { class: "meta" }, falta === 0 ? `✅ Meta de tempo cumprida (${hm(min)})` : d < 0 ? `Faltaram ${hm(falta)} de ${hm(a.meta)}` : `${hm(min)} de ${hm(a.meta)} · precisa de ${hm(Math.ceil(falta / (d + 1)))}/dia`)] : h("div", { class: "meta" }, "Defina uma meta de tempo no assunto para ver o ritmo necessário.")); })) : null;
  return [secPend, agenda, secPrazos, curva()];
}
// como as revisões são agendadas
function curva() {
  return detalhes("como", "Como funcionam as revisões", [
    h("p", { class: "meta" }, "Ao registrar a primeira sessão de um assunto, a revisão é marcada para o dia seguinte. Em cada revisão você avalia o seu desempenho, e é isso que define o intervalo até a próxima:"),
    h("div", { class: "intervalos" }, [["😵 Errei", "volta para 1 dia e o assunto fica marcado como difícil"], ["😓 Difícil", "intervalo cresce só um pouco (~20%)"], ["🙂 Bom", "intervalo × facilidade do assunto (começa em 2,5)"], ["😎 Fácil", "cresce mais e o assunto passa a ser revisado com menos frequência"]].map(([t, d]) => h("div", { class: "meta" }, h("b", {}, t), " — " + d))),
    h("p", { class: "meta" }, "Cada assunto tem a própria facilidade: quem você acerta sempre espaça rápido; o que você erra volta com frequência. Revisão feita com atraso e bem avaliada conta a seu favor. Marque o assunto como Dominado para encerrar as revisões dele.")]);
}

// ===== Aba Análises =====
const JANELAS = [[14, "14 dias"], [30, "30 dias"], [90, "90 dias"], [0, "Tudo"]];
let janAn = 30;
const n1 = (x) => (Math.round(x * 10) / 10).toLocaleString("pt-BR");
const dia10 = (s) => String(s.data).slice(0, 10);
const stat = (valor, rotulo) => h("div", { class: "e-st" }, h("b", {}, valor), h("span", {}, rotulo));
const sub = (txt) => h("div", { class: "e-sub" }, txt);
function telaAnalises() {
  const fim = D.hoje, todas = D.sessoes.filter((s) => dia10(s) <= fim);
  const primeira = todas.reduce((m, s) => (dia10(s) < m ? dia10(s) : m), fim);
  const ini = janAn > 0 ? somaDias(fim, -(janAn - 1)) : primeira, nDias = Math.max(1, dias(ini, fim) + 1);
  const ss = todas.filter((s) => dia10(s) >= ini);
  const ssT = ss.filter((s) => s.minutos > 0), todasT = todas.filter((s) => s.minutos > 0); // revisões avaliadas sem tempo não contam como tempo de estudo
  const porDia = {}; for (const s of ssT) porDia[dia10(s)] = (porDia[dia10(s)] || 0) + s.minutos;
  const total = ss.reduce((t, s) => t + s.minutos, 0), minRev = ss.filter((s) => s.tipo === "Revisão").reduce((t, s) => t + s.minutos, 0);
  const diasAtivos = Object.keys(porDia).length, diasMeta = Object.values(porDia).filter((v) => v >= metaDia).length;
  // melhor sequência de dias seguidos em todo o histórico
  const dTodos = [...new Set(todasT.map(dia10))].sort(); let melhor = 0, atual = 0;
  dTodos.forEach((d, i) => { atual = i && dias(dTodos[i - 1], d) === 1 ? atual + 1 : 1; melhor = Math.max(melhor, atual); });
  const seq = sequencia();
  // período anterior de mesmo tamanho (só quando a janela é fixa)
  let comp = "";
  if (janAn > 0) {
    const iniAnt = somaDias(ini, -nDias), ant = todas.filter((s) => dia10(s) >= iniAnt && dia10(s) < ini).reduce((t, s) => t + s.minutos, 0);
    if (ant > 0) { const v = Math.round(((total - ant) / ant) * 100); comp = ` · ${v >= 0 ? "+" : ""}${v}% vs. ${janAn} dias anteriores (${hm(ant)})`; }
  }
  $("resumo").textContent = `${hm(total)} em ${janAn > 0 ? janAn + " dias" : "todo o histórico"} · ${diasAtivos}/${nDias} dias ativos · ${plural(seq, "dia seguido", "dias seguidos")}`;

  const seletor = [h("div", { class: "filtro" }, "Janela de análise"),
    h("div", { class: "chips", role: "group", "aria-label": "Janela de análise" }, JANELAS.map(([d, rot]) => h("button", { type: "button", class: "chip", "aria-pressed": String(d === janAn), onclick: () => { janAn = d; render(); } }, rot)))];
  if (!todas.length) return [...seletor, h("p", { class: "vazio" }, "Registre sessões de estudo para ver as análises.")];

  const cardRitmo = h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Ritmo e constância"),
    h("div", { class: "e-grade" },
      stat(hm(total), "Tempo total"), stat(hm(total / nDias), "Média por dia"), stat(`${diasAtivos}/${nDias}`, "Dias ativos"),
      stat(`${diasMeta}/${nDias}`, "Dias com meta"), stat(String(seq), "Sequência atual"), stat(String(melhor), "Melhor sequência")),
    sub(`${plural(ssT.length, "sessão", "sessões")}${ssT.length ? ` · média de ${hm(total / ssT.length)} por sessão` : ""} · Revisão: ${total ? Math.round((minRev / total) * 100) : 0}% do tempo${comp}`));

  // últimas 8 semanas (dom–sáb)
  const dow0 = new Date(fim + "T12:00:00Z").getUTCDay(), semIni = somaDias(fim, -dow0);
  const semanas = Array.from({ length: 8 }, (_, i) => { const a = somaDias(semIni, (i - 7) * 7), b = somaDias(a, 6); let t = 0; for (let k = 0; k < 7; k++) t += IDX.dia[somaDias(a, k)] || 0; return { a, b, t, atual: a === semIni }; });
  const mxS = Math.max(1, ...semanas.map((x) => x.t));
  const cardSemanas = h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Evolução semanal", h("small", {}, "8 semanas")),
    semanas.map((x) => h("div", { class: "e-lin" }, h("span", { class: "e-rot" }, fmt(x.a)), regua((x.t / mxS) * 100, x.t >= metaDia * 7 ? "var(--ok)" : "var(--primary)"), h("span", { class: "e-val" }, hm(x.t) + (x.atual ? "*" : "")))),
    sub(`Verde: semana com pelo menos ${hm(metaDia * 7)} (meta diária × 7). * semana em curso. Datas = domingo de cada semana.`));

  // por matéria na janela
  const mat = {}; for (const s of ss) { const a = assuntoPor(s.assunto); const k = (a && a.materia) || "Sem matéria"; mat[k] = (mat[k] || 0) + s.minutos; }
  const listaMat = Object.entries(mat).sort((x, y) => y[1] - x[1]), mxM = listaMat.length ? listaMat[0][1] : 1;
  const cardMat = h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Tempo por matéria"),
    listaMat.length ? listaMat.map(([k, v]) => { const c = corMateria(k === "Sem matéria" ? "" : k);
      return h("div", { class: "mat-lin" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${c}` }), k), regua((v / mxM) * 100, c), h("b", { class: "mat-v" }, `${hm(v)} · ${Math.round((v / total) * 100)}%`)); })
      : h("p", { class: "vazio" }, "Nenhuma sessão nesta janela."));

  // média por dia da semana (dias sem estudo contam como 0)
  const somaD = Array(7).fill(0), cntD = Array(7).fill(0);
  for (let k = 0; k < nDias; k++) { const d = somaDias(ini, k), w = new Date(d + "T12:00:00Z").getUTCDay(); somaD[w] += porDia[d] || 0; cntD[w]++; }
  const med = somaD.map((v, i) => (cntD[i] ? v / cntD[i] : 0)), mxD = Math.max(1, ...med), iMelhor = med.indexOf(Math.max(...med));
  const cardDow = h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Média por dia da semana"),
    med.map((m, i) => h("div", { class: "e-lin dow" }, h("span", { class: "e-rot" }, DSEM[i]), regua(m > 0 ? Math.max(3, (m / mxD) * 100) : 0, i === iMelhor && m > 0 ? "var(--ok)" : "var(--primary)"), h("span", { class: "e-val" }, m ? hm(m) : "–"))),
    sub(Math.max(...med) > 0 ? `Dia mais forte: ${DSEM[iMelhor]} (${hm(med[iMelhor])}). Dias sem estudo contam como 0.` : "Sem sessões nesta janela."));

  // assuntos: status, mais estudados e esquecidos
  const nSt = Object.fromEntries(STATUS.map((st) => [st, D.assuntos.filter((a) => a.status === st).length])), nA = D.assuntos.length;
  const minAss = {}; for (const s of ss) minAss[s.assunto] = (minAss[s.assunto] || 0) + s.minutos;
  const topo = Object.entries(minAss).map(([id, v]) => [assuntoPor(id), v]).filter(([a]) => a).sort((x, y) => y[1] - x[1]).slice(0, 5);
  const ultima = {}; for (const s of todas) if (!ultima[s.assunto] || dia10(s) > ultima[s.assunto]) ultima[s.assunto] = dia10(s);
  const esquecidos = D.assuntos.filter((a) => a.status !== "Dominado").map((a) => ({ a, dd: ultima[a.id] ? dias(ultima[a.id], fim) : null })).filter((x) => x.dd === null || x.dd >= 7)
    .sort((x, y) => (y.dd ?? 1e6) - (x.dd ?? 1e6)).slice(0, 6);
  const cardAss = h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Assuntos"),
    nA ? [h("div", { class: "empilhada", role: "img", "aria-label": STATUS.map((st) => `${st}: ${nSt[st]}`).join(", ") }, STATUS.map((st) => (nSt[st] ? h("i", { style: `flex:${nSt[st]};background:${COR_STATUS[st]}`, title: `${st}: ${nSt[st]}` }) : null))),
      h("div", { class: "tags" }, STATUS.map((st) => tag(st === "Dominado" ? "ok" : st === "Revisando" ? "warn" : "neu", `${st} · ${nSt[st]}`))),
      sub(`${Math.round((nSt.Dominado / nA) * 100)}% dos ${nA} assuntos dominados.`)] : h("p", { class: "vazio" }, "Nenhum assunto cadastrado."),
    topo.length ? h("div", { class: "e-bloco" }, h("div", { class: "tit" }, "Mais estudados na janela"),
      topo.map(([a, v]) => h("div", { class: "mat-lin" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${corMateria(a.materia)}` }), a.titulo), regua((v / topo[0][1]) * 100, corMateria(a.materia)), h("b", { class: "mat-v" }, hm(v))))) : null,
    esquecidos.length ? h("div", { class: "e-bloco" }, h("div", { class: "tit" }, "Parados há 7 dias ou mais"),
      esquecidos.map((x) => h("div", { class: "e-parado" }, h("span", { class: "e-pn" }, x.a.titulo, x.a.materia ? h("small", {}, " · " + x.a.materia) : null), tag(x.dd === null ? "neu" : x.dd >= 21 ? "bad" : "warn", x.dd === null ? "nunca estudado" : `há ${x.dd} dias`)))) : null);

  // desempenho nas revisões (notas dadas em cada revisão)
  const av = ss.filter((s) => s.nota), pAcerto = (l) => Math.round((l.filter((s) => s.nota >= 3).length / l.length) * 100);
  const cardDes = h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Desempenho nas revisões"),
    av.length ? [
      h("div", { class: "e-grade" }, stat(String(av.length), "Avaliadas"), stat(pAcerto(av) + "%", "Taxa de acerto"), stat(n1(av.reduce((t, s) => t + s.nota, 0) / av.length) + "/4", "Nota média")),
      NOTAS.map(([n, ic, nome]) => { const q = av.filter((s) => s.nota === n).length;
        return h("div", { class: "e-lin" }, h("span", { class: "e-rot nota-rot" }, `${ic} ${nome}`), regua((q / av.length) * 100, n >= 3 ? "var(--ok)" : n === 2 ? "var(--warn)" : "var(--bad, #d9534f)"), h("span", { class: "e-val" }, `${q} · ${Math.round((q / av.length) * 100)}%`)); }),
      (() => { // taxa de acerto por semana (8 semanas)
        const sems = Array.from({ length: 8 }, (_, i) => { const a = somaDias(semIni, (i - 7) * 7), b = somaDias(a, 6), l = D.sessoes.filter((s) => s.nota && dia10(s) >= a && dia10(s) <= b); return { a, l }; }).filter((x) => x.l.length);
        return sems.length > 1 ? h("div", { class: "e-bloco" }, h("div", { class: "tit" }, "Taxa de acerto por semana"),
          sems.map((x) => h("div", { class: "e-lin" }, h("span", { class: "e-rot" }, fmt(x.a)), regua(pAcerto(x.l), pAcerto(x.l) >= 70 ? "var(--ok)" : "var(--warn)"), h("span", { class: "e-val" }, `${pAcerto(x.l)}% · ${x.l.length}`)))) : null; })(),
      (() => { // assuntos que mais pedem atenção: pior nota média (mín. 2 avaliações)
        const g = {}; for (const s of av) (g[s.assunto] ||= []).push(s.nota);
        const fracos = Object.entries(g).map(([id, l]) => ({ a: assuntoPor(id), m: l.reduce((t, x) => t + x, 0) / l.length, n: l.length, e: l.filter((x) => x === 1).length })).filter((x) => x.a && x.n >= 2 && x.m < 3).sort((x, y) => x.m - y.m).slice(0, 5);
        return fracos.length ? h("div", { class: "e-bloco" }, h("div", { class: "tit" }, "Assuntos que mais pedem atenção"),
          fracos.map((x) => h("div", { class: "e-parado" }, h("span", { class: "e-pn" }, x.a.titulo, x.a.materia ? h("small", {}, " · " + x.a.materia) : null), tag(x.m < 2 ? "bad" : "warn", `nota ${n1(x.m)} · ${x.e ? plural(x.e, "erro", "erros") : plural(x.n, "revisão", "revisões")}`)))) : null; })(),
      sub("Taxa de acerto = revisões avaliadas como Bom ou Fácil. Assuntos com nota média abaixo de 3 (mín. 2 avaliações) voltam com revisões mais frequentes.")]
    : h("p", { class: "vazio" }, "Avalie suas revisões (Errei, Difícil, Bom ou Fácil) para ver o desempenho aqui."));

  // revisões e metas dos assuntos
  const pend = pendentesRev(), atrasadas = pend.filter((a) => a.prox < fim).length;
  const comMeta = D.assuntos.filter((a) => a.meta), cumpridas = comMeta.filter((a) => (IDX.assunto[a.id] || 0) >= a.meta).length;
  const venc = D.assuntos.filter((a) => a.prazo && a.prazo < fim && a.status !== "Dominado").length;
  const cardRev = h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Revisões e metas"),
    h("div", { class: "e-grade" },
      stat(String(D.assuntos.reduce((t, a) => t + a.revs, 0)), "Revisões feitas"), stat(String(pend.length), "Pendentes"), stat(String(atrasadas), "Atrasadas"),
      stat(comMeta.length ? `${cumpridas}/${comMeta.length}` : "—", "Metas de tempo"), stat(String(venc), "Prazos vencidos"), stat(String(D.assuntos.filter((a) => a.status === "Dominado").length), "Dominados")),
    sub("Metas de tempo: assuntos com meta cadastrada que já a cumpriram (todo o histórico). Prazos vencidos: assuntos não dominados com prazo anterior a hoje."));

  return [...seletor, cardRitmo, cardDes, cardSemanas, cardMat, cardDow, cardAss, cardRev];
}

// ===== Tela =====
function irAba(a) { aba = a; editId = null; render(); }
function render() {
  if (!logado || !temDados) return;
  const foco = document.activeElement;
  indexa();
  $("data").textContent = new Date(D.hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const pend = pendentesRev().length;
  $("resumo").textContent = `${hm(IDX.dia[D.hoje] || 0)} hoje · ${pend ? plural(pend, "revisão pendente", "revisões pendentes") : "sem revisões pendentes"}`;
  for (const [id, nome] of [["t-estudar", "estudar"], ["t-assuntos", "assuntos"], ["t-plano", "plano"], ["t-analises", "analises"]]) $(id).setAttribute("aria-selected", aba === nome);
  $("t-plano").textContent = pend ? `Plano · ${pend}` : "Plano";
  $("app").replaceChildren(...(aba === "estudar" ? telaEstudar() : aba === "assuntos" ? telaAssuntos() : aba === "analises" ? telaAnalises() : telaPlano()).flat().filter(Boolean));
  if (foco && foco !== document.activeElement && foco.isConnected && $("app").contains(foco)) foco.focus({ preventScroll: true });
}

// ===== Eventos =====
$("t-estudar").onclick = () => irAba("estudar");
$("t-assuntos").onclick = () => irAba("assuntos");
$("t-plano").onclick = () => irAba("plano");
$("t-analises").onclick = () => irAba("analises");
$("recarregar").onclick = () => { if (!logado) return; mostrarErro(null); carregar(true); };
$("sair").onclick = sair;
document.addEventListener("visibilitychange", () => { if (!document.hidden && logado) carregar(); });
D.hoje = hojeBR();
try { metaDia = Number(localStorage.getItem(METAK)) || 60; } catch {}
const guardado = lerCache();
if (guardado) { D = { ...D, ...guardado }; temDados = true; render(); } // mostra na hora; atualiza em seguida
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
carregar(); carregaMeta();
