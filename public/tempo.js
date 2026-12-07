/* ====== AJUSTE AQUI: endereço do Worker, sem barra no final ====== */
const API = "";
/* ================================================================= */

const PROD = ["Estudo", "Leitura", "Atividade física"]; // entram nos totais e sequências
const CATS = [...PROD, "Tela"]; // Tela: tem limite máximo e fica fora dos totais
const COR = { "Estudo": "var(--c-estudo)", "Leitura": "var(--c-leitura)", "Atividade física": "var(--c-atividade)", "Tela": "var(--c-tela)" };
const METAS_PADRAO = { "Estudo": 60, "Leitura": 15, "Atividade física": 45, "Tela": 120 };
const DIAS_BUSCA = 400; // histórico carregado do Notion

const $ = (id) => document.getElementById(id);
const ls = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

let registros = ls.get("tempo_cache", []);
let metas = { ...METAS_PADRAO, ...ls.get("tempo_metas", {}) };
let mesOff = 0, aba = ls.get("tempo_aba", "hoje");
let diasMeta = ls.get("tempo_dias", {}), tol = ls.get("tempo_tol", 0), freq = ls.get("tempo_freq", {}), editId = null, cron = ls.get("tempo_cron", null);
// freq[c] = N (1 a 6): meta SEMANAL, "N vezes por semana em qualquer dia"; vazio/0 = meta por dia.
// Nas contas por dia, uma categoria semanal conta como folga (meta 0): não quebra sequência diária nem entra em dias esperados.
const ehSem = (c) => (freq[c] || 0) > 0;
const metaDia = (c, d) => { if (ehSem(c)) return 0; const v = diasMeta[c]?.[dow(d)]; return v == null ? (metas[c] || 1) : v; }; // 0 = folga
let semOff = 0; // 0 = semana atual, -1 = semana passada, -2 = retrasada...

/* ---------- gravações otimistas ---------- */
// A tela muda na hora; o Notion confirma depois. Enquanto há gravação em andamento, ou se alguma começou
// depois de um carregamento, a resposta dele é descartada (estaria velha) e pedimos outra.
let pendentes = 0, versao = 0, recarregar = false, seqTmp = 0;
const ehTmp = (r) => String(r.id).startsWith("tmp:");
const salvaCache = () => ls.set("tempo_cache", registros.filter((r) => !ehTmp(r)).map(({ salvando, ...r }) => r)); // não guarda registro novo sem confirmação
const inicioGravacao = () => { pendentes++; versao++; };
function fimGravacao() {
  pendentes--; versao++;
  if (!pendentes && recarregar) { recarregar = false; carregar(); }
}
window.addEventListener("beforeunload", (e) => { if (pendentes) { e.preventDefault(); e.returnValue = ""; } });
const novoTmp = (v) => ({ ...v, id: "tmp:" + ++seqTmp });

async function criarRegistro(v) {
  const tmp = novoTmp(v);
  inicioGravacao(); registros.push(tmp); render();
  try {
    const d = await api("/api/registro", { method: "POST", body: JSON.stringify(v) });
    registros = registros.map((r) => (r.id === tmp.id ? d.registro : r)); salvaCache();
  } catch (e) {
    registros = registros.filter((r) => r.id !== tmp.id);
    if (e.message !== "401") recarregar = true; // confere no servidor se chegou a gravar
    throw e;
  } finally { fimGravacao(); render(); }
}

/* ---------- somar no registro do dia (mesma data + categoria, sem nome) ---------- */
// Cada toque em +15/+30/+60 soma no registro do dia em vez de criar outro. As gravações vão em fila (uma por vez),
// então 7 toques seguidos viram 1 registro com a soma. Registros com nome próprio nunca são misturados.
const semNome = (r) => !r.nome || r.nome === `${r.categoria} ${r.data}`;
const achaDoDia = (v) => registros.find((r) => !r.externo && r.data === v.data && r.categoria === v.categoria && semNome(r));
const pendSoma = new Map(); // "data|categoria" -> minutos ainda não confirmados pelo servidor
let filaSoma = Promise.resolve();
function somarTempo(v) {
  const k = v.data + "|" + v.categoria;
  let loc = achaDoDia(v);
  if ((loc ? loc.minutos : 0) + v.minutos > 1440) return Promise.reject(new Error(`o total de ${v.categoria} em ${rotulo(v.data)} passaria de 1440 min`));
  inicioGravacao();
  if (!loc) { loc = { id: "tmp:" + ++seqTmp, nome: "", categoria: v.categoria, data: v.data, minutos: 0 }; registros.push(loc); }
  loc.minutos += v.minutos; loc.salvando = true;
  pendSoma.set(k, (pendSoma.get(k) || 0) + v.minutos);
  render();
  const op = filaSoma.then(() => executaSoma(v, k));
  filaSoma = op.catch(() => {});
  return op;
}
async function executaSoma(v, k) {
  const baixa = () => { const r = (pendSoma.get(k) || 0) - v.minutos; if (r > 0) pendSoma.set(k, r); else pendSoma.delete(k); return Math.max(0, r); };
  try {
    const alvo = achaDoDia(v);
    const d = alvo && !ehTmp(alvo)
      ? await api("/api/registro/somar", { method: "POST", body: JSON.stringify({ id: alvo.id, minutos: v.minutos }) })
      : await api("/api/registro", { method: "POST", body: JSON.stringify({ ...v, somar: true }) });
    const resta = baixa(), l = achaDoDia(v);
    const novo = { ...d.registro, minutos: d.registro.minutos + resta, ...(resta ? { salvando: true } : {}) };
    registros = registros.map((r) => (r === l ? novo : r));
    if (!resta) salvaCache();
  } catch (e) {
    baixa();
    const l = achaDoDia(v);
    if (l) {
      l.minutos -= v.minutos;
      if (l.minutos <= 0 && ehTmp(l)) registros = registros.filter((r) => r !== l);
      else if (!pendSoma.has(k)) l.salvando = false;
    }
    if (e.message !== "401") recarregar = true;
    throw e;
  } finally { fimGravacao(); render(); }
}
// Junta os registros repetidos que já existem (sem nome, mesma data e categoria)
async function unificar() {
  inicioGravacao();
  let total = 0, ignorados = 0;
  try {
    for (let i = 0; i < 20; i++) {
      const d = await api("/api/registro/mesclar", { method: "POST", body: "{}" });
      total += d.arquivados; ignorados = d.ignorados;
      if (!d.restantes || !d.arquivados) break;
    }
    aviso(total ? `${total} registro(s) repetido(s) unificado(s) ✅` + (ignorados ? ` (${ignorados} grupo(s) ignorado(s): somariam mais de 1440 min)` : "") : "Nada para unificar: não há registros repetidos no mesmo dia e categoria.", true);
  } catch (e) { if (e.message !== "401") aviso("Não concluiu a unificação: " + e.message, false); }
  finally { recarregar = true; fimGravacao(); }
}

/* ---------- datas (horário de Brasília) ---------- */
const hojeStr = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const dt = (s) => new Date(s + "T12:00:00Z");
const addDias = (s, n) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = (s) => dt(s).getUTCDay(); // 0 = domingo
const inicioSemana = (s) => addDias(s, -dow(s));

/* ---------- metas semanais (N vezes por semana, em qualquer dia; semana dom–sáb) ---------- */
// Uma "vez" = um dia com pelo menos metas[c] minutos na categoria. Conta de s (domingo) até o sábado, ou até hoje.
const vz = (n) => (n === 1 ? "vez" : "vezes");
const vezesSem = (mp, c, s, hoje) => { let n = 0; for (let d = s; d <= minD(addDias(s, 6), hoje); d = addDias(d, 1)) if ((mp[d]?.[c] || 0) >= metas[c]) n++; return n; };
const primeiroDom = (a) => addDias(a, (7 - dow(a)) % 7);
// Vezes cumpridas / vezes na meta, nas semanas que COMEÇAM entre a e b. Semana em andamento sem a meta ainda não conta;
// semana que começou antes do 1º registro fica de fora.
function taxaSem(mp, c, a, b, d0, hoje) {
  const n = freq[c]; let ok = 0, tot = 0;
  for (let s = primeiroDom(a); s <= minD(b, hoje); s = addDias(s, 7)) {
    if (s < d0) continue;
    const v = Math.min(vezesSem(mp, c, s, hoje), n);
    if (addDias(s, 6) >= hoje && v < n) continue;
    ok += v; tot += n;
  }
  return { ok, n: tot, pct: tot ? Math.round((ok / tot) * 100) : null, sem: true };
}
// Sequência em SEMANAS cumpridas. A semana atual ainda não cumprida não quebra a sequência.
function seqSem(mp, c, d0, hoje) {
  const n = freq[c]; let run = 0, max = 0;
  for (let s = primeiroDom(d0); s <= hoje; s = addDias(s, 7)) {
    if (vezesSem(mp, c, s, hoje) >= n) { run++; if (run > max) max = run; }
    else if (addDias(s, 6) >= hoje) continue;
    else run = 0;
  }
  return { atual: run, max, un: "sem" };
}
function quebrasSem(mp, c, d0, hoje) {
  const n = freq[c], q = []; let run = 0;
  for (let s = primeiroDom(d0); s <= hoje; s = addDias(s, 7)) {
    const v = vezesSem(mp, c, s, hoje);
    if (v >= n) run++;
    else if (addDias(s, 6) >= hoje) continue;
    else { if (run > 0) q.push({ d: s, perdida: run, v, m: n, sem: true }); run = 0; }
  }
  return q;
}
const rotulo = (s) => s.slice(8, 10) + "/" + s.slice(5, 7);

const fmt = (m) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${String(r).padStart(2, "0")}` : `${r} min`; };

/* ---------- agregação ---------- */
function porDia() {
  const mp = {};
  for (const r of registros) {
    if (!r.data || !CATS.includes(r.categoria)) continue;
    (mp[r.data] ??= {})[r.categoria] = ((mp[r.data] ?? {})[r.categoria] || 0) + (r.minutos || 0);
  }
  return mp;
}
const soma = (mp, de, ate, cat) => {
  let t = 0;
  for (let d = de; d <= ate; d = addDias(d, 1)) t += (mp[d]?.[cat]) || 0;
  return t;
};

/* ---------- renderização ---------- */
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const addMes = (s, n) => { const d = dt(s.slice(0, 8) + "01"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
const nDias = (a, b) => Math.round((dt(b) - dt(a)) / 864e5) + 1;
const minD = (a, b) => (a < b ? a : b);
const maxD = (a, b) => (a > b ? a : b);
const classe = (d, inv) => ((inv ? d <= 0 : d >= 0) ? "up" : "down");
const dif = (d, inv) => `<td class="${classe(d, inv)}">${d >= 0 ? "+" : ""}${d}</td>`;
// variação percentual da média por dia (compara bem períodos de tamanhos diferentes)
const varPct = (a, na, b, nb, inv) => {
  if (!b) return `<td class="mut">—</td>`;
  const p = Math.round(((a / na) / (b / nb) - 1) * 100);
  return `<td class="${classe(p, inv)}">${p >= 0 ? "+" : ""}${p}%</td>`;
};
const curto = (c) => c.replace("Atividade física", "Ativ. fís.");
const totalDia = (mp, d) => PROD.reduce((s, c) => s + (mp[d]?.[c] || 0), 0);
const totalDiaD = (mp, d) => PROD.reduce((s, c) => s + (ehSem(c) ? 0 : (mp[d]?.[c] || 0)), 0); // só categorias com meta por dia

// Dias com meta batida: ignora folgas, dias antes do 1º registro e o dia de hoje enquanto ainda não bateu
function taxaMeta(mp, c, a, b, d0, hoje) {
  let ok = 0, n = 0;
  for (let d = maxD(a, d0); d <= minD(b, hoje); d = addDias(d, 1)) {
    const m = metaDia(c, d);
    if (m === 0) continue;
    const bateu = (mp[d]?.[c] || 0) >= m;
    if (d === hoje && !bateu) continue;
    n++; if (bateu) ok++;
  }
  return { ok, n, pct: n ? Math.round((ok / n) * 100) : null };
}
const taxa = (mp, c, a, b, d0, hoje) => (ehSem(c) ? taxaSem(mp, c, a, b, d0, hoje) : taxaMeta(mp, c, a, b, d0, hoje));
const txtTaxa = (t) => (t.n ? `${t.pct}% <span class="mut">${t.ok}/${t.n}</span>` : `<span class="mut">—</span>`);

// Saldo de Tela: limite x dias - uso (positivo = sobrou). Dia sem registro conta como zero.
function saldoTela(mp, a, b, d0) {
  const lim = metas["Tela"] || 1;
  let uso = 0, dias = 0, acima = 0;
  for (let d = maxD(a, d0); d <= b; d = addDias(d, 1)) { const v = mp[d]?.["Tela"] || 0; uso += v; dias++; if (v > lim) acima++; }
  return { uso, dias, acima, saldo: lim * dias - uso };
}
const txtSaldo = (s) => `<b class="${s >= 0 ? "up" : "down"}">${fmt(Math.abs(s))} ${s >= 0 ? "abaixo do limite" : "acima do limite ⚠️"}</b>`;

// Saldo das categorias produtivas: feito - meta dos dias do período (folgas têm meta 0). Positivo = acima da meta.
function saldoCat(mp, c, a, b, d0) {
  if (ehSem(c)) return { feito: 0, meta: 0, dias: 0, abaixo: 0, saldo: 0 }; // meta semanal: vê-se em "Metas batidas"
  let feito = 0, meta = 0, dias = 0, abaixo = 0;
  for (let d = maxD(a, d0); d <= b; d = addDias(d, 1)) {
    const m = metaDia(c, d), v = mp[d]?.[c] || 0; feito += v; meta += m; dias++;
    if (m > 0 && v < m) abaixo++;
  }
  return { feito, meta, dias, abaixo, saldo: feito - meta };
}
const celSaldo = (x) => (x.dias ? `<td class="${x.saldo >= 0 ? "up" : "down"}">${x.saldo >= 0 ? "+" : "−"}${fmt(Math.abs(x.saldo))}</td>` : `<td class="mut">—</td>`);

function composicao(mp, a, b) {
  const v = PROD.map((c) => soma(mp, a, b, c)), t = v.reduce((s, x) => s + x, 0);
  const cab = `<div class="u-mt6 row" ><span class="mut">${rotulo(a)}–${rotulo(b)}</span></div>`;
  if (!t) return cab + `<div class="comp"></div><div class="mut">Sem minutos no período.</div>`;
  const pct = v.map((x) => Math.round((x / t) * 100));
  return cab + `<div class="comp" role="img" aria-label="${PROD.map((c, i) => `${c} ${pct[i]}%`).join(", ")}">${PROD.map((c, i) => v[i] ? `<i data-flex="${v[i]}" data-bg="${COR[c]}" title="${c}: ${v[i]} min (${pct[i]}%)"></i>` : "").join("")}</div>
    <div class="leg">${PROD.map((c, i) => `<span class="mut"><i class="dot" data-bg="${COR[c]}"></i>${curto(c)} ${pct[i]}%</span>`).join("")}</div>`;
}

// ---- comparação visual: barras pareadas (atual cheia × anterior clara), chips de variação e "pips" de dias com meta ----
function chipVar(a, na, b, nb, inv, unidade) {
  const d = a - b;
  if (!a && !b) return `<span class="dchip neu">—</span>`;
  const p = b ? Math.round(((a / na) / (b / nb) - 1) * 100) : null;
  const ref = p !== null ? p : d;
  const cls = ref === 0 ? "neu" : (inv ? ref < 0 : ref > 0) ? "up" : "down";
  const seta = ref === 0 ? "＝" : ref > 0 ? "▲" : "▼";
  const txt = p !== null ? `${p > 0 ? "+" : ""}${p}%` : "novo";
  return `<span class="dchip ${cls}" title="Variação da média por dia">${seta} ${txt}</span><span class="dabs">${d === 0 ? "igual" : (d > 0 ? "+" : "−") + fmt(Math.abs(d))}</span>`;
}
function linhaBarra(v, max, cor, prev) {
  const w = v ? Math.max(2, Math.round((v / max) * 100)) : 0;
  return `<div class="cmp-lin${prev ? " prev" : ""}"><div class="bar cmp-b" aria-hidden="true"><i data-w="${w}" data-bg="${cor}"></i></div><span class="cmp-v">${v ? fmt(v) : "0"}</span></div>`;
}
function blocoBarra(nome, cor, a, b, nA, nB, max, inv) {
  return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${cor}"></i>${nome}</span><span class="dtopo">${chipVar(a, nA, b, nB, inv)}</span></div>
    ${linhaBarra(a, max, cor, false)}${linhaBarra(b, max, cor, true)}</div>`;
}
function linhaPips(t, c, prev) {
  if (!t.n) return `<div class="cmp-lin${prev ? " prev" : ""}"><div class="pips"></div><span class="cmp-v mut">—</span></div>`;
  const pips = Array.from({ length: t.n }, (_, i) => (i < t.ok ? `<i data-bg="${COR[c]}"></i>` : "<i></i>")).join("");
  return `<div class="cmp-lin${prev ? " prev" : ""}"><div class="pips" aria-hidden="true">${pips}</div><span class="cmp-v">${t.pct}% <span class="mut">${t.ok}/${t.n}${t.sem ? " vezes" : ""}</span></span></div>`;
}

function linhaSaldo(x, max, prev) {
  if (!x.dias) return `<div class="cmp-lin${prev ? " prev" : ""}"><div class="div"><span class="mut">—</span></div><span class="cmp-v mut">—</span></div>`;
  const w = x.saldo ? Math.max(3, Math.round((Math.abs(x.saldo) / max) * 100)) : 0, ok = x.saldo >= 0;
  const barra = `<i data-w="${w}" data-bg="${ok ? "var(--ok)" : "var(--bad)"}"></i>`;
  return `<div class="cmp-lin${prev ? " prev" : ""}"><div class="div" aria-hidden="true"><span class="neg">${ok ? "" : barra}</span><span class="pos">${ok ? barra : ""}</span></div><span class="cmp-v ${ok ? "up" : "down"}">${ok ? "+" : "−"}${fmt(Math.abs(x.saldo))}</span></div>`;
}

function tabelaComp(mp, a0, a1, b0, b1, d0, hoje) {
  const nA = nDias(a0, a1), nB = nDias(b0, b1);
  const vA = PROD.map((c) => soma(mp, a0, a1, c)), vB = PROD.map((c) => soma(mp, b0, b1, c));
  const totA = vA.reduce((s, x) => s + x, 0), totB = vB.reduce((s, x) => s + x, 0);
  const mA = Math.round(totA / nA), mB = Math.round(totB / nB);
  const max = Math.max(1, ...vA, ...vB);
  const tA = soma(mp, a0, a1, "Tela"), tB = soma(mp, b0, b1, "Tela");
  const rA = `${rotulo(a0)}–${rotulo(a1)}`, rB = `${rotulo(b0)}–${rotulo(b1)}`;
  const tile = (nome, x, y, chip) => `<div class="tile"><div class="mut">${nome}</div><div class="tile-v">${fmt(x)}</div><div class="tile-d">${chip}</div><div class="mut tile-ant">antes: ${fmt(y)}</div></div>`;
  const taxas = PROD.map((c) => {
    const a = taxa(mp, c, a0, a1, d0, hoje), b = taxa(mp, c, b0, b1, d0, hoje);
    const chip = a.n && b.n ? (a.pct === b.pct ? `<span class="dchip neu">＝ igual</span>` : `<span class="dchip ${a.pct > b.pct ? "up" : "down"}">${a.pct > b.pct ? "▲ +" : "▼ "}${a.pct - b.pct} p.p.</span>`) : `<span class="dchip neu">—</span>`;
    return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</span><span class="dtopo">${chip}</span></div>${linhaPips(a, c, false)}${linhaPips(b, c, true)}</div>`;
  }).join("");
  const sA = saldoTela(mp, a0, a1, d0), sB = saldoTela(mp, b0, b1, d0);
  const cab = `<th>${rA}</th><th>${rB}</th>`;
  return `<div class="cmp-leg"><span><i class="sw"></i>${rA}</span><span><i class="sw prev"></i>${rB}</span></div>
    <div class="tiles">${tile("Total produtivo", totA, totB, chipVar(totA, nA, totB, nB))}${tile("Média/dia", mA, mB, chipVar(totA, nA, totB, nB))}</div>
    ${PROD.map((c, i) => blocoBarra(c, COR[c], vA[i], vB[i], nA, nB, max)).join("")}
    ${blocoBarra("Tela <span class=\"mut\">(fora do total)</span>", COR["Tela"], tA, tB, nA, nB, Math.max(1, tA, tB), true)}
    <div class="sub">Metas batidas${PROD.some(ehSem) ? " (dias · nas semanais, vezes na semana)" : ""}</div>${taxas}
    <div class="sub">Composição do tempo produtivo</div>${composicao(mp, a0, a1)}${composicao(mp, b0, b1)}
    <div class="sub">Saldo por categoria</div>
    <div class="cmp-leg"><span class="down">◀ falta / acima do limite</span><span class="up">sobra / abaixo do limite ▶</span></div>
    ${(() => {
      const L = PROD.map((c) => ({ c, x: saldoCat(mp, c, a0, a1, d0), y: saldoCat(mp, c, b0, b1, d0), nome: c, falta: "abaixo" }))
        .concat([{ c: "Tela", x: sA, y: sB, nome: "Tela", falta: "acima" }]);
      const mx = Math.max(1, ...L.flatMap((l) => [Math.abs(l.x.saldo), Math.abs(l.y.saldo)]));
      return L.map((l) => `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[l.c]}"></i>${l.nome}</span>${l.x.dias ? `<span class="dabs">${l.x[l.falta === "abaixo" ? "abaixo" : "acima"]} dia(s) ${l.falta} ${l.falta === "abaixo" ? "da meta" : "do limite"}</span>` : ""}</div>
        ${linhaSaldo(l.x, mx, false)}${linhaSaldo(l.y, mx, true)}</div>`).join("");
    })()}
    <div class="u-mt6 mut" >Estudo, Leitura e Atividade: feito − meta dos dias do período (+ = acima da meta, − = falta). Tela: limite − uso (+ = abaixo do limite). "Dias abaixo" conta os dias abaixo da meta; em Tela, os dias acima do limite. Folgas ficam de fora; dia sem registro conta como zero.${PROD.some(ehSem) ? " Metas semanais (N vezes por semana) não entram no saldo: veja Metas batidas acima, onde cada vez é um dia com o mínimo." : ""}</div>`;
}

function seqInfo(mp, c, d0, hoje) {
  if (ehSem(c)) return seqSem(mp, c, d0, hoje);
  let run = 0, max = 0, faltas = 0;
  // Se a janela começa no meio da semana, a tolerância dessa 1ª semana parcial é proporcional aos dias restantes
  if (dow(d0) !== 0) faltas = tol - Math.floor((tol * (7 - dow(d0))) / 7);
  for (let d = d0; d <= hoje; d = addDias(d, 1)) {
    if (dow(d) === 0) faltas = 0;
    const m = metaDia(c, d);
    if (m === 0) continue;                                   // folga: não conta nem quebra
    if ((mp[d]?.[c] || 0) >= m) { run++; if (run > max) max = run; }
    else if (d === hoje) continue;                           // hoje ainda pode bater a meta
    else if (faltas < tol) faltas++;                         // falta tolerada
    else run = 0;
  }
  return { atual: run, max };
}

function render() {
  const mp = porDia(), hoje = hojeStr();
  $("data").textContent = new Date(hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  // janela de cálculo: do 1º registro, limitada aos últimos DIAS_BUSCA dias (um registro isolado e antigo não estica a sequência)
  const datas = Object.keys(mp).sort(), d0 = maxD(datas[0] || hoje, addDias(hoje, -(DIAS_BUSCA - 1)));
  const iniAtual = inicioSemana(hoje);
  // só a aba visível é redesenhada
  if (aba === "hoje") renderHoje(mp, hoje, d0, iniAtual);
  else if (aba === "semanas") renderSemanas(mp, hoje, d0, iniAtual);
  else if (aba === "meses") renderMeses(mp, hoje, d0);
  else if (aba === "analises") renderAnalises(mp, hoje, d0, iniAtual, datas);
}

/* ---------- estados (mesmo vocabulário em Tempo, Tarefas e Leitura) ---------- */
const ESTADO = { ok: { t: "Em dia", g: "✓", pill: "ok" }, atrasada: { t: "Atrasada", g: "▼", pill: "bad" }, folga: { t: "Folga", g: "–", pill: "none" }, andamento: { t: "Em andamento", g: "…", pill: "none" } };
// meta de um dia: folga (meta 0) · em dia (bateu) · em andamento (hoje, ainda dá tempo) · atrasada
const estadoDia = (v, ref, d, hoje) => (ref === 0 ? "folga" : v >= ref ? "ok" : d === hoje ? "andamento" : "atrasada");

// Estado SEMANAL de uma categoria "N× por semana": conta as vezes cumpridas (dias com o mínimo) dentro da semana dom–sáb
// e verifica se ainda cabe cumprir. Semana fechada: vale o resultado final.
const estadoSemanaCat = (mp, c, d, hoje) => {
  const n = freq[c] || 1, mn = metas[c] || 1;
  const ini = inicioSemana(d), fim = addDias(ini, 6);
  const fechado = fim < hoje;
  // dia passado da semana corrente: vale o resultado da semana até hoje
  if (!fechado && d < hoje) return estadoSemanaCat(mp, c, hoje, hoje);
  const ate = fechado ? fim : hoje;
  let cnt = 0;
  for (let x = ini; x <= ate; x = addDias(x, 1)) if ((mp[x]?.[c] || 0) >= mn) cnt++;
  if (fechado) return cnt >= n ? "ok" : "atrasada";
  const faltam = Math.max(0, n - cnt);
  const restoDias = 6 - dow(hoje) + ((mp[hoje]?.[c] || 0) >= mn ? 0 : 1);
  return faltam === 0 ? "ok" : faltam > restoDias ? "atrasada" : "andamento";
};
// Junta o estado das metas por dia com o das categorias semanais; prevalece o mais grave (atrasada > andamento > ok > folga).
// "Em andamento" de meta semanal só aparece em dia sem meta diária (se há meta por dia, ela é que vale).
const estadoDiaCombinado = (base, mp, d, hoje) => {
  const peso = { atrasada: 3, andamento: 2, ok: 1, folga: 0 };
  let k = base;
  for (const c of PROD) if (ehSem(c)) {
    const s = estadoSemanaCat(mp, c, d, hoje);
    if (s === "andamento" && d !== hoje && base !== "folga") continue;
    if (peso[s] > peso[k]) k = s;
  }
  return k;
};
const pilula = (k, texto) => `<span class="pill ${ESTADO[k].pill}"><span aria-hidden="true">${ESTADO[k].g}</span>${texto || ESTADO[k].t}</span>`;
const pilulaTela = (ok, texto) => `<span class="pill ${ok ? "ok" : "bad"}"><span aria-hidden="true">${ok ? "✓" : "▲"}</span>${texto}</span>`;
let listaCompleta = false, filtroLista = ""; // filtroLista: categoria escolhida ("" = todas)
function filtraLista(i) { filtroLista = i < 0 ? "" : CATS[i]; listaCompleta = false; render(); }
function alternaLista() { listaCompleta = !listaCompleta; render(); }

function renderHoje(mp, hoje, d0, iniAtual) {
  const ini = maxD(iniAtual, d0);
  const cats = PROD.map((c) => {
    const v = mp[hoje]?.[c] || 0, m = metaDia(c, hoje), seq = seqInfo(mp, c, d0, hoje);
    if (ehSem(c)) { // meta semanal: quantas vezes já foram (dom–sáb) e se ainda cabe cumprir
      const n = freq[c], mn = metas[c], bateu = v >= mn, cnt = vezesSem(mp, c, iniAtual, hoje), faltam = Math.max(0, n - cnt);
      const rest = 6 - dow(hoje) + (bateu ? 0 : 1); // dias que ainda dá para usar (hoje só conta se ainda não bateu)
      return { c, v, m: 0, k: faltam === 0 ? "ok" : faltam > rest ? "atrasada" : "andamento", seq, sem: { n, mn, bateu, cnt, faltam, rest } };
    }
    return { c, v, m, k: estadoDia(v, m, hoje, hoje), seq };
  });
  const comMeta = cats.filter((x) => x.m > 0), emDia = comMeta.filter((x) => x.k === "ok").length;
  const sems = cats.filter((x) => x.sem), semOk = sems.filter((x) => x.k === "ok").length;
  const alvoDia = comMeta.reduce((s, x) => s + x.m, 0), feitoDia = comMeta.reduce((s, x) => s + Math.min(x.v, x.m), 0);
  const lim = metas["Tela"] || 1, vt = mp[hoje]?.["Tela"] || 0, sh = saldoTela(mp, hoje, hoje, hoje), ss = saldoTela(mp, iniAtual, hoje, d0);
  const telaOk = vt <= lim;

  // cabeçalho compacto: metas em dia + saldo de Tela, barra de progresso e sequência
  const seg = comMeta.filter((x) => x.v > 0).map((x) => `<i data-flex="${Math.min(x.v, x.m)}" data-bg="${COR[x.c]}" title="${x.c}: ${x.v} min"></i>`).join("") + (alvoDia > feitoDia ? `<i data-flex="${alvoDia - feitoDia}"></i>` : "");
  const titulo = comMeta.length ? `${emDia} <small>de ${comMeta.length} ${comMeta.length === 1 ? "meta em dia" : "metas em dia"}</small>` + (sems.length ? ` <small>· ${semOk}/${sems.length} ${sems.length === 1 ? "semanal" : "semanais"}</small>` : "")
    : sems.length ? `${semOk} <small>de ${sems.length} ${sems.length === 1 ? "meta semanal cumprida" : "metas semanais cumpridas"}</small>` : `Folga <small>sem metas hoje</small>`;
  const topo = `<div class="dia-topo"><div class="dia-metas">${titulo}</div>${pilulaTela(sh.saldo >= 0, `Tela: ${fmt(Math.abs(sh.saldo))} ${sh.saldo >= 0 ? "abaixo" : "acima"} do limite`)}</div>
    ${comMeta.length ? `<div class="comp" role="img" aria-label="Progresso das metas de hoje: ${Math.round((feitoDia / alvoDia) * 100)}%">${seg}</div>` : ""}
    <div class="seq" title="Dias seguidos batendo a meta (semanas seguidas, nas metas semanais)"><span>Sequência</span>${cats.map((x) => `<span><i class="dot" data-bg="${COR[x.c]}"></i>${curto(x.c)} <b>${x.seq.atual} ${x.seq.un || "d"}</b></span>`).join("")}</div>`;

  const quick = (i) => `<div class="quick">${[15, 30, 60].map((n) => `<button class="sec" aria-label="Adicionar ${n} minutos em ${CATS[i]}" data-ac="rapido" data-a="${i},${n}">+${n}</button>`).join("")}</div>`;
  const linhaCat = (c, pct, cor, valor, pill) => `<div class="cat"><div class="cat-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</span>${pill}</div>
    <div class="bar" aria-hidden="true"><i data-w="${pct}" data-bg="${cor}"></i></div>
    <div class="cat-pe"><span class="cat-valor">${valor}</span>${quick(CATS.indexOf(c))}</div></div>`;
  const linhaSemanal = (x) => {
    const s = x.sem;
    const pill = x.k === "ok" ? pilula("ok", "Meta da semana cumprida")
      : x.k === "atrasada" ? pilula("atrasada", `Não cabe mais: faltam ${s.faltam}`)
      : pilula("andamento", `Faltam ${s.faltam} ${vz(s.faltam)}${s.faltam >= s.rest ? " · sem folga" : ""}`);
    return linhaCat(x.c, Math.min(100, (s.cnt / s.n) * 100), COR[x.c],
      `${s.cnt} de ${s.n} <span class="mut">${vz(s.n)} na semana · hoje ${fmt(x.v)}${s.bateu ? " ✓" : ` (mín. ${fmt(s.mn)})`}</span>`, pill);
  };
  const linhas = cats.map((x) => x.sem ? linhaSemanal(x) : linhaCat(x.c, x.m ? Math.min(100, (x.v / x.m) * 100) : 0, COR[x.c],
    x.k === "folga" ? `${fmt(x.v)} <span class="mut">· sem meta hoje</span>` : `${fmt(x.v)} <span class="mut">de ${fmt(x.m)}</span>`,
    x.k === "andamento" ? pilula("andamento", `Faltam ${fmt(x.m - x.v)}`) : pilula(x.k))).join("")
    + linhaCat("Tela", Math.min(100, (vt / lim) * 100), telaOk ? COR["Tela"] : "var(--bad)", `${fmt(vt)} <span class="mut">limite ${fmt(lim)}</span>`,
      pilulaTela(telaOk, telaOk ? "Dentro do limite" : "Acima do limite"));

  // saldo da semana e recordes: recolhido (consulta, não rotina)
  const semana = PROD.map((c) => {
    if (ehSem(c)) {
      const x = cats.find((y) => y.c === c), s = x.sem;
      const txt = x.k === "ok" ? (s.cnt > s.n ? `${s.cnt} ${vz(s.cnt)} (meta ${s.n})` : "Meta cumprida") : x.k === "atrasada" ? `Não cabe mais · ${s.cnt} de ${s.n}` : `Em andamento · ${s.cnt} de ${s.n}`;
      return `<div class="row"><span><i class="dot" data-bg="${COR[c]}"></i>${c} <span class="mut">· ${s.n}× por semana, mín. ${fmt(s.mn)}</span></span>${pilula(x.k, txt)}</div>`;
    }
    let metaSem = 0, metaOntem = 0, feitoOntem = 0, abaixo = 0;
    for (let d = ini; d <= hoje; d = addDias(d, 1)) {
      const m = metaDia(c, d), v = mp[d]?.[c] || 0; metaSem += m;
      if (d < hoje) { metaOntem += m; feitoOntem += v; if (v < m) abaixo++; }
    }
    const saldo = soma(mp, ini, hoje, c) - metaSem;
    const k = metaSem === 0 ? "folga" : saldo >= 0 ? "ok" : feitoOntem - metaOntem < 0 ? "atrasada" : "andamento";
    const txt = k === "ok" ? (saldo === 0 ? "Meta batida" : `${fmt(saldo)} acima da meta`) : k === "folga" ? "Folga" : `${ESTADO[k].t} · faltam ${fmt(-saldo)}`;
    return `<div class="row"><span><i class="dot" data-bg="${COR[c]}"></i>${c}${abaixo ? ` <span class="mut">· ${abaixo} dia(s) abaixo da meta</span>` : ""}</span>${pilula(k, txt)}</div>`;
  }).join("") + `<div class="row"><span><i class="dot" data-bg="${COR["Tela"]}"></i>Tela</span>${pilulaTela(ss.saldo >= 0, `${fmt(Math.abs(ss.saldo))} ${ss.saldo >= 0 ? "abaixo" : "acima"} do limite`)}</div>
    <div class="u-mt6 mut" >Limite de ${fmt(lim)} por dia · ${ss.acima} dia(s) acima na semana · dia sem registro conta como zero.</div>`;
  const recordes = cats.map((x) => `<span><i class="dot" data-bg="${COR[x.c]}"></i>${curto(x.c)} <b>${x.seq.max} ${x.seq.un || "d"}</b></span>`).join("");
  $("resumo-dia").innerHTML = `<h2>Hoje</h2>${topo}${linhas}
    <details class="saldo"><summary>Saldo da semana e recordes</summary>
      <div class="saldo-bloco"><div class="u-mt0 sub" >Semana (desde ${rotulo(ini)})</div>${semana}</div>
      <div class="saldo-bloco"><div class="u-mt0 sub" >Maior sequência</div><div class="seq">${recordes}</div></div>
    </details>`;

  // Sugestão de categoria: a mais distante da meta de hoje
  const falta = PROD.map((c) => {
    const s = cats.find((x) => x.c === c)?.sem;
    if (s && !s.bateu && s.faltam > 0 && s.faltam >= s.rest) return { c, p: -1, urg: true }; // meta semanal: só dá se for hoje
    const m = metaDia(c, hoje); return { c, p: m ? (mp[hoje]?.[c] || 0) / m : 1 };
  }).filter((x) => x.p < 1).sort((a, b) => a.p - b.p)[0];
  $("f-sug").innerHTML = falta ? `<span class="mut">${falta.urg ? "Precisa ser hoje (meta semanal):" : "Mais longe da meta hoje:"}</span> <button type="button" class="sec" data-ac="usarCat" data-a="${CATS.indexOf(falta.c)}">${falta.c}</button>` : "";

  // Histórico: 6 mais recentes; "Mostrar mais" abre até 30
  $("lista-filtro").innerHTML = [["", "Todos", -1], ...CATS.map((c, i) => [c, curto(c), i])].map(([c, t, i]) => `<button type="button" class="chip" aria-pressed="${filtroLista === c}" data-ac="filtraLista" data-a="${i}">${t} · ${c ? registros.filter((r) => r.categoria === c).length : registros.length}</button>`).join("");
  const todos = [...registros].filter((r) => !filtroLista || r.categoria === filtroLista).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 30), rec = listaCompleta ? todos : todos.slice(0, 6);
  $("lista").innerHTML = (rec.length ? rec.map((r) => {
    const rot = esc(semNome(r) ? r.categoria : r.nome);
    const acoes = r.externo ? `<span class="mut">da Leitura</span>` : ehTmp(r) || r.salvando ? `<span class="mut">salvando…</span>`
      : `<span class="btns"><button class="sec" aria-label="Editar registro de ${rot}" data-ac="editar" data-a="${r.id}">editar</button><button class="sec" aria-label="Apagar registro de ${rot}" data-ac="apagar" data-a="${r.id}">apagar</button></span>`;
    const quando = r.data === hoje ? "Hoje" : r.data === addDias(hoje, -1) ? "Ontem" : rotulo(r.data);
    return `<div class="reg${r.id === editId ? " editando" : ""}"><i class="reg-faixa" data-bg="${COR[r.categoria] || "var(--mute)"}"></i><div class="reg-corpo"><div class="reg-nome">${rot}</div>
      <div class="reg-meta">${quando}${semNome(r) ? "" : " · " + esc(r.categoria)}${r.estimado ? " · estimado pelas páginas" : ""}</div></div><div class="reg-lado"><span class="reg-dur">${r.estimado ? "~" : ""}${fmt(r.minutos)}</span>${acoes}</div></div>`;
  }).join("") : `<div class="mut">${filtroLista ? "Nenhum registro nesta categoria." : "Nenhum registro ainda."}</div>`)
    + (todos.length > 6 ? `<button class="sec mais" data-ac="alternaLista">${listaCompleta ? "Mostrar menos" : `Mostrar mais (${todos.length - 6})`}</button>` : "");
}

function renderSemanas(mp, hoje, d0, iniAtual) {
  // Semana selecionada × anterior
  const ini = addDias(iniAtual, semOff * 7), fim = minD(addDias(ini, 6), hoje);
  $("semana").innerHTML = `<div class="nav">
      <button class="sec" data-ac="mudarSemana" data-a="-1">◀ Anterior</button>
      <b>${rotulo(ini)} a ${rotulo(fim)}${semOff === 0 ? " (atual)" : ""}</b>
      <button class="sec" data-ac="mudarSemana" data-a="1" ${semOff === 0 ? "disabled" : ""}>Próxima ▶</button></div>
    ${tabelaComp(mp, ini, fim, addDias(ini, -7), addDias(ini, -1), d0, hoje)}
    <div class="u-mt6 mut" >${semOff === 0 ? "Semana atual parcial: use a média/dia para comparar. " : ""}Compara com a semana imediatamente anterior.
      ${semOff !== 0 ? `<button class="u-ml6 sec"  data-ac="irSemana" data-a="0">Voltar à atual</button>` : ""}</div>`;

  renderHistorico(mp, hoje, iniAtual);
}

function renderMeses(mp, hoje, d0) {
  // Mês selecionado × anterior
  const mIni = addMes(hoje, mesOff), mFim = minD(addDias(addMes(mIni, 1), -1), hoje), pIni = addMes(mIni, -1);
  $("mes").innerHTML = `<div class="nav">
      <button class="sec" data-ac="mudarMes" data-a="-1">◀ Anterior</button>
      <b>${MESES[+mIni.slice(5, 7) - 1]}/${mIni.slice(0, 4)}${mesOff === 0 ? " (atual)" : ""}</b>
      <button class="sec" data-ac="mudarMes" data-a="1" ${mesOff === 0 ? "disabled" : ""}>Próximo ▶</button></div>
    ${tabelaComp(mp, mIni, mFim, pIni, addDias(mIni, -1), d0, hoje)}
    <div class="u-mt6 mut" >${mesOff === 0 ? "Mês atual parcial: use a média/dia para comparar. " : ""}Compara com o mês anterior ao selecionado.</div>`;

}

function renderHistorico(mp, hoje, iniAtual) {
  // Histórico: últimas 12 semanas
  const NSEM = 12, tw = [];
  for (let k = 0; k <= NSEM; k++) {
    const i0 = addDias(iniAtual, -7 * k), f1 = minD(addDias(i0, 6), hoje), v = PROD.map((c) => soma(mp, i0, f1, c));
    tw.push({ k, i0, f1, v, t: v.reduce((s, x) => s + x, 0) });
  }
  const mxH = Math.max(1, ...tw.slice(0, NSEM).map((w) => w.t));
  $("hist").innerHTML = `<div class="leg hist-leg">${PROD.map((c) => `<span><i class="dot" data-bg="${COR[c]}"></i>${curto(c)}</span>`).join("")}</div>` +
    tw.slice(0, NSEM).map((w, i) => {
      const d = w.t - tw[i + 1].t, md = Math.round(w.t / nDias(w.i0, w.f1));
      const chip = !w.t && !tw[i + 1].t ? "" : `<span class="dchip ${d === 0 ? "neu" : d > 0 ? "up" : "down"}">${d === 0 ? "＝" : d > 0 ? "▲" : "▼"} ${d === 0 ? "igual" : fmt(Math.abs(d))}</span>`;
      const seg = w.v.map((x, j) => (x ? `<i data-flex="${x}" data-bg="${COR[PROD[j]]}" title="${PROD[j]}: ${fmt(x)}"></i>` : "")).join("");
      const larg = w.t ? Math.max(2, Math.round((w.t / mxH) * 100)) : 0;
      return `<div class="hist-lin clk ${w.k === -semOff ? "sel" : ""}" role="button" tabindex="0" data-ac="irSemana" data-a="${-w.k}">
        <div class="hist-topo"><span class="hist-sem">${rotulo(w.i0)}–${rotulo(w.f1)}${w.k === 0 ? ` <span class="mut">(atual)</span>` : ""}</span><span class="hist-tot"><b>${w.t ? fmt(w.t) : "0"}</b> ${chip}</span></div>
        <div class="hbar" aria-hidden="true"><div class="hstack" data-w="${larg}">${seg}</div></div>
        <div class="hist-meta mut">${w.t ? PROD.map((c, j) => (w.v[j] ? `${curto(c)} ${fmt(w.v[j])}` : "")).filter(Boolean).join(" · ") + ` · média ${fmt(md)}/dia` : "Sem registros"}</div></div>`;
    }).join("") +
    `<div class="u-mt6 mut">Toque numa semana para abrir. A seta compara o total com a semana anterior da lista.</div>`;
}

function renderAnalises(mp, hoje, d0, iniAtual, datas) {
  // Janelas
  const jan = [["Hoje", hoje, hoje], ["Ontem", addDias(hoje, -1), addDias(hoje, -1)], ["Últimos 7 dias", addDias(hoje, -6), hoje], ["Últimos 30 dias", addDias(hoje, -29), hoje]];
  $("janelas").innerHTML = `<div class="leg hist-leg">${PROD.map((c) => `<span><i class="dot" data-bg="${COR[c]}"></i>${curto(c)}</span>`).join("")}</div>` +
    jan.map(([n, a, b]) => {
      const v = PROD.map((c) => soma(mp, a, b, c)), t = v.reduce((s, x) => s + x, 0), nd = nDias(a, b);
      const seg = v.map((x, j) => (x ? `<i data-flex="${x}" data-bg="${COR[PROD[j]]}" title="${PROD[j]}: ${fmt(x)}"></i>` : "")).join("");
      return `<div class="hist-lin"><div class="hist-topo"><span class="hist-sem">${n}</span><span class="hist-tot"><b>${t ? fmt(t) : "0"}</b>${nd > 1 && t ? ` <span class="mut">${fmt(t / nd)}/dia</span>` : ""}</span></div>
        <div class="hbar" aria-hidden="true"><div class="hstack"${t ? ' data-w="100"' : ""}>${seg}</div></div>
        <div class="hist-meta mut">${t ? PROD.map((c, j) => (v[j] ? `${curto(c)} ${fmt(v[j])}` : "")).filter(Boolean).join(" · ") : "Sem registros"}</div></div>`;
    }).join("") + `<div class="u-mt6 mut">Cada janela é independente; a barra mostra como o total se divide entre as 3 categorias (sem Tela).</div>`;

  // Gráfico 14 dias: pilha por categoria, meta do dia e estado de cada dia (✓ Em dia · ▼ Atrasada · – Folga · … Em andamento)
  const dias = Array.from({ length: 14 }, (_, i) => addDias(hoje, i - 13));
  const tot = dias.map((d) => totalDia(mp, d)), totD = dias.map((d) => totalDiaD(mp, d)); // totD: só categorias com meta por dia
  const metaDoDia = (d) => PROD.reduce((s, c) => s + metaDia(c, d), 0); // meta efetiva do dia (respeita folgas e exceções)
  const metasDias = dias.map(metaDoDia);
  const max = Math.max(...metasDias, ...tot, 1), SL = 26, H = 150, BASE = 18 + H;
  let svg = `<svg class="graf" viewBox="0 0 ${SL * 14} ${BASE + 36}" role="group" aria-label="Minutos por dia nos últimos 14 dias">`;
  dias.forEach((d, i) => {
    const x = i * SL, k = estadoDiaCombinado(estadoDia(totD[i], metasDias[i], d, hoje), mp, d, hoje), yM = BASE - (metasDias[i] / max) * H;
    let y = BASE;
    for (const c of PROD) { const hh = ((mp[d]?.[c] || 0) / max) * H; if (hh > 0) { svg += `<rect x="${x + 5}" y="${y - hh}" width="${SL - 10}" height="${hh}" fill="${COR[c]}" stroke="var(--card)" stroke-width="1" rx="2"/>`; y -= hh; } }
    if (metasDias[i] > 0) svg += `<line x1="${x + 1}" x2="${x + SL - 1}" y1="${yM}" y2="${yM}" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>`;
    if (tot[i]) svg += `<text class="val" x="${x + SL / 2}" y="${y - 4}" text-anchor="middle">${tot[i]}</text>`;
    svg += `<text class="dia" x="${x + SL / 2}" y="${BASE + 14}" text-anchor="middle">${rotulo(d).slice(0, 2)}</text>`;
    svg += `<text class="gl ${k}" x="${x + SL / 2}" y="${BASE + 31}" text-anchor="middle">${ESTADO[k].g}</text>`;
    svg += alvo(x, 0, SL, BASE + 36, d, `${rotulo(d)} · ${ESTADO[k].t}: ${tot[i]} min${metasDias[i] ? ` (meta ${metasDias[i]})` : ""} — ${PROD.map((c) => `${c} ${mp[d]?.[c] || 0}`).join(", ")} · Tela ${mp[d]?.["Tela"] || 0}`);
  });
  $("grafico").innerHTML = svg + "</svg>" + `<div class="u-mt6 mut">Estado do dia: nas categorias com meta por dia vale a meta do dia; nas categorias semanais (N×/semana), conta o progresso dentro da semana (dom–sáb).</div>`;
  $("leg").innerHTML = PROD.map((c) => `<span><i class="dot" data-bg="${COR[c]}"></i>${c}</span>`).join("")
    + `<span><svg width="16" height="8" aria-hidden="true"><line x1="1" x2="15" y1="4" y2="4" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/></svg>Meta do dia (soma das categorias com meta por dia)</span>`;
  $("leg-estados").innerHTML = [["ok", "Em dia (bateu a meta)"], ["atrasada", "Atrasada (abaixo da meta)"], ["folga", "Folga (sem meta)"], ["andamento", "Em andamento (hoje ou semana em curso)"]]
    .map(([k, n]) => `<span><b class="gl ${k}" aria-hidden="true">${ESTADO[k].g}</b>${n}</span>`).join("");

  // Mapa de calor (20 semanas): degraus discretos; ponto = Em dia, tracejado = Folga
  const hc = $("heat-cat").value || "tot", NS = 20, iniH = addDias(iniAtual, -7 * (NS - 1)), X0 = 20, PAS = 17;
  const refDia = (d) => (hc === "tot" ? metaDoDia(d) : ehSem(hc) ? metas[hc] : metaDia(hc, d)); // categoria semanal: "vez" = dia com o mínimo
  $("heat").style.setProperty("--hc", hc === "tot" ? "var(--primary)" : COR[hc]);
  // Sem nenhuma meta diária (as 3 categorias são semanais), o total não tem referência por dia: pinta pela quantidade de minutos
  const modoMin = hc === "tot" && PROD.every(ehSem);
  let maxV = 1;
  if (modoMin) for (let i = 0; i < NS * 7; i++) { const d = addDias(iniH, i); if (d <= hoje) maxV = Math.max(maxV, totalDia(mp, d)); }
  let hm = `<svg class="graf" viewBox="0 0 ${X0 + NS * PAS} 122" role="group" aria-label="Mapa de calor">`;
  "DSTQQSS".split("").forEach((l, r) => { hm += `<text class="u-fs105 dia" x="0" y="${r * PAS + 11}" >${l}</text>`; });
  for (let w = 0; w < NS; w++) for (let r = 0; r < 7; r++) {
    const d = addDias(iniH, w * 7 + r); if (d > hoje) continue;
    const v = hc === "tot" ? totalDia(mp, d) : (mp[d]?.[hc] || 0), vk = hc === "tot" ? totalDiaD(mp, d) : v, ref = refDia(d), k = estadoDia(vk, ref, d, hoje);
    const cl = modoMin ? (v <= 0 ? "hm-0" : "hm-" + (v / maxV < 0.34 ? 1 : v / maxV < 0.67 ? 2 : 3)) : k === "folga" ? (v > 0 ? "hm-3 hm-f" : "hm-n hm-f") : k === "ok" ? "hm-4" : vk <= 0 ? "hm-0" : "hm-" + (vk / ref < 0.34 ? 1 : vk / ref < 0.67 ? 2 : 3);
    const nk = ehSem(hc) ? (k === "ok" ? "Vez cumprida" : k === "atrasada" ? "Sem vez" : ESTADO[k].t) : ESTADO[k].t;
    const texto = modoMin ? `${rotulo(d)}: ${v} min` : `${rotulo(d)} · ${nk}: ${v} min${ref > 0 ? ` (${ehSem(hc) ? "mínimo" : "meta"} ${ref})` : ""}`, cx = X0 + w * PAS, cy = r * PAS;
    hm += `<rect class="hm ${cl}" x="${cx}" y="${cy}" width="14" height="14" rx="3" tabindex="${d === hoje ? 0 : -1}" role="button" aria-pressed="false" aria-label="${texto}" data-k="${d}" data-det="${texto}"><title>${texto}</title></rect>`;
    if (!modoMin && k === "ok") hm += `<circle class="hm-pt" cx="${cx + 7}" cy="${cy + 7}" r="2.3"/>`;
  }
  $("heat").innerHTML = hm + `</svg><div class="leg"><span><i class="sw sw0"></i>Sem registro</span>${modoMin ? `<span><span class="sws"><i class="sw sw1"></i><i class="sw sw2"></i><i class="sw sw3"></i></span>Minutos no dia — quanto mais escuro, mais minutos (em relação ao melhor dia)</span>` : `<span><span class="sws"><i class="sw sw1"></i><i class="sw sw2"></i><i class="sw sw3"></i></span>Atrasada (mais escuro = mais perto da meta)</span><span><i class="sw sw4"></i>Em dia</span><span><i class="sw swf"></i>Folga</span>`}</div><div class="u-mt6 mut" >${modoMin ? "Todas as categorias têm meta semanal, então o total é mostrado por minutos no dia (melhor dia = " + maxV + " min). Toque num quadrado para ver o dia." : "Toque num quadrado para ver o dia, o estado e a meta."}${modoMin ? "" : PROD.some(ehSem) ? (hc === "tot" ? " No total, o estado do dia considera só as categorias com meta por dia." : ehSem(hc) ? " Meta semanal: cada quadrado em dia é uma vez (dia com o mínimo)." : "") : ""}</div>`;

  // Média por dia da semana
  const cnt = Array(7).fill(0), sm = Array.from({ length: 7 }, () => ({}));
  for (let d = d0; d <= hoje; d = addDias(d, 1)) { const w = dow(d); cnt[w]++; for (const c of PROD) sm[w][c] = (sm[w][c] || 0) + (mp[d]?.[c] || 0); }
  const av = sm.map((o, w) => PROD.map((c) => (o[c] || 0) / (cnt[w] || 1))), tv = av.map((a) => a.reduce((s, x) => s + x, 0));
  const mx = Math.max(...tv, 1), SW = 52, nomes = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  let s2 = `<svg class="graf" viewBox="0 0 ${SW * 7} 190" role="group" aria-label="Média por dia da semana">`;
  av.forEach((a, w) => {
    let y = 160;
    PROD.forEach((c, i) => { const hh = (a[i] / mx) * 138; if (hh > 0) { s2 += `<rect x="${w * SW + 9}" y="${y - hh}" width="${SW - 18}" height="${hh}" fill="${COR[c]}" stroke="var(--card)" stroke-width="1" rx="2"/>`; y -= hh; } });
    s2 += `<text class="val" x="${w * SW + SW / 2}" y="${y - 5}" text-anchor="middle">${Math.round(tv[w])}</text><text class="dia" x="${w * SW + SW / 2}" y="178" text-anchor="middle">${nomes[w]}</text>`;
    s2 += alvo(w * SW, 0, SW, 190, "s" + w, `${nomes[w]}: média de ${Math.round(tv[w])} min (${cnt[w]} dias) — ${PROD.map((c, i) => `${c} ${Math.round(a[i])}`).join(", ")}`);
  });
  const melhor = tv.indexOf(Math.max(...tv)), pior = tv.indexOf(Math.min(...tv));
  $("dsem").innerHTML = s2 + `</svg><div class="mut">Média de minutos (3 categorias) desde ${rotulo(d0)}. Mais forte: <b>${nomes[melhor]}</b> · mais fraco: <b>${nomes[pior]}</b>.</div>`;

  // Recordes
  const lin2 = PROD.map((c) => {
    let bd = 0, bdd = "", wk = {};
    for (const d of datas) { const v = mp[d]?.[c] || 0; if (v > bd) { bd = v; bdd = d; } const k = inicioSemana(d); wk[k] = (wk[k] || 0) + v; }
    let bw3 = 0, bwk = ""; for (const [k, v] of Object.entries(wk)) if (v > bw3) { bw3 = v; bwk = k; }
    const sem_ = ehSem(c), tx = taxa(mp, c, d0, hoje, d0, hoje), sq = seqInfo(mp, c, d0, hoje).max;
    const stat = (rot, val, sub) => `<div class="rec-st"><div class="mut rec-r">${rot}</div><div class="rec-v">${val}</div><div class="mut rec-s">${sub || "&nbsp;"}</div></div>`;
    return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</span><span class="cmp-v">${tx.n ? `${tx.pct}% <span class="mut">${tx.ok}/${tx.n}</span>` : "—"}</span></div>
      <div class="bar" aria-hidden="true"><i data-w="${tx.n ? tx.pct : 0}" data-bg="${COR[c]}"></i></div>
      <div class="mut rec-leg">${sem_ ? `Consistência: vezes cumpridas (${freq[c]}× por semana, mín. ${fmt(metas[c])})` : "Consistência: dias com meta batida"}</div>
      <div class="rec-grade">${stat("Melhor dia", bd ? fmt(bd) : "—", bdd ? rotulo(bdd) : "")}${stat("Melhor semana", bw3 ? fmt(bw3) : "—", bwk ? "a partir de " + rotulo(bwk) : "")}${sem_ ? stat("Maior sequência", sq + " sem", sq === 1 ? "semana seguida" : "semanas seguidas") : stat("Maior sequência", sq + " d", sq === 1 ? "dia seguido" : "dias seguidos")}</div></div>`;
  }).join("");
  const pg = paginasPorDia(), dp = Object.keys(pg).filter((d) => d <= hoje).sort();
  let recP = "", cons = "";
  if (dp.length) {
    const melhorD = dp.reduce((m, d) => (pg[d] > pg[m] ? d : m), dp[0]);
    let ok = 0, n = 0;
    for (let d = maxD(dp[0], addDias(hoje, -(DIAS_BUSCA - 1))); d <= hoje; d = addDias(d, 1)) {
      const bateu = (pg[d] || 0) >= metaPag;
      if (d === hoje && !bateu) continue;
      n++; if (bateu) ok++;
    }
    recP = `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">📖 Páginas</span><span class="cmp-v">recorde <b>${pg[melhorD]}</b> <span class="mut">${rotulo(melhorD)}/${melhorD.slice(2, 4)}</span></span></div>`;
    if (n) cons = `<div class="bar" aria-hidden="true"><i data-w="${Math.round((ok / n) * 100)}" data-bg="var(--primary)"></i></div><div class="rec-leg"><span class="mut">Dias com a meta de ${metaPag} páginas</span> <b>${Math.round((ok / n) * 100)}%</b> <span class="mut">${ok}/${n}</span></div>`;
    recP += cons; cons = ""; recP += `</div>`;
  }
  $("rec").innerHTML = `${lin2}${recP}${cons}<div class="u-mt6 mut" >Calculado sobre o histórico carregado (até 400 dias). Semana indicada pelo domingo inicial. Consistência = % dos dias com meta batida${PROD.some(ehSem) ? " (nas metas semanais, % das vezes cumpridas)" : ""}, pelas metas atuais.</div>`;
  renderConsistencia(mp, hoje, d0, iniAtual);
  restauraDetalhes();
}

/* ---------- Análises: consistência, lacunas e Tela ---------- */
const JAN_DISP = 28, JAN_LAC = 90, JAN_TELA = 90, MIN_CORR = 21, NOMES3 = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const media = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const desvio = (a) => { if (a.length < 2) return 0; const m = media(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); }; // populacional
const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString("pt-BR");
const f2 = (x) => (Math.round(x * 100) / 100).toLocaleString("pt-BR");
const perfilCV = (cv) => (cv == null ? "—" : cv < 0.5 ? "Constante" : cv <= 1 ? "Irregular" : "Picos concentrados");
function pearson(xs, ys) {
  const n = xs.length; if (n < 3) return null;
  const mx = media(xs), my = media(ys); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const a = xs[i] - mx, b = ys[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}
const forcaR = (r) => { const a = Math.abs(r); return a < 0.2 ? "praticamente nenhuma relação" : `${a < 0.4 ? "fraca" : a < 0.6 ? "moderada" : "forte"}, ${r < 0 ? "negativa (mais Tela, menos tempo produtivo)" : "positiva (mais Tela, mais tempo produtivo)"}`; };
const calc = (titulo, corpo) => `<details><summary>${titulo}</summary><div class="u-lh155 mut" >${corpo}</div></details>`;

// Mesma regra de seqInfo, mas devolve cada quebra com a causa
function quebrasSeq(mp, c, d0, hoje) {
  if (ehSem(c)) return quebrasSem(mp, c, d0, hoje);
  let run = 0, faltas = 0; const q = [];
  if (dow(d0) !== 0) faltas = tol - Math.floor((tol * (7 - dow(d0))) / 7);
  for (let d = d0; d <= hoje; d = addDias(d, 1)) {
    if (dow(d) === 0) faltas = 0;
    const m = metaDia(c, d); if (m === 0) continue;
    const v = mp[d]?.[c] || 0;
    if (v >= m) run++;
    else if (d === hoje) continue;
    else if (faltas < tol) faltas++;
    else { if (run > 0) q.push({ d, perdida: run, v, m }); run = 0; }
  }
  return q;
}

const linhaQuebra = (b) => b.sem
  ? `<div class="qb"><span class="qb-d">sem. ${rotulo(b.d)}</span><span>perdeu <b>${b.perdida} ${b.perdida === 1 ? "semana" : "semanas"}</b> ${b.perdida === 1 ? "seguida" : "seguidas"} · só ${b.v} de ${b.m} ${vz(b.m)}</span></div>`
  : `<div class="qb"><span class="qb-d">${rotulo(b.d)}</span><span>perdeu <b>${b.perdida} ${b.perdida === 1 ? "dia" : "dias"}</b> seguidos · ${b.v > 0 ? `abaixo da meta (${b.v} de ${b.m} min)` : "sem registro"}</span></div>`;

// Consistência de uma categoria com meta semanal: últimas semanas completas (até 8)
function dispSem(c, mp, hoje, d0, iniAtual, nome) {
  const n = freq[c], sem = [];
  for (let k = 1; k <= 8; k++) { const s = addDias(iniAtual, -7 * k); if (s >= d0) sem.push({ v: vezesSem(mp, c, s, hoje), min: soma(mp, s, addDias(s, 6), c) }); }
  const ok = sem.filter((x) => x.v >= n).length;
  const st = (r, v) => `<div class="rec-st"><div class="mut rec-r">${r}</div><div class="rec-v">${v}</div><div class="mut rec-s">&nbsp;</div></div>`;
  return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nome}</span><span class="dchip neu">${n}× por semana</span></div>
    <div class="bar" aria-hidden="true"><i data-w="${sem.length ? Math.round((ok / sem.length) * 100) : 0}" data-bg="${COR[c]}"></i></div>
    <div class="rec-leg mut">Semanas cumpridas: <b>${ok}/${sem.length}</b> · mín. ${fmt(metas[c])} por vez</div>
    <div class="rec-grade g2">${st("Méd. vezes/sem", sem.length ? f1(media(sem.map((x) => x.v))) : "—")}${st("Méd. minutos/sem", sem.length ? fmt(media(sem.map((x) => x.min))) : "—")}</div></div>`;
}

// Lacunas de uma categoria com meta semanal: uma tira por semana
function lacSem(c, mp, hoje, d0, iniL, nome) {
  const n = freq[c], semanas = [];
  for (let s = primeiroDom(iniL); s <= hoje; s = addDias(s, 7)) {
    if (s < d0) continue;
    const v = vezesSem(mp, c, s, hoje); semanas.push({ ok: v >= n, atual: addDias(s, 6) >= hoje });
  }
  const fechadas = semanas.filter((x) => !x.atual || x.ok), ok = fechadas.filter((x) => x.ok).length;
  const pct = fechadas.length ? Math.round((ok / fechadas.length) * 100) : null;
  const tira = semanas.map((x) => (x.ok ? `<i data-bg="${COR[c]}"></i>` : x.atual ? `<i class="fo"></i>` : "<i></i>")).join("");
  const quebras = quebrasSeq(mp, c, d0, hoje).slice(-3).reverse();
  return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nome}</span><span class="dchip ${pct == null ? "neu" : pct >= 75 ? "up" : pct >= 50 ? "warn" : "down"}">${pct == null ? "—" : pct + "% das semanas"}</span></div>
    <div class="pips strip" aria-hidden="true">${tira}</div>
    <div class="rec-leg mut">Cada quadrado é uma semana (dom–sáb; tracejado = em andamento) · ${ok} de ${fechadas.length} com ${n}× ou mais (mín. ${fmt(metas[c])})</div>
    <div class="lac-sub mut">Quebras de sequência</div>
    ${quebras.length ? quebras.map(linhaQuebra).join("") : `<span class="mut">nenhuma no histórico</span>`}</div>`;
}

function renderConsistencia(mp, hoje, d0, iniAtual) {
  const fim = addDias(hoje, -1); // hoje ainda está incompleto: fica de fora das médias
  const nomeCat = (c) => `<i class="dot" data-bg="${COR[c]}"></i>${curto(c)}`;

  // 1) dispersão
  const ini = maxD(d0, addDias(hoje, -JAN_DISP));
  if (ini > fim) $("disp").innerHTML = `<div class="mut">Dados insuficientes: é preciso ao menos 1 dia completo registrado.</div>`;
  else {
    const linhas = PROD.map((c) => {
      if (ehSem(c)) return dispSem(c, mp, hoje, d0, iniAtual, nomeCat(c));
      const v = [];
      for (let d = ini; d <= fim; d = addDias(d, 1)) if (metaDia(c, d) > 0) v.push(mp[d]?.[c] || 0); // folgas ficam de fora
      const n = v.length, tot = v.reduce((s, x) => s + x, 0), ativos = v.filter((x) => x > 0).length;
      const m = n ? tot / n : 0, sd = desvio(v), cv = m > 0 ? sd / m : null;
      const sem = [];
      for (let k = 1; k <= 8; k++) { const i0 = addDias(iniAtual, -7 * k); if (i0 >= d0) sem.push(soma(mp, i0, addDias(i0, 6), c)); }
      const mS = media(sem), cvS = sem.length >= 3 && mS > 0 ? desvio(sem) / mS : null;
      const pc = cv == null ? "neu" : cv < 0.5 ? "up" : cv <= 1 ? "warn" : "down";
      const st = (r, v, sub) => `<div class="rec-st"><div class="mut rec-r">${r}</div><div class="rec-v">${v}</div><div class="mut rec-s">${sub || "&nbsp;"}</div></div>`;
      return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nomeCat(c)}</span><span class="dchip ${pc}">${perfilCV(cv)}</span></div>
        <div class="bar" aria-hidden="true"><i data-w="${n ? Math.round((ativos / n) * 100) : 0}" data-bg="${COR[c]}"></i></div>
        <div class="rec-leg mut">Dias ativos: <b>${ativos}/${n}</b></div>
        <div class="rec-grade g2">${st("Méd./dia", n ? fmt(m) : "—", "")}${st("Méd./dia ativo", ativos ? fmt(tot / ativos) : "—", "")}${st("Desv. pad.", n ? fmt(sd) : "—", "")}${st("CV diário", cv == null ? "—" : f2(cv), cvS == null ? "" : "semanal " + f2(cvS))}</div></div>`;
    }).join("");
    $("disp").innerHTML = `<div class="u-mb6 mut" >${rotulo(ini)}–${rotulo(fim)} · ${nDias(ini, fim)} dias (hoje e folgas ficam de fora)</div>
      ${linhas}
      ${calc("Ver cálculo", `<b>Méd./dia</b> = minutos ÷ dias esperados (dias com meta &gt; 0; dia sem registro conta como zero).<br><b>Méd./dia ativo</b> = minutos ÷ dias com algum registro.<br><b>Desv. pad.</b> = desvio padrão populacional dos minutos diários nos dias esperados.<br><b>CV</b> = desvio padrão ÷ média (quanto menor, mais regular). Diário: nos ${JAN_DISP} dias acima. Semanal: totais das últimas semanas completas (dom–sáb, até 8), com no mínimo 3.<br><b>Perfil</b> (pelo CV diário): &lt; 0,5 constante · 0,5 a 1 irregular · &gt; 1 picos concentrados. Os limites são uma convenção prática, não um teste estatístico.<br>Metas semanais (N vezes por semana): mostram as últimas semanas completas (até 8), com quantas cumpriram a meta, a média de vezes e de minutos por semana.<br>Tarefas não entram: o Notion guarda só a última conclusão de cada tarefa, sem histórico.`)}`;
  }

  // 2) lacunas e quebras de sequência
  const iniL = maxD(d0, addDias(hoje, -(JAN_LAC - 1)));
  if (iniL > fim) $("lac").innerHTML = `<div class="mut">Dados insuficientes.</div>`;
  else $("lac").innerHTML = `<div class="u-mb6 mut" >Lacunas: ${rotulo(iniL)}–${rotulo(fim)} · quebras: todo o histórico carregado</div>
    <div class="leg hist-leg"><span><i class="dot pr"></i>Com registro</span><span><i class="dot vz"></i>Sem registro</span><span><i class="dot fo"></i>Folga</span></div>` + PROD.map((c) => {
    if (ehSem(c)) return lacSem(c, mp, hoje, d0, iniL, nomeCat(c));
    let run = 0, ini0 = null, ult = null, vazios = 0, esperados = 0; const gaps = [], dias = [];
    for (let d = iniL; d <= fim; d = addDias(d, 1)) {
      if (metaDia(c, d) === 0) { dias.push("f"); continue; }
      esperados++;
      if ((mp[d]?.[c] || 0) === 0) { if (!run) ini0 = d; run++; ult = d; vazios++; dias.push("v"); }
      else { if (run >= 2) gaps.push({ ini: ini0, fim: ult, n: run }); run = 0; dias.push("x"); }
    }
    const atual = run > 0 ? { ini: ini0, n: run } : null;
    if (run >= 2) gaps.push({ ini: ini0, fim: ult, n: run });
    gaps.sort((a, b) => b.n - a.n || b.fim.localeCompare(a.fim));
    const quebras = quebrasSeq(mp, c, d0, hoje).slice(-3).reverse();
    const pct = esperados ? Math.round((vazios / esperados) * 100) : 0;
    const tira = dias.map((x) => (x === "x" ? `<i data-bg="${COR[c]}"></i>` : x === "f" ? `<i class="fo"></i>` : "<i></i>")).join("");
    return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nomeCat(c)}</span><span class="dchip ${pct >= 50 ? "down" : pct >= 25 ? "warn" : "up"}">${pct}% sem registro</span></div>
      <div class="pips strip" aria-hidden="true">${tira}</div>
      <div class="rec-leg mut">${vazios} de ${esperados} dias esperados sem registro</div>
      ${atual ? `<div class="lac-now"><span class="dchip down">Agora: ${plural1(atual.n)} seguido${atual.n === 1 ? "" : "s"} sem registro</span></div>` : ""}
      <div class="lac-sub mut">Maiores lacunas (2+ dias)</div>
      <div class="gchips">${gaps.length ? gaps.slice(0, 3).map((g) => `<span class="gchip">${rotulo(g.ini)}–${rotulo(g.fim)} <b>${g.n} d</b></span>`).join("") : `<span class="mut">nenhuma</span>`}</div>
      <div class="lac-sub mut">Quebras de sequência</div>
      ${quebras.length ? quebras.map(linhaQuebra).join("") : `<span class="mut">nenhuma no histórico</span>`}</div>`;
  }).join("") + `<div class="u-mt6 mut">${tol ? `Uma quebra só acontece depois de usar as ${tol} falta(s) tolerada(s) da semana.` : "Sem tolerância configurada."}</div>` + calc("Ver cálculo", `<b>Lacuna</b> = dias esperados (meta &gt; 0) consecutivos sem nenhum minuto na categoria; folgas não contam nem interrompem. Só aparecem lacunas de 2 dias ou mais.<br><b>Quebra de sequência</b> = mesma regra da sequência atual: um dia abaixo da meta zera a sequência quando a tolerância semanal (${tol} por semana) já foi usada. Hoje nunca quebra, porque ainda dá tempo de bater a meta.<br>Metas semanais (N vezes por semana): a tira tem um quadrado por semana, e a sequência conta semanas seguidas cumpridas; a semana em andamento não quebra a sequência.`);

  // 3) Tela
  const iniT = maxD(d0, addDias(hoje, -(JAN_TELA - 1))), lim = metas["Tela"] || 1;
  if (iniT > fim) $("telaAn").innerHTML = `<div class="mut">Dados insuficientes.</div>`;
  else {
    const cnt = Array(7).fill(0), ac = Array(7).fill(0), sm = Array(7).fill(0), xs = [], ys = [], x1 = [], y1 = [];
    let acima = [], dentro = [];
    for (let d = iniT; d <= fim; d = addDias(d, 1)) {
      const w = dow(d), tv = mp[d]?.["Tela"] || 0, pr = totalDia(mp, d);
      cnt[w]++; sm[w] += tv; if (tv > lim) ac[w]++;
      if (tv > 0 || pr > 0) { xs.push(tv); ys.push(pr); (tv > lim ? acima : dentro).push(pr); }
      const d1 = addDias(d, 1);
      if (d1 <= fim && (tv > 0 || pr > 0) && (mp[d1]?.["Tela"] || totalDia(mp, d1))) { x1.push(tv); y1.push(totalDia(mp, d1)); }
    }
    const totAc = ac.reduce((s, x) => s + x, 0), totD = cnt.reduce((s, x) => s + x, 0);
    const pior = ac.reduce((m, x, w) => ((cnt[w] ? x / cnt[w] : 0) > (cnt[m] ? ac[m] / cnt[m] : 0) ? w : m), 0);
    const medW = sm.map((x, w) => (cnt[w] ? x / cnt[w] : 0)), escala = Math.max(lim, ...medW, 1), limPct = Math.round((lim / escala) * 100);
    const tab = cnt.map((n, w) => { const m = medW[w];
      return `<div class="tela-lin"><span class="tela-d">${NOMES3[w]}</span><div class="bar tela-b" aria-hidden="true"><i data-w="${m ? Math.max(2, Math.round((m / escala) * 100)) : 0}" data-bg="${m > lim ? "var(--bad)" : COR["Tela"]}"></i><span class="lim-mk" data-w="${limPct}"></span></div><span class="cmp-v">${n ? fmt(m) : "—"}</span><span class="tela-ac ${ac[w] ? "down" : "mut"}" title="Dias acima do limite">${ac[w]}/${n}</span></div>`; }).join("");
    const r0 = xs.length >= MIN_CORR ? pearson(xs, ys) : null, r1 = x1.length >= MIN_CORR ? pearson(x1, y1) : null;
    const linhaR = (rot, r, n) => {
      if (r == null) return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${rot}</span><span class="mut">${n < MIN_CORR ? "amostra insuficiente" : "sem variação suficiente"}</span></div>${n < MIN_CORR ? `<div class="bar" aria-hidden="true"><i data-w="${Math.round((n / MIN_CORR) * 100)}" data-bg="var(--mute)"></i></div><div class="rec-leg mut">${n} de ${MIN_CORR} dias necessários</div>` : ""}</div>`;
      const w = Math.max(2, Math.round(Math.abs(r) * 100)), neg = r < 0, bar = `<i data-w="${w}" data-bg="${neg ? "var(--bad)" : "var(--ok)"}"></i>`;
      return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${rot}</span><b class="cmp-v">r = ${f2(r)}</b></div><div class="cmp-lin"><div class="div" aria-hidden="true"><span class="neg">${neg ? bar : ""}</span><span class="pos">${neg ? "" : bar}</span></div></div><div class="rec-leg mut">${forcaR(r)} · ${n} dias</div></div>`;
    };
    const mxP = Math.max(1, acima.length ? media(acima) : 0, dentro.length ? media(dentro) : 0);
    const barP = (rot, arr, cor) => `<div class="cmp-lin"><span class="tela-d wide">${rot}</span><div class="bar cmp-b" aria-hidden="true"><i data-w="${arr.length ? Math.max(2, Math.round((media(arr) / mxP) * 100)) : 0}" data-bg="${cor}"></i></div><span class="cmp-v">${arr.length ? fmt(media(arr)) : "—"} <span class="mut">${arr.length} d</span></span></div>`;
    $("telaAn").innerHTML = `<div class="u-mb6 mut" >${rotulo(iniT)}–${rotulo(fim)} · limite de ${fmt(lim)} por dia</div>
      <div class="tela-leg mut">Média por dia da semana · a linha marca o limite · <span class="down">n/n</span> = dias acima do limite</div>${tab}
      <div class="u-mt6 mut" >${totAc ? `${totAc} de ${totD} dias acima do limite (${Math.round((totAc / totD) * 100)}%). Dia mais crítico: <b>${NOMES3[pior]}</b>.` : "Nenhum dia acima do limite no período."}</div>
      <div class="sub">Relação com o tempo produtivo</div>
      ${linhaR("Mesmo dia", r0, xs.length)}${linhaR("Dia seguinte", r1, x1.length)}
      <div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">Produtivo médio por dia</span></div>${barP("Acima do limite", acima, "var(--bad)")}${barP("Dentro do limite", dentro, "var(--ok)")}</div>
      ${calc("Ver cálculo", `<b>Estouro</b> = dia com Tela acima do limite diário. <b>Média</b> = minutos de Tela ÷ dias da semana no período (dia sem registro conta como zero).<br><b>r</b> = correlação de Pearson entre os minutos de Tela e o total produtivo (Estudo + Leitura + Atividade), só em dias com algum registro. "Dia seguinte" compara a Tela de um dia com o produtivo do dia depois. Só é calculado com ${MIN_CORR}+ dias. Escala: |r| &lt; 0,2 nenhuma · &lt; 0,4 fraca · &lt; 0,6 moderada · demais forte.<br>Correlação mostra associação, não causa: um dia cheio de compromissos pode reduzir as duas coisas ao mesmo tempo.`)}`;
  }
}
const plural1 = (n) => n + (n === 1 ? " dia" : " dias");

/* ---------- detalhe ao tocar nos gráficos ---------- */
// área invisível que cobre a coluna inteira: mostra o <title> no mouse e o painel no toque/teclado
const alvo = (x, y, w, h, k, texto) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent" tabindex="0" role="button" aria-pressed="false" aria-label="${texto}" data-k="${k}" data-det="${texto}"><title>${texto}</title></rect>`;
const detSel = {}; // id do gráfico -> item escolhido
function mostraDetalhe(el) {
  const caixa = el.closest("svg")?.parentElement; if (!caixa) return;
  const p = $("det-" + caixa.id); if (!p) return;
  caixa.querySelectorAll('[data-det][aria-pressed="true"]').forEach((x) => x.setAttribute("aria-pressed", "false"));
  el.setAttribute("aria-pressed", "true");
  detSel[caixa.id] = el.dataset.k; p.textContent = el.dataset.det; p.hidden = false;
}
function restauraDetalhes() {
  for (const [id, k] of Object.entries(detSel)) {
    const el = document.querySelector(`#${id} [data-k="${k}"]`), p = $("det-" + id);
    if (el) { el.setAttribute("aria-pressed", "true"); p.textContent = el.dataset.det; } else p.hidden = true;
  }
}
document.addEventListener("click", (e) => { const el = e.target.closest?.("[data-det]"); if (el) mostraDetalhe(el); });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = e.target.closest?.("[data-det]"); if (el) { e.preventDefault(); mostraDetalhe(el); }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = e.target.closest?.(".hist-lin[data-ac]"); if (el) { e.preventDefault(); el.click(); }
});
// setas no mapa de calor (colunas = semanas, linhas = dias)
document.addEventListener("keydown", (e) => {
  const el = e.target.closest?.("#heat [data-det]"); if (!el) return;
  const d = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d === undefined) return;
  const l = [...document.querySelectorAll("#heat [data-det]")], n = l[l.indexOf(el) + d];
  if (n) { e.preventDefault(); l.forEach((x) => (x.tabIndex = -1)); n.tabIndex = 0; n.focus(); }
});

function mudarSemana(n) { semOff = Math.min(0, semOff + n); render(); }
function irSemana(o) { semOff = Math.min(0, o); render(); $("semana").scrollIntoView({ behavior: "smooth", block: "center" }); }
function mudarMes(n) { mesOff = Math.min(0, mesOff + n); render(); }

/* ---------- abas ---------- */
const ABAS = [["hoje", "Hoje"], ["semanas", "Semanas"], ["meses", "Meses"], ["analises", "Análises"], ["ajustes", "Ajustes"]];
function mostrarAba() {
  if (!ABAS.some(([k]) => k === aba)) aba = "hoje";
  document.querySelectorAll("[data-tab]").forEach((el) => { el.hidden = el.dataset.tab !== aba; });
  $("tabs").innerHTML = ABAS.map(([k, n]) => `<button class="${k === aba ? "on" : ""}"${k === aba ? ' aria-current="page"' : ""} data-ac="irAba" data-a="${k}">${n}</button>`).join("");
}
function irAba(k) { aba = k; ls.set("tempo_aba", k); mostrarAba(); render(); window.scrollTo(0, 0); }

/* ---------- leitura: aqui ficou só o que as Análises usam (recorde e consistência de páginas) ---------- */
// A página de leitura (estante, registro, metas diária/mensal/anual e metas por livro) agora fica em /leitura.
let L = ls.get("leitura_cache", { livros: [], sessoes: [] }), metaPag = ls.get("tempo_metapag", 20);
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function paginasPorDia() {
  const mp = {};
  L.sessoes.forEach((s) => { const d = s.data.slice(0, 10); mp[d] = (mp[d] || 0) + s.paginas; });
  return mp;
}
// Configuração enviada ao servidor (compacta: só guarda exceções por dia que existem).
// A meta diária de páginas e as metas de leitura não vão aqui: o servidor mantém o que já está salvo.
function cfgPayload() {
  const dias = {};
  for (const c of PROD) { const a = diasMeta[c]; if (Array.isArray(a) && a.some((v) => v != null)) dias[c] = a; }
  const fr = {}; for (const c of PROD) if ((freq[c] || 0) > 0) fr[c] = freq[c];
  return { metas, dias, tol, freq: fr };
}

// Confirmação inline: 1º toque pede "confirmar?", 2º toque (em até 4 s) executa
function confirmar(btn, fn) {
  if (btn.dataset.c === "1") { btn._desarma(); return fn(); }
  const orig = btn.textContent, fora = (e) => { if (!btn.contains(e.target)) btn._desarma(); };
  btn.dataset.c = "1"; btn.textContent = "confirmar?"; btn.classList.add("armado");
  btn._desarma = () => { clearTimeout(btn._t); document.removeEventListener("pointerdown", fora, true); btn.dataset.c = ""; btn.textContent = orig; btn.classList.remove("armado"); };
  btn._t = setTimeout(btn._desarma, 6000); // 6 s; tocar fora também cancela
  document.addEventListener("pointerdown", fora, true);
}
// Estado de edição sempre visível: título, faixa com o valor original, cartão destacado e linha marcada na lista
function uiEdicao(on, r) {
  $("btn-reg").closest(".card").classList.toggle("editando", on);
  $("reg-titulo").textContent = on ? "Editando registro" : "Registrar tempo";
  $("btn-reg").textContent = on ? "Salvar alterações" : "Salvar registro"; $("btn-cancel").hidden = !on;
  const i = $("reg-edit"); i.hidden = !on;
  if (on && r) i.textContent = `Valor original: ${r.categoria} · ${rotulo(r.data)} · ${r.minutos} min${r.nome ? " · " + r.nome : ""}`;
}

/* ---------- API ---------- */
async function api(caminho, opc = {}) {
  const grava = opc.method && opc.method !== "GET";
  if (grava) ls.set("tempo_ult_gravacao", Date.now());
  let r;
  try {
    r = await fetch(API + caminho, { ...opc, credentials: "same-origin", headers: { "Content-Type": "application/json" },
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(20000) : undefined });
  } catch { throw new Error("Sem conexão com o servidor"); }
  finally { if (grava) ls.set("tempo_ult_gravacao", Date.now()); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { ls.set("tempo_logado", false); try { localStorage.removeItem("tarefas_cache"); localStorage.removeItem("leitura_pag_cache"); } catch {} mostrarLogin("Sessão expirada. Entre novamente."); throw new Error("401"); }
  if (!r.ok) throw new Error(d.erro || "Erro " + r.status);
  return d;
}

let msgCarga = ""; // só apagamos mensagens que o próprio carregamento escreveu
async function carregar() {
  const marca = versao;
  try {
    const desde = addDias(hojeStr(), -DIAS_BUSCA);
    const fresco = Date.now() - ls.get("tempo_ult_gravacao", 0) < 60000 ? "&fresco=1" : ""; // pula o cache do servidor logo após gravar
    const d = await api("/api/tudo?desde=" + desde + fresco); // uma só chamada: registros, configuração, estante e sessões
    if (pendentes) { recarregar = true; return; }        // volta a carregar quando a gravação terminar
    if (marca !== versao) return carregar();             // houve gravação no meio: a resposta está velha
    registros = d.registros;
    salvaCache();
    aplicarConfig(d.config);
    if (d.livros) { L = { livros: d.livros, sessoes: d.sessoes || [] }; ls.set("leitura_cache", L); }
    const novo = d.leitura?.erro ? "📚 Leitura não carregou: " + d.leitura.erro : "";
    if (novo || msgAtual() === msgCarga) msg(novo, "warn");
    msgCarga = novo;
  } catch (e) {
    if (e.message !== "401") { msgCarga = "Mostrando dados em cache. (" + e.message + ")"; msg(msgCarga, "warn"); }
  }
  render();
}

// faixa de mensagem: "" = erro, "ok" = sucesso, "warn" = aviso (ex.: dados em cache)
function msg(t, tipo) {
  const m = $("msg"); m.className = tipo || ""; m.replaceChildren();
  if (!t) return;
  const x = document.createElement("button"); x.type = "button"; x.className = "fechar"; x.textContent = "✕"; x.setAttribute("aria-label", "Fechar aviso"); x.onclick = () => msg("");
  const s = document.createElement("span"); s.textContent = t; m.append(s, x);
}
const msgAtual = () => $("msg").firstChild?.textContent;
function aviso(t, ok) {
  msg(t, ok ? "ok" : "");
  if (ok) setTimeout(() => { if (msgAtual() === t) msg(""); }, 3000);
}

function porData(id, n) { $(id).value = addDias(hojeStr(), n); }
function usarCat(i) { $("f-cat").value = CATS[i]; $("f-min").focus(); }

// Converte o texto do campo "Tempo" em minutos inteiros. Aceita: 90 · 90min · 1h · 1h28 · 1h28min · 1:28 · 1,5h · 1.5h
// Devolve NaN se não reconhecer (ex.: "1h75", "abc").
function lerDuracao(txt) {
  const s = String(txt ?? "").trim().toLowerCase().replace(/\s+/g, "");
  let m;
  if (!s) return NaN;
  if ((m = s.match(/^(\d+)(?:m|min|mins|minutos?)?$/))) return +m[1];
  if ((m = s.match(/^(\d+)(?:h|hr|hrs|horas?)$/))) return +m[1] * 60;
  if ((m = s.match(/^(\d+)(?:h|hr|hrs|horas?|:)(\d{1,2})(?:m|min|mins|minutos?)?$/))) return +m[2] < 60 ? +m[1] * 60 + +m[2] : NaN;
  if ((m = s.match(/^(\d+)[.,](\d+)(?:h|hr|hrs|horas?)$/))) return Math.round(parseFloat(m[1] + "." + m[2]) * 60);
  return NaN;
}
// Mostra embaixo do campo o que foi entendido (ex.: "1h28" -> "= 88 min")
function atualizaPrev() {
  const el = $("f-prev"), bruto = $("f-min").value.trim();
  if (!bruto) { el.textContent = ""; return; }
  const m = lerDuracao(bruto);
  if (!Number.isFinite(m)) { el.textContent = "Formato não reconhecido. Use 90, 1h28 ou 1:28."; return; }
  el.textContent = /^\d+$/.test(bruto) ? (m >= 60 ? "= " + fmt(m) : "") : `= ${m} min`;
}

async function registrar() {
  const categoria = $("f-cat").value, minutos = lerDuracao($("f-min").value), data = $("f-data").value, nome = $("f-nome").value.trim();
  if (!(minutos > 0) || minutos > 1440 || !data) { aviso("Informe a data e o tempo (ex.: 90, 1h28 ou 1:28; de 1 min a 24h).", false); return; }
  const v = { categoria, minutos, data, nome }, id = editId, original = id && registros.find((r) => r.id === id);
  const card = $("btn-reg").closest(".card");
  ls.set("tempo_ultcat", categoria);
  card.classList.remove("falhou"); $("msg").textContent = "";
  sairEdicao(); // o formulário fica livre na hora
  try {
    if (!original) { if (v.nome) await criarRegistro(v); else await somarTempo(v); aviso(v.nome ? "Registro salvo ✅" : "Registro do dia atualizado ✅", true); return; }
    inicioGravacao();
    registros = registros.map((r) => (r.id === id ? { ...r, ...v, salvando: true } : r)); render();
    try {
      const d = await api("/api/registro?id=" + id, { method: "PATCH", body: JSON.stringify(v) });
      registros = registros.map((r) => (r.id === id ? d.registro : r)); salvaCache(); aviso("Alteração salva ✅", true);
    } catch (e) {
      registros = registros.map((r) => (r.id === id ? original : r));
      if (e.message !== "401") recarregar = true;
      throw e;
    } finally { fimGravacao(); render(); }
  } catch (e) {
    // devolve os dados ao formulário, se ele não estiver sendo usado para outra coisa
    const livre = !editId && !$("f-min").value && !$("f-nome").value;
    if (livre) {
      $("f-cat").value = categoria; $("f-min").value = minutos; atualizaPrev(); $("f-data").value = data; $("f-nome").value = nome;
      if (original) { editId = id; uiEdicao(true, original); }
      card.classList.add("falhou");
    }
    if (e.message !== "401") aviso(`Não salvou ${minutos} min em ${categoria} (${rotulo(data)}): ${e.message}. ${livre ? "Os dados voltaram ao formulário; " : ""}confira a lista antes de tentar de novo.`, false);
  }
}

function editar(id) {
  const r = registros.find((x) => x.id === id); if (!r || r.externo) return;
  if (ehTmp(r) || r.salvando) return;
  editId = id; $("f-cat").value = r.categoria; $("f-min").value = r.minutos; atualizaPrev(); $("f-data").value = r.data; $("f-nome").value = semNome(r) ? "" : r.nome;
  uiEdicao(true, r); render();
  $("f-min").scrollIntoView({ behavior: "smooth", block: "center" });
}
function sairEdicao() {
  editId = null; uiEdicao(false);
  $("f-min").value = ""; atualizaPrev(); $("f-nome").value = ""; $("f-data").value = hojeStr();
}

async function rapido(i, n) {
  const categoria = CATS[i];
  ls.set("tempo_ultcat", categoria); $("msg").textContent = "";
  try {
    await somarTempo({ categoria, minutos: n, data: hojeStr(), nome: "" }); aviso(`+${n} min em ${categoria} ✅`, true);
  } catch (e) { if (e.message !== "401") aviso(`Não salvou +${n} min em ${categoria} (desfeito na tela): ${e.message}`, false); }
}

/* ---------- cronômetro (continua mesmo fechando a página) ---------- */
// cron = { cat, nome, data, t0 (início do trecho atual), acc (ms já acumulados), pausado }
const TITULO = document.title;
let cronSalvando = false;
const decorrido = () => (cron.acc || 0) + (cron.pausado ? 0 : Date.now() - cron.t0);
const guardaCron = () => { ls.set("tempo_cron", cron); if (window.cronBarra) window.cronBarra(); };
function cronUI() {
  const run = !!cron; $("c-cat").disabled = run;
  if (run) { $("c-cat").value = cron.cat; $("c-nome").value = cron.nome || ""; }
  const dis = cronSalvando ? " disabled" : "";
  $("c-btns").innerHTML = run
    ? `<div class="grid"><button data-ac="cronPausar"${dis}>${cron.pausado ? "Retomar" : "Pausar"}</button><button data-ac="cronParar"${dis}>${cronSalvando ? "Salvando…" : "Parar e salvar"}</button><button class="u-w100 sec full"  data-ac="cronDescartar"${dis}>Descartar</button></div>`
    : `<button data-ac="cronIniciar">Iniciar</button>`;
  cronTick();
}
function cronTick() {
  if (!cron) { $("c-tempo").textContent = "00:00"; document.title = TITULO; return; }
  const s = Math.floor(decorrido() / 1000), p = (x) => String(x).padStart(2, "0");
  const t = (s >= 3600 ? p(Math.floor(s / 3600)) + ":" : "") + p(Math.floor((s % 3600) / 60)) + ":" + p(s % 60);
  $("c-tempo").textContent = t;
  document.title = `${cron.pausado ? "⏸" : "⏱"} ${t} · ${cron.cat}`;
}
setInterval(cronTick, 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) cronTick(); });
function cronIniciar() {
  cron = { cat: $("c-cat").value, nome: $("c-nome").value.trim(), t0: Date.now(), acc: 0, pausado: false, data: hojeStr() };
  ls.set("tempo_ultcat", cron.cat); guardaCron(); cronUI();
}
function cronCat() { ls.set("tempo_ultcat", $("c-cat").value); }
function cronNome() { if (cron) { cron.nome = $("c-nome").value; guardaCron(); } }
function cronPausar() {
  if (!cron) return;
  if (cron.pausado) { cron.t0 = Date.now(); cron.pausado = false; }
  else { cron.acc = decorrido(); cron.pausado = true; }
  guardaCron(); cronUI();
}
const cronZera = () => { cron = null; guardaCron(); $("c-nome").value = ""; };
function cronDescartar(btn) { confirmar(btn, () => { cronZera(); cronUI(); }); }
async function cronParar() {
  if (!cron || cronSalvando) return;
  const c = cron, min = Math.max(1, Math.round(decorrido() / 60000));
  const estavaPausado = c.pausado;
  if (!estavaPausado) cronPausar(); // congela o tempo enquanto salva
  cronSalvando = true; cronUI();
  try {
    { const reg = { categoria: c.cat, minutos: min, data: c.data, nome: (c.nome || "").trim() }; await (reg.nome ? criarRegistro(reg) : somarTempo(reg)); }
    cronZera(); aviso(`${min} min salvos em ${c.cat} ✅`, true);
  } catch (e) {
    if (!estavaPausado) cronPausar(); // volta a contar como antes (o intervalo da tentativa não é somado)
    if (e.message !== "401") aviso("Não salvou (o cronômetro continua): " + e.message, false);
  }
  cronSalvando = false; cronUI();
}

/* ---------- configurações sincronizadas ---------- */
function aplicarConfig(c) {
  if (!c) return;
  metas = { ...METAS_PADRAO, ...c.metas }; diasMeta = c.dias || {}; tol = c.tol || 0; freq = c.freq || {}; const dia = c.leitura?.dia || c.pag; if (dia > 0) { metaPag = dia; ls.set("tempo_metapag", metaPag); }
  ls.set("tempo_metas", metas); ls.set("tempo_dias", diasMeta); ls.set("tempo_tol", tol); ls.set("tempo_freq", freq); montarAjustes();
}
const NOMES_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
// Texto de apoio de cada meta e visibilidade das exceções por dia (não se aplicam a metas semanais)
function textoMeta(i) {
  const c = CATS[i], m = Number($("m" + i).value) || 0, f = c === "Tela" ? 0 : Number($("f" + i)?.value) || 0;
  $("mf" + i).textContent = m > 0 ? (f ? `mín. ${fmt(m)} por vez · ${f}× por semana` : fmt(m) + " por dia") : "—";
  const dc = $("dc" + i); if (dc) dc.hidden = f > 0;
}
function montarAjustes() {
  $("metas").innerHTML = CATS.map((c, i) => {
    const prod = c !== "Tela";
    const sel = prod ? `<select id="f${i}" class="u-mb6" aria-label="${c}: tipo de meta">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${(freq[c] || 0) === n ? " selected" : ""}>${n ? n + "× por semana" : "Meta por dia"}</option>`).join("")}</select>` : "";
    return `<div class="meta-c"><label for="m${i}"><i class="dot" data-bg="${COR[c]}"></i>${prod ? c : "Tela (limite máx.)"}</label>${sel}<input id="m${i}" type="number" min="1" value="${metas[c]}"><div class="mut meta-f" id="mf${i}"></div></div>`;
  }).join("");
  $("dias").innerHTML = PROD.map((c, i) => `<div class="dias-c" id="dc${i}"${(freq[c] || 0) > 0 ? " hidden" : ""}><div class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</div><div class="dias-l">` +
    [0, 1, 2, 3, 4, 5, 6].map((w) => { const v = diasMeta[c]?.[w]; return `<label class="dia-cel${v === 0 ? " folga" : ""}"><span class="mut">${["D", "S", "T", "Q", "Q", "S", "S"][w]}</span><input id="d${i}_${w}" type="number" min="0" placeholder="${metas[c]}" aria-label="${c}, ${NOMES_DIA[w]}" value="${v == null ? "" : v}"></label>`; }).join("") + `</div></div>`).join("") +
    `<div class="dias-leg mut"><span><i class="dot pr"></i>número = meta própria</span><span><i class="dot vz"></i>vazio = usa a meta</span><span><i class="dot fo"></i>0 = folga</span></div>`;
  $("tol").value = String(tol);
  CATS.forEach((_, i) => textoMeta(i));
}
function apagar(id, btn) { confirmar(btn, () => apagarReg(id)); }
async function apagarReg(id) {
  const pos = registros.findIndex((r) => r.id === id); if (pos < 0) return;
  const removido = registros[pos];
  inicioGravacao();
  registros = registros.filter((r) => r.id !== id);
  if (editId === id) sairEdicao();
  render();
  try {
    await api("/api/registro?id=" + id, { method: "DELETE" });
    salvaCache(); aviso("Registro apagado ✅", true);
  } catch (e) {
    registros.splice(pos, 0, removido);
    if (e.message !== "401") { recarregar = true; aviso(`Não apagou "${removido.nome || removido.categoria}" (restaurado na tela): ${e.message}`, false); }
  } finally { fimGravacao(); render(); }
}

/* ---------- acesso e metas ---------- */
function mostrarLogin(m) { msg(m); $("cfg").hidden = false; $("app").hidden = true; }
async function salvarSenha() {
  const s = $("senha").value; if (!s) return;
  const btn = $("btn-login"); btn.disabled = true;
  try {
    const r = await fetch(API + "/api/auth", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha: s }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { $("senha").value = ""; ls.set("tempo_logado", true); $("msg").textContent = ""; iniciar(); }
    else mostrarLogin(d.erro || "Erro " + r.status);
  } catch { mostrarLogin("Sem conexão com o servidor."); }
  btn.disabled = false;
}
async function sair() {
  try { await fetch(API + "/api/sair", { method: "POST", credentials: "same-origin" }); } catch {}
  ls.set("tempo_logado", false); ls.set("tempo_cache", []); ls.set("leitura_cache", { livros: [], sessoes: [] }); ls.set("tempo_status_pend", {}); try { localStorage.removeItem("tarefas_cache"); localStorage.removeItem("leitura_pag_cache"); } catch {}
  registros = []; L = { livros: [], sessoes: [] };
  mostrarLogin("");
}
async function salvarMetas() {
  CATS.forEach((c, i) => { metas[c] = Math.max(1, Number($("m" + i).value) || METAS_PADRAO[c]); });
  PROD.forEach((c, i) => { diasMeta[c] = [0, 1, 2, 3, 4, 5, 6].map((w) => { const v = $(`d${i}_${w}`).value; return v === "" ? null : Math.max(0, Number(v) || 0); }); });
  tol = Number($("tol").value) || 0;
  PROD.forEach((c, i) => { freq[c] = Math.min(6, Math.max(0, Math.round(Number($("f" + i).value) || 0))); });
  ls.set("tempo_metas", metas); ls.set("tempo_dias", diasMeta); ls.set("tempo_tol", tol); ls.set("tempo_freq", freq); render();
  try { await api("/api/config", { method: "PUT", body: JSON.stringify(cfgPayload()) }); aviso("Metas salvas e sincronizadas ✅", true); }
  catch (e) { if (e.message !== "401") aviso("Salvas só neste aparelho: " + e.message, false); }
}

function iniciar() {
  if (!ls.get("tempo_logado", false)) return mostrarLogin("");
  $("cfg").hidden = true; $("app").hidden = false;
  $("f-cat").innerHTML = CATS.map((c) => `<option>${c}</option>`).join("");
  const ultCat = ls.get("tempo_ultcat", CATS[0]);
  if (CATS.includes(ultCat)) $("f-cat").value = ultCat;
  $("f-data").value = hojeStr();
  $("heat-cat").innerHTML = `<option value="tot">Total (Estudo + Leitura + Atividade)</option>` + CATS.map((c) => `<option>${c}</option>`).join("");
  mostrarAba();
  montarAjustes();
  $("c-cat").innerHTML = CATS.map((c) => `<option>${c}</option>`).join("");
  if (CATS.includes(ultCat)) $("c-cat").value = ultCat;
  cronUI();
  render();     // mostra o cache na hora
  carregar();   // depois atualiza pelo Notion
}
// Migração: quem tinha a senha guardada em versões antigas entra com cookie e a senha é apagada do aparelho
(async () => {
  const velha = ls.get("tempo_senha", "");
  if (velha) {
    try {
      const r = await fetch(API + "/api/auth", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha: velha }) });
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
  cancelarEdicao: () => { sairEdicao(); render(); },
  salvarMetas: () => salvarMetas(),
  confirmarUnificar: (el) => confirmar(el, unificar),
  sair: () => sair(),
  rapido: (el, i, n) => rapido(Number(i), Number(n)),
  usarCat: (el, i) => usarCat(Number(i)),
  editar: (el, id) => editar(id),
  apagar: (el, id) => apagar(id, el),
  alternaLista: () => alternaLista(),
  filtraLista: (el, i) => filtraLista(Number(i)),
  mudarSemana: (el, n) => mudarSemana(Number(n)),
  irSemana: (el, n) => irSemana(Number(n)),
  mudarMes: (el, n) => mudarMes(Number(n)),
  irAba: (el, k) => irAba(k),
  cronPausar: () => cronPausar(),
  cronParar: () => cronParar(),
  cronDescartar: (el) => cronDescartar(el),
  cronIniciar: () => cronIniciar(),
};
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
document.getElementById("heat-cat").addEventListener("change", () => render());
document.addEventListener("change", (e) => { const el = e.target; if (el.id && /^f\d$/.test(el.id)) textoMeta(+el.id.slice(1)); }); // tipo de meta (por dia / N× por semana)
