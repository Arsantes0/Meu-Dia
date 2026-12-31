// Configurações (metas etc.) guardadas no Notion, numa linha especial "__config__".
import { CATEGORIAS, P, PFX, PROD } from "./colunas.js";
import { NV, dsId, notion } from "./notion.js";
import { HttpErr, ID_RE, dataOk, hojeBR, limpa, num, txt } from "./util.js";

let cfgId = null; // id da página de configuração (não muda; evita uma consulta a cada gravação)

async function achaConfig(env) {
  const r = await notion(env, `/data_sources/${await dsId(env)}/query`, "POST", {
    page_size: 1, filter: { property: P.titulo, title: { starts_with: PFX } },
  });
  const p = r.results[0] || null;
  cfgId = p ? p.id : null;
  return p;
}

export async function lerConfig(env) {
  const p = await achaConfig(env);
  if (!p) return null;
  try { return JSON.parse(txt(p.properties[P.titulo]?.title).slice(PFX.length)); } catch { return null; }
}

// Só guarda campos conhecidos e válidos (e compacta: dias vazios não são salvos)
export function limpaConfig(c) {
  if (!c || typeof c !== "object") throw new HttpErr(400, "Configuração inválida");
  const out = { metas: {}, dias: {}, tol: 0, pag: 20 };
  for (const k of CATEGORIAS) {
    const v = num(c.metas?.[k]);
    if (c.metas?.[k] != null) { if (!Number.isFinite(v) || v < 1 || v > 1440) throw new HttpErr(400, "Meta inválida em " + k); out.metas[k] = v; }
  }
  for (const k of PROD) {
    const a = c.dias?.[k];
    if (a == null) continue;
    if (!Array.isArray(a) || a.length !== 7) throw new HttpErr(400, "Exceções por dia inválidas em " + k);
    const v = a.map((x) => { if (x == null || x === "") return null; const n = num(x); if (!Number.isFinite(n) || n < 0 || n > 1440) throw new HttpErr(400, "Exceção inválida em " + k); return n; });
    if (v.some((x) => x != null)) out.dias[k] = v;
  }
  // Metas semanais: "N vezes por semana" (1 a 6) por categoria produtiva; ausente = meta por dia
  const fr = {};
  for (const k of PROD) {
    const x = c.freq?.[k];
    if (x == null || x === "" || x === 0) continue;
    const n = num(x);
    if (!Number.isInteger(n) || n < 1 || n > 6) throw new HttpErr(400, "Frequência semanal inválida em " + k);
    fr[k] = n;
  }
  if (Object.keys(fr).length) out.freq = fr;
  // Semana livre: minutos totais na semana (modo flexível)
  if (c.semanas != null) { const s = limpaSemanas(c.semanas, true); if (Object.keys(s).length) out.semanas = s; }
  const tol = num(c.tol ?? 0), pag = num(c.pag ?? 20);
  if (!Number.isInteger(tol) || tol < 0 || tol > 2) throw new HttpErr(400, "Tolerância inválida");
  if (!Number.isFinite(pag) || pag < 1 || pag > 10000) throw new HttpErr(400, "Meta de páginas inválida");
  out.tol = tol; out.pag = Math.round(pag);
  if (c.periodo != null) { const pe = limpaPeriodo(c.periodo, true); if (Object.keys(pe).length) out.periodo = pe; }
  if (c.leitura != null) { const l = limpaLeitura(c.leitura); if (Object.keys(l).length) out.leitura = l; }
  if (c.estudo != null) { const e = limpaEstudo(c.estudo, false); if (Object.keys(e).length) out.estudo = e; }
  if (c.pedal != null) { const ped = limpaPedal(c.pedal); if (Object.keys(ped).length) out.pedal = ped; }
  if (c.banco != null) { const bh = limpaBanco(c.banco); if (bh.desde) out.banco = bh; }
  if (c.sugestoes != null) out.sugestoes = limpaSugestoes(c.sugestoes);
  // Check-in noturno (Fase 12): { "AAAA-MM-DD": { e, c, nota } } — dias vazios não são salvos
  if (c.checkins != null) { const ck = limpaCheckins(c.checkins); if (Object.keys(ck).length) out.checkins = ck; }
  // Revisões semanais concluídas (Fase 13): { "AAAA-MM-DD (segunda)": { feitos, ajustes, frase, feitoEm } }
  if (c.revisoesSemanais != null) { const rs = limpaRevisoesSemanais(c.revisoesSemanais); if (Object.keys(rs).length) out.revisoesSemanais = rs; }
  // Portais: escritos só por /api/portais; aqui apenas se preservam
  if (c.portais && typeof c.portais === "object") out.portais = c.portais;
  return out;
}

// Check-ins diários (energia/clareza 1..5 + nota curta). Nunca cobra: ausência é um estado válido.
export function limpaCheckins(v, estrito = true) {
  const erro = (m) => { if (estrito) throw new HttpErr(400, m); };
  if (v == null) return {};
  if (typeof v !== "object" || Array.isArray(v)) { erro("Check-ins inválidos"); return {}; }
  const out = {}; let total = 0;
  for (const [d, reg] of Object.entries(v)) {
    if (!dataOk(d) || d > hojeBR()) continue;                       // data inválida/futura: ignora
    if (!reg || typeof reg !== "object" || Array.isArray(reg)) continue;
    const e = num(reg.e), c = num(reg.c);
    const okE = Number.isInteger(e) && e >= 1 && e <= 5;
    const okC = Number.isInteger(c) && c >= 1 && c <= 5;
    const nota = String(reg.nota ?? "").trim().slice(0, 500);
    if (!okE && !okC && !nota) continue;                            // registro vazio: não salva
    const clean = {};
    if (okE) clean.e = e;
    if (okC) clean.c = c;
    if (nota) clean.nota = nota;
    out[d] = clean; total++;
  }
  if (total > 400) erro("Muitos check-ins: exporte e arquive os antigos para liberar espaço.");
  return out;
}

// Revisões semanais concluídas, indexadas pela segunda-feira da semana.
export function limpaRevisoesSemanais(v, estrito = true) {
  const erro = (m) => { if (estrito) throw new HttpErr(400, m); };
  if (v == null) return {};
  if (typeof v !== "object" || Array.isArray(v)) { erro("Revisões semanais inválidas"); return {}; }
  const out = {}; let total = 0;
  for (const [sem, reg] of Object.entries(v)) {
    if (!dataOk(sem) || sem > hojeBR()) continue;                   // semana futura/inválida: ignora
    if (!reg || typeof reg !== "object" || Array.isArray(reg)) continue;
    const feitos = Array.isArray(reg.feitos) ? reg.feitos.map((x) => String(x ?? "").trim().slice(0, 2000)).filter(Boolean).slice(0, 20) : [];
    const ajustes = String(reg.ajustes ?? "").trim().slice(0, 2000);
    const frase = String(reg.frase ?? "").trim().slice(0, 2000);
    const feitoEm = dataOk(String(reg.feitoEm ?? "")) ? String(reg.feitoEm) : hojeBR();
    if (!feitos.length && !ajustes && !frase) continue;             // revisão vazia: não salva
    out[sem] = { feitos, ajustes, frase, feitoEm }; total++;
  }
  if (total > 104) erro("Muitas revisões semanais: exporte e arquive as antigas.");
  return out;
}

// Semana livre (flexível): minutos totais na semana por categoria produtiva — um "N× por semana" sem exigir dia específico.
export function limpaSemanas(v, estrito = true) {
  const out = {}, erro = (m) => { if (estrito) throw new HttpErr(400, m); };
  if (v == null) return out;
  if (typeof v !== "object" || Array.isArray(v)) { erro("Semana livre inválida"); return out; }
  for (const k of PROD) {
    const x = v[k];
    if (x == null || x === "" || x === 0) continue;
    const n = num(x);
    if (!Number.isFinite(n) || n < 1 || n > 10080) { erro("Minutos de semana livre inválidos em " + k); continue; }
    out[k] = Math.round(n);
  }
  return out;
}

// Dados do Estudo guardados na configuração: metas semanais por matéria (minutos) e histórico da autoavaliação do anteprojeto.
// estrito = false (dados já salvos): ignora o que estiver inválido em vez de recusar.
export function limpaEstudo(e, estrito = true) {
  const out = {}, erro = (m) => { if (estrito) throw new HttpErr(400, m); };
  if (!e || typeof e !== "object" || Array.isArray(e)) { erro("Dados do estudo inválidos"); return out; }
  if (e.semana != null) {
    const ent = typeof e.semana === "object" && !Array.isArray(e.semana) ? Object.entries(e.semana) : [], s = {};
    if (ent.length > 40) erro("Metas semanais demais (máximo 40)");
    for (const [mat, v] of ent.slice(0, 40)) {
      const m = String(mat).trim().slice(0, 60), n = num(v);
      if (!m || !Number.isInteger(n) || n < 1 || n > 10080) { erro("Meta semanal inválida em " + (m || "matéria")); continue; }
      s[m] = n;
    }
    if (Object.keys(s).length) out.semana = s;
  }
  if (e.mestrado != null) { // datas das fases do roteiro configuráveis pela interface
    if (typeof e.mestrado !== "object" || Array.isArray(e.mestrado)) erro("Dados do roteiro inválidos");
    const ent = e.mestrado.datas && typeof e.mestrado.datas === "object" && !Array.isArray(e.mestrado.datas) ? Object.entries(e.mestrado.datas).slice(0, 40) : [];
    const dd = {};
    for (const [nome, v] of ent) {
      const k = String(nome).trim().slice(0, 60);
      if (!k || !v || typeof v !== "object") continue;
      const o = {};
      if (typeof v.ini === "string" && dataOk(v.ini)) o.ini = v.ini;
      if (typeof v.fim === "string" && dataOk(v.fim)) o.fim = v.fim;
      if (Object.keys(o).length) dd[k] = o;
    }
    if (Object.keys(dd).length) out.mestrado = { datas: dd };
  }
  if (e.barema != null) {
    if (!Array.isArray(e.barema) || e.barema.length > 30) erro("Histórico de autoavaliações inválido (máximo 30)");
    const b = [];
    for (const x of Array.isArray(e.barema) ? e.barema.slice(-30) : []) {
      const notas = {};
      for (const [k, v] of x && x.n && typeof x.n === "object" ? Object.entries(x.n).slice(0, 12) : []) {
        const n = num(v);
        if (/^[a-z]{2,12}$/.test(k) && Number.isInteger(n) && n >= 0 && n <= 5) notas[k] = n;
      }
      if (!x || !dataOk(x.d) || !Object.keys(notas).length) { erro("Autoavaliação inválida"); continue; }
      const item = { d: x.d, n: notas }, o = limpa(x.o, 120);
      if (o) item.o = o;
      b.push(item);
    }
    if (b.length) out.barema = b;
  }
  return out;
}

// Metas de leitura (dentro da configuração): páginas por dia/mês/ano e, opcionalmente, um prazo por livro.
// estrito = false (dados já salvos): ignora o que estiver inválido em vez de recusar.
export function limpaLeitura(l, estrito = true) {
  const out = {}, erro = (m) => { if (estrito) throw new HttpErr(400, m); };
  if (!l || typeof l !== "object" || Array.isArray(l)) { erro("Metas de leitura inválidas"); return out; }
  for (const [k, nome] of [["dia", "diária"], ["mes", "mensal"], ["ano", "anual"]]) {
    if (l[k] == null || l[k] === "") continue;
    const n = num(l[k]);
    if (!Number.isInteger(n) || n < 1 || n > 1000000) { erro("Meta " + nome + " inválida"); continue; }
    out[k] = n;
  }
  const livros = {};
  const ent = l.livros && typeof l.livros === "object" && !Array.isArray(l.livros) ? Object.entries(l.livros) : [];
  for (const [id, m] of ent) {
    if (!ID_RE.test(id) || !m || typeof m !== "object" || !dataOk(m.inicio) || !dataOk(m.fim) || m.fim < m.inicio) { erro("Meta de livro inválida"); continue; }
    livros[id] = { inicio: m.inicio, fim: m.fim, ...(Number.isInteger(m.paginasDia) && m.paginasDia >= 1 && m.paginasDia <= 1000 ? { paginasDia: m.paginasDia } : {}) };
  }
  if (Object.keys(livros).length) out.livros = livros;
  return out;
}

// Metas de mês e de ano (em minutos) das categorias produtivas do Tempo: { Estudo: { mes, ano }, ... }.
// Ausente/vazio = sem meta nesse período. estrito = false (dados já salvos): ignora o que estiver inválido.
export function limpaPeriodo(pe, estrito = true) {
  const out = {}, erro = (m) => { if (estrito) throw new HttpErr(400, m); };
  if (!pe || typeof pe !== "object" || Array.isArray(pe)) { erro("Metas de mês e ano inválidas"); return out; }
  for (const k of PROD) {
    const o = pe[k];
    if (o == null || typeof o !== "object") continue;
    const r = {};
    for (const [campo, max, nome] of [["mes", 44640, "do mês"], ["ano", 525600, "do ano"]]) {
      if (o[campo] == null || o[campo] === "") continue;
      const n = num(o[campo]);
      if (!Number.isInteger(n) || n < 1 || n > max) { erro("Meta " + nome + " inválida em " + k); continue; }
      r[campo] = n;
    }
    if (Object.keys(r).length) out[k] = r;
  }
  return out;
}

// Banco de horas: data de início e minutos ganhos a cada 60 min por categoria. Vazio = desativado.
export function limpaBanco(b) {
  if (!b || !dataOk(b.desde)) return {};
  const taxa = {};
  for (const k of PROD) {
    const n = num(b.taxa?.[k] ?? 30);
    if (!Number.isInteger(n) || n < 0 || n > 120) throw new HttpErr(400, "Taxa do banco de horas inválida em " + k);
    taxa[k] = n;
  }
  return { desde: b.desde, taxa };
}

// Metas do Pedal guardadas na configuração: volume semanal alvo (km). estrito = false ignora inválidos.
export function limpaPedal(pd_, estrito = true) {
  const out = {}, erro = (m) => { if (estrito) throw new HttpErr(400, m); };
  if (!pd_ || typeof pd_ !== "object" || Array.isArray(pd_)) { erro("Metas de pedal inválidas"); return out; }
  for (const [k, nome] of [["semanaKm", "semanal (km)"], ["mesKm", "mensal (km)"], ["anoKm", "anual (km)"]]) {
    if (pd_[k] == null || pd_[k] === "") continue;
    const n = num(pd_[k]);
    if (!Number.isFinite(n) || n <= 0 || n > (k === "anoKm" ? 60000 : 5000)) { erro("Meta " + nome + " inválida"); continue; }
    out[k] = Math.round(n * 10) / 10;
  }
  const semMin = num(pd_.semanaMin);
  if (pd_.semanaMin != null && pd_.semanaMin !== "" && Number.isInteger(semMin) && semMin >= 1 && semMin <= 1440) out.semanaMin = semMin;
  return out;
}

// Sugestões de melhorias do site (aba Sugestões, página Tarefas): lista enxuta guardada na configuração geral.
// estrito = false (dados já salvos): ignora o que estiver inválido em vez de recusar.
export function limpaSugestoes(lst, estrito = true) {
  const erro = (m) => { if (estrito) throw new HttpErr(400, m); };
  if (lst == null) return [];
  if (!Array.isArray(lst)) { erro("Sugestões inválidas"); return []; }
  const out = [], vistos = new Set();
  let total = 0;
  for (const x of lst.slice(0, 300)) {
    if (!x || typeof x !== "object" || Array.isArray(x)) continue;
    const texto = String(x.texto ?? "").trim().slice(0, 2000);
    if (!texto) continue;
    const estado = x.estado === "concluida" ? "concluida" : "ativa";
    const criado = dataOk(String(x.criado ?? "")) ? String(x.criado) : hojeBR();
    let id = String(x.id ?? "").trim().slice(0, 48);
    if (!id || vistos.has(id)) id = "sg" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    while (vistos.has(id)) id += "x";
    vistos.add(id);
    total += texto.length;
    const item = { id, texto, estado, criado };
    // Prints anexados: só os ids dos blocos de imagem (os arquivos ficam no Notion, na página de configuração)
    const imgs = Array.isArray(x.imgs) ? [...new Set(x.imgs.filter((i) => typeof i === "string" && ID_RE.test(i)))].slice(0, MAX_IMGS_SUG) : [];
    if (imgs.length) item.imgs = imgs;
    if (x.prioridade === "alta" || x.prioridade === "media" || x.prioridade === "baixa") item.prioridade = x.prioridade;
    out.push(item);
  }
  if (total > 15000) erro("Muitas sugestões: exporte e apague as antigas para liberar espaço.");
  return out;
}

const MAX_IMGS_SUG = 4;

// Id da página de configuração (cria a linha se ainda não existir)
export async function idConfig(env) {
  if (cfgId) return cfgId;
  let p = await achaConfig(env);
  if (!p) { await gravaConfig(env, limpaConfig({})); p = await achaConfig(env); }
  if (!p) throw new HttpErr(500, "Não foi possível localizar a configuração");
  return p.id;
}

// Imagem (data URL) -> arquivo no Notion; devolve o id do upload. Usada pelos prints das sugestões.
export async function enviaImagemNotion(env, imagem, nome) {
  if (typeof imagem !== "string" || imagem.length > 2_000_000) throw new HttpErr(400, "Imagem inválida ou grande demais");
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(imagem);
  if (!m) throw new HttpErr(400, "Formato de imagem inválido (use JPEG, PNG ou WebP)");
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), ext = m[1] === "image/jpeg" ? "jpg" : m[1].slice(6);
  const up = await notion(env, "/file_uploads", "POST", { filename: `${nome}.${ext}`, content_type: m[1] });
  const fd = new FormData(); fd.append("file", new Blob([bytes], { type: m[1] }), `${nome}.${ext}`);
  const r = await fetch(`https://api.notion.com/v1/file_uploads/${up.id}/send`, {
    method: "POST", headers: { Authorization: "Bearer " + env.NOTION_TOKEN, "Notion-Version": NV }, body: fd, signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.message || "Falha ao enviar a imagem ao Notion (" + r.status + ")"); }
  return up.id;
}

// Como as metas vão para o site de leitura (a diária cai na antiga meta de páginas se ainda não foi definida)
export const metasDe = (c) => { const l = (c && c.leitura) || {}; return { dia: l.dia || (c && c.pag) || 20, mes: l.mes || null, ano: l.ano || null, livros: l.livros || {} }; };

// Grava a configuração inteira (o Notion limita cada trecho de texto; titulosDe divide em vários)
export async function gravaConfig(env, cfg) {
  const str = PFX + JSON.stringify(cfg);
  if (str.length > MAX_CFG) throw new HttpErr(400, "Configuração grande demais");
  const propriedades = { [P.titulo]: { title: titulosDe(str) } };
  let id = cfgId;
  if (!id) { const p = await achaConfig(env); id = p && p.id; }
  if (id) {
    try { await notion(env, `/pages/${id}`, "PATCH", { properties: propriedades }); }
    catch (e) { cfgId = null; throw e; }
  } else {
    const p = await notion(env, "/pages", "POST", { parent: { type: "data_source_id", data_source_id: await dsId(env) }, properties: propriedades });
    cfgId = p.id;
  }
}

// O Notion limita cada trecho de texto a 2000 caracteres: dividimos o JSON em vários trechos do título.
const TRECHO = 1900, MAX_CFG = 18000;

export const titulosDe = (str) => {
  const t = [];
  for (let i = 0, fim; i < str.length; i = fim) {
    fim = i + TRECHO;
    const c = str.charCodeAt(fim - 1);
    if (c >= 0xd800 && c <= 0xdbff) fim--; // não corta um emoji ao meio
    t.push({ text: { content: str.slice(i, fim) } });
  }
  return t;
};
