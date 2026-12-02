// Worker: site de monitoramento de tempo -> API do Notion
// Segredos: NOTION_TOKEN e SENHA | Texto: DB_TEMPO (ID da base)
// Opcionais: DS_TEMPO, DS_SESSOES, DS_LIVROS (IDs de data source; evitam uma consulta extra), DB_LEITURA_SESSOES, DB_LEITURA_LIVROS, MIN_POR_PAGINA (padrão 2),
//            TOKEN_SECRET (segredo separado para assinar a sessão; padrão: usa SENHA),
//            RATE_KV (binding de Workers KV para limitar tentativas de login e guardar IDs de data source)
// Tarefas (site em /tarefas): DB_TAREFAS (ID da base "Tarefas unificadas"); opcional: DS_TAREFAS (ID do data source)
// Leitura (site em /leitura): usa DB_LEITURA_SESSOES e DB_LEITURA_LIVROS; as metas (diária, mensal, anual e por livro)
//        ficam na linha "__config__" da base de tempo, junto das outras configurações (nenhuma variável nova)
// Datas: sempre "AAAA-MM-DD" no calendário de Brasília. Quem decide o "hoje" é o site (America/Sao_Paulo);
//        o Worker só confere se a data existe e nunca converte fuso.
// O site (index.html, tarefas.html, leitura.html) e os arquivos do app (PWA) ficam na pasta public/ (Static Assets);
// este arquivo só tem a API, a sessão e os cabeçalhos de segurança. Deploy: git push (Cloudflare builds) ou "npx wrangler deploy"
// Notion-Version 2025-09-03 (bases com "data sources")

// ====== AJUSTE AQUI os nomes das colunas da sua base ======
const P = {
  titulo: "Nome",          // coluna de título (title)
  categoria: "Categoria",  // select: Estudo / Leitura / Atividade física / Tela
  data: "Data",            // date
  minutos: "Minutos",      // number
};
// Categorias aceitas (devem ser iguais às do site)
const CATEGORIAS = ["Estudo", "Leitura", "Atividade física", "Tela"];
const PROD = ["Estudo", "Leitura", "Atividade física"];
// ===========================================================

const NV = "2025-09-03";
// Site e API ficam no mesmo endereço, então não há CORS aberto (outros sites não podem chamar a API).
const CORS = {};

class HttpErr extends Error { constructor(status, msg) { super(msg); this.status = status; } }

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS, ...extra },
  });

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Chamada ao Notion com tempo limite e repetição segura (429 sempre; 5xx só em leituras/consultas)
async function notion(env, path, method = "GET", body, tent = 0) {
  const r = await fetch("https://api.notion.com/v1" + path, {
    method,
    headers: {
      Authorization: "Bearer " + env.NOTION_TOKEN,
      "Notion-Version": NV,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await r.json().catch(() => ({}));
  const idempotente = method === "GET" || path.endsWith("/query");
  if (!r.ok && tent < 2 && (r.status === 429 || (r.status >= 500 && idempotente))) {
    const ra = Number(r.headers.get("Retry-After")) || 0;
    await espera(Math.min(ra * 1000 || 400 * (tent + 1), 2000));
    return notion(env, path, method, body, tent + 1);
  }
  if (!r.ok) throw new Error(data.message || "Erro do Notion (" + r.status + ")");
  return data;
}

// Descobre o ID do "data source" de uma base (exigido pela API nova do Notion).
// Ordem: variável fixa (DS_*) -> memória da instância -> RATE_KV (se existir) -> Notion.
const dsCache = {};
const dsFixo = (env, db) =>
  db === env.DB_TEMPO ? env.DS_TEMPO : db === env.DB_LEITURA_SESSOES ? env.DS_SESSOES : db === env.DB_LEITURA_LIVROS ? env.DS_LIVROS : null;
async function dsDe(env, db) {
  const fixo = dsFixo(env, db);
  if (fixo) return fixo;
  if (dsCache[db]) return dsCache[db];
  if (env.RATE_KV) {
    const salvo = await env.RATE_KV.get("ds:" + db).catch(() => null);
    if (salvo) return (dsCache[db] = salvo);
  }
  const d = await notion(env, `/databases/${db}`);
  const ds = d.data_sources && d.data_sources[0];
  if (!ds) throw new Error("Nenhum data source encontrado na base " + db + ". Confira o ID e se a base foi compartilhada com a integração.");
  if (env.RATE_KV) await env.RATE_KV.put("ds:" + db, ds.id, { expirationTtl: 86400 }).catch(() => {});
  return (dsCache[db] = ds.id);
}
const dsId = (env) => dsDe(env, env.DB_TEMPO);

// Cache curto das leituras pesadas, na memória da instância. Qualquer gravação feita por esta instância o esvazia;
// o site pede ?fresco=1 logo depois de gravar, porque a gravação pode ter passado por outra instância.
const CACHE_MS = 20000;
const cacheLeitura = new Map();
const limpaCache = () => cacheLeitura.clear();
function comCache(chaveC, fresco, busca) {
  const c = cacheLeitura.get(chaveC);
  if (!fresco && c && Date.now() - c.t < CACHE_MS) return c.p;
  const p = busca();
  if (cacheLeitura.size > 20) cacheLeitura.clear();
  cacheLeitura.set(chaveC, { t: Date.now(), p });
  p.catch(() => { if (cacheLeitura.get(chaveC)?.p === p) cacheLeitura.delete(chaveC); }); // erro não fica em cache
  return p;
}

const txt = (arr) => (arr || []).map((t) => t.plain_text).join("");

// ----- validação de entrada -----
const ID_RE = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
const semTracos = (s) => String(s || "").replace(/-/g, "").toLowerCase();
const num = (v) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? Number(v) : NaN);
const dataOk = (s) => { try { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s; } catch { return false; } };
const limpa = (s, max = 200) => String(s ?? "").trim().slice(0, max);
const STATUS_LIVRO = ["Quero ler", "Lendo", "Lido"];

async function corpo(req) {
  try {
    const b = await req.json();
    if (!b || typeof b !== "object" || Array.isArray(b)) throw 0;
    return b;
  } catch { throw new HttpErr(400, "Corpo da requisição inválido (esperado JSON)"); }
}

function validaRegistro(b) {
  const minutos = num(b.minutos);
  if (!CATEGORIAS.includes(b.categoria)) throw new HttpErr(400, "Categoria inválida");
  if (!Number.isFinite(minutos) || minutos <= 0 || minutos > 1440) throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
  if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
  return { categoria: b.categoria, minutos, data: b.data, nome: limpa(b.nome) };
}

// Garante que o id é de uma página da base esperada (e nunca a linha "__config__")
async function paginaDe(env, id, dsEsperado, dbEsperado) {
  if (!ID_RE.test(id || "")) throw new HttpErr(400, "ID inválido");
  const p = await notion(env, `/pages/${id}`);
  const par = p.parent || {};
  const ok = par.data_source_id ? semTracos(par.data_source_id) === semTracos(dsEsperado)
    : par.database_id ? semTracos(par.database_id) === semTracos(dbEsperado) : false;
  if (!ok || p.archived || p.in_trash) throw new HttpErr(404, "Registro não encontrado");
  return p;
}
async function registroDe(env, id) {
  const p = await paginaDe(env, id, await dsId(env), env.DB_TEMPO);
  if (txt(p.properties[P.titulo]?.title).startsWith(PFX)) throw new HttpErr(403, "A linha de configuração não pode ser alterada por aqui");
  return p;
}

// ----- autenticação: senha -> cookie de sessão assinado (HMAC), HttpOnly -----
const COOKIE = "tempo_sessao", SESSAO_SEG = 30 * 24 * 3600, JANELA_MS = 6e5, MAX_FALHAS = 5;
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const de64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const chave = (env) => crypto.subtle.importKey("raw", enc.encode(env.TOKEN_SECRET || env.SENHA), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

async function criaToken(env) {
  const exp = String(Math.floor(Date.now() / 1000) + SESSAO_SEG);
  return exp + "." + b64u(await crypto.subtle.sign("HMAC", await chave(env), enc.encode(exp)));
}
async function tokenOk(env, tok) {
  try {
    const [exp, sig] = String(tok || "").split(".");
    if (!env.SENHA || !/^\d{1,12}$/.test(exp || "") || !sig || Number(exp) < Date.now() / 1000) return false;
    return await crypto.subtle.verify("HMAC", await chave(env), de64u(sig), enc.encode(exp)); // comparação em tempo constante
  } catch { return false; }
}
const lerCookie = (req) => {
  const c = (req.headers.get("Cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  return c ? c.slice(COOKIE.length + 1) : "";
};
const setCookie = (valor, seg) => `${COOKIE}=${valor}; Path=/api; Max-Age=${seg}; HttpOnly; Secure; SameSite=Strict`;

async function senhaOk(env, recebida) {
  if (!env.SENHA) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(recebida || "")),
    crypto.subtle.digest("SHA-256", enc.encode(env.SENHA)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// Limite de tentativas de login: usa Workers KV (binding RATE_KV) se existir; senão, memória da instância.
// Para proteção forte, crie também uma regra de Rate Limiting da Cloudflare para POST /api/auth.
const falhasMem = new Map();
async function falhasDe(env, ip) {
  const agora = Date.now();
  const a = env.RATE_KV ? (await env.RATE_KV.get("rl:" + ip, "json").catch(() => null)) || [] : falhasMem.get(ip) || [];
  return a.filter((t) => agora - t < JANELA_MS);
}
const bloqueado = async (env, ip) => (await falhasDe(env, ip)).length >= MAX_FALHAS;
async function falhou(env, ip) {
  const a = await falhasDe(env, ip);
  a.push(Date.now());
  if (env.RATE_KV) await env.RATE_KV.put("rl:" + ip, JSON.stringify(a), { expirationTtl: 600 }).catch(() => {});
  else falhasMem.set(ip, a);
}

// ----- configurações (metas etc.) guardadas no Notion, numa linha especial "__config__" -----
const PFX = "__config__";
let cfgId = null; // id da página de configuração (não muda; evita uma consulta a cada gravação)
async function achaConfig(env) {
  const r = await notion(env, `/data_sources/${await dsId(env)}/query`, "POST", {
    page_size: 1, filter: { property: P.titulo, title: { starts_with: PFX } },
  });
  const p = r.results[0] || null;
  cfgId = p ? p.id : null;
  return p;
}
async function lerConfig(env) {
  const p = await achaConfig(env);
  if (!p) return null;
  try { return JSON.parse(txt(p.properties[P.titulo]?.title).slice(PFX.length)); } catch { return null; }
}
// Só guarda campos conhecidos e válidos (e compacta: dias vazios não são salvos)
function limpaConfig(c) {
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
  const tol = num(c.tol ?? 0), pag = num(c.pag ?? 20);
  if (!Number.isInteger(tol) || tol < 0 || tol > 2) throw new HttpErr(400, "Tolerância inválida");
  if (!Number.isFinite(pag) || pag < 1 || pag > 10000) throw new HttpErr(400, "Meta de páginas inválida");
  out.tol = tol; out.pag = Math.round(pag);
  if (c.leitura != null) { const l = limpaLeitura(c.leitura); if (Object.keys(l).length) out.leitura = l; }
  return out;
}
// Metas de leitura (dentro da configuração): páginas por dia/mês/ano e, opcionalmente, um prazo por livro.
// estrito = false (dados já salvos): ignora o que estiver inválido em vez de recusar.
function limpaLeitura(l, estrito = true) {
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
    livros[id] = { inicio: m.inicio, fim: m.fim };
  }
  if (Object.keys(livros).length) out.livros = livros;
  return out;
}
// Como as metas vão para o site de leitura (a diária cai na antiga meta de páginas se ainda não foi definida)
const metasDe = (c) => { const l = (c && c.leitura) || {}; return { dia: l.dia || (c && c.pag) || 20, mes: l.mes || null, ano: l.ano || null, livros: l.livros || {} }; };
// Grava a configuração inteira (o Notion limita cada trecho de texto; titulosDe divide em vários)
async function gravaConfig(env, cfg) {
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
const titulosDe = (str) => { const t = []; for (let i = 0; i < str.length; i += TRECHO) t.push({ text: { content: str.slice(i, i + TRECHO) } }); return t; };

// ----- Diário de leitura: traz as sessões de leitura (minutos) para a categoria Leitura -----
// Variáveis: DB_LEITURA_SESSOES (obrigatória para ativar) e DB_LEITURA_LIVROS (opcional, para mostrar o título do livro)
const PL = {
  data: "Data", minutos: "Minutos", paginas: "Páginas lidas", livro: "Livro", sessTitulo: "Nome", // sessões
  livroTitulo: "Título", autor: "Autor", totalPag: "Páginas", status: "Status", nota: "Nota",     // livros
};
async function consultaDb(env, db, filter) {
  const out = [], ds = await dsDe(env, db);
  let cursor;
  do {
    const body = { page_size: 100 };
    if (filter) body.filter = filter;
    if (cursor) body.start_cursor = cursor;
    const r = await notion(env, `/data_sources/${ds}/query`, "POST", body);
    out.push(...r.results);
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return out;
}
// ----- Estudo: assuntos (com revisões espaçadas) e sessões de estudo -----
// Variáveis: DB_ESTUDO_ASSUNTOS e DB_ESTUDO_SESSOES (as duas são necessárias para ativar o /estudo)
const PE = {
  titulo: "Título", materia: "Matéria", status: "Status", meta: "Meta (min)", prazo: "Prazo", prox: "Próxima revisão", revs: "Revisões", // assuntos
  intervalo: "Intervalo (dias)", facil: "Facilidade",                                                                                      // assuntos (desempenho nas revisões; opcionais)
  sTitulo: "Nome", sData: "Data", sMin: "Minutos", sAssunto: "Assunto", sTipo: "Tipo", sNota: "Desempenho",                                    // sessões (Desempenho é opcional)
};
const STATUS_ESTUDO = ["A estudar", "Estudando", "Revisando", "Dominado"], TIPOS_ESTUDO = ["Estudo", "Revisão"];
const INTERVALOS_REV = [1, 3, 7, 14, 30, 60, 120]; // dias até a próxima revisão: depois do estudo, da 1ª revisão, da 2ª...
const estSoma = (data, n) => { const d = new Date(data + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const assuntoDe = (p) => ({
  id: p.id,
  titulo: txt(p.properties[PE.titulo]?.title),
  materia: p.properties[PE.materia]?.select?.name || "",
  status: p.properties[PE.status]?.select?.name || "A estudar",
  meta: p.properties[PE.meta]?.number ?? null,
  prazo: p.properties[PE.prazo]?.date?.start || null,
  prox: p.properties[PE.prox]?.date?.start || null,
  revs: p.properties[PE.revs]?.number || 0,
  intervalo: p.properties[PE.intervalo]?.number ?? null,   // último intervalo agendado (dias)
  facil: p.properties[PE.facil]?.number ?? null,           // fator de facilidade (cresce com acertos, cai com erros)
});
const sessEstudoDe = (p) => ({
  id: p.id,
  assunto: p.properties[PE.sAssunto]?.relation?.[0]?.id,
  data: p.properties[PE.sData]?.date?.start,
  minutos: p.properties[PE.sMin]?.number || 0,
  tipo: p.properties[PE.sTipo]?.select?.name || "Estudo",
  nota: p.properties[PE.sNota]?.number ?? null,            // desempenho na revisão: 1 Errei, 2 Difícil, 3 Bom, 4 Fácil
});
const dadosEstudoCache = (env, fresco) => comCache("estudo", fresco, async () => {
  const desde = estSoma(hojeBR(), -400);
  const [a, s] = await Promise.all([
    consultaDb(env, env.DB_ESTUDO_ASSUNTOS),
    consultaDb(env, env.DB_ESTUDO_SESSOES, { property: PE.sData, date: { on_or_after: desde } }),
  ]);
  return { a, s };
});
const opcDia = (v, nome) => { if (v == null || v === "") return null; if (!dataOk(v)) throw new HttpErr(400, nome + " inválido (use AAAA-MM-DD)"); return v; };
const opcMeta = (v) => { if (v == null || v === "") return null; const n = num(v); if (!Number.isFinite(n) || n <= 0 || n > 100000) throw new HttpErr(400, "Meta em minutos inválida"); return Math.round(n); };
// Agenda a próxima revisão: depois do estudo (revs 0) +1 dia; depois da 1ª revisão +3; 2ª +7...
const proxRevisao = (hoje, revs) => estSoma(hoje, INTERVALOS_REV[Math.min(revs, INTERVALOS_REV.length - 1)]);
// ----- Desempenho nas revisões: o intervalo até a próxima depende da nota dada -----
// 1 = Errei (volta para 1 dia), 2 = Difícil (cresce pouco), 3 = Bom (intervalo × facilidade), 4 = Fácil (cresce mais e a facilidade sobe).
const NOTAS_REV = [1, 2, 3, 4], FACIL_INI = 2.5, FACIL_MIN = 1.3, FACIL_MAX = 3.2, INTERVALO_MAX = 365;
const diasEntre = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
function agendaRevisao(a, hoje, nota) {
  const ant = a.intervalo > 0 ? a.intervalo : INTERVALOS_REV[Math.min(a.revs, INTERVALOS_REV.length - 1)]; // sem histórico: usa a escada antiga
  const f0 = a.facil > 0 ? a.facil : FACIL_INI;
  const real = a.prox ? ant + diasEntre(a.prox, hoje) : ant;      // dias desde a última vez (revisão atrasada conta a favor, até 2×)
  const base = Math.min(Math.max(ant, real), ant * 2);
  const bom = Math.max(Math.round(base * f0), ant + 1);
  let f = f0, d;
  if (nota === 1) { f = f0 - 0.2; d = 1; }
  else if (nota === 2) { f = f0 - 0.15; d = Math.max(Math.ceil(ant * 1.2), ant + 1); }
  else if (nota === 3) { d = bom; }
  else { f = f0 + 0.15; d = Math.max(Math.round(base * f * 1.3), bom + 1); }
  f = Math.round(Math.min(FACIL_MAX, Math.max(FACIL_MIN, f)) * 100) / 100;
  d = Math.min(INTERVALO_MAX, Math.max(1, d));
  return { intervalo: d, facil: f, prox: estSoma(hoje, d) };
}
// Grava propriedades; se a base do Notion ainda não tem as colunas opcionais, grava o resto e avisa
const OPC_ASSUNTO = [PE.intervalo, PE.facil], OPC_SESSAO = [PE.sNota];
const AVISO_PROPS = 'Para guardar o desempenho nas revisões, crie no Notion: "Intervalo (dias)" e "Facilidade" (Número) na base Assuntos e "Desempenho" (Número) na base Sessões.';
async function gravaOpc(props, opc, enviar) {
  try { return { r: await enviar(props), perdeu: false }; }
  catch (e) {
    if (!/is not a property that exists|property.*(does not exist|not found)/i.test(e.message) || !opc.some((k) => k in props)) throw e;
    return { r: await enviar(Object.fromEntries(Object.entries(props).filter(([k]) => !opc.includes(k)))), perdeu: true };
  }
}
const lerNota = (v) => { if (v == null || v === "") return null; const n = Math.round(num(v)); if (!NOTAS_REV.includes(n)) throw new HttpErr(400, "Desempenho inválido (1 a 4)"); return n; };
async function assuntoValido(env, id) {
  return paginaDe(env, id, await dsDe(env, env.DB_ESTUDO_ASSUNTOS), env.DB_ESTUDO_ASSUNTOS);
}

// ----- Capa do livro: guardada como capa (cover) da página do livro no Notion -----
const capaUrl = (p) => p.cover?.file?.url || p.cover?.external?.url || null;
// versão estável da capa (muda só quando a imagem muda; a URL assinada do Notion expira e muda sempre)
const capaVer = (p) => {
  const u = capaUrl(p); if (!u) return null;
  let s; try { s = new URL(u).pathname; } catch { s = u; }
  let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
async function enviaCapa(env, id, imagem) {
  if (imagem === null) return capaVer(await notion(env, `/pages/${id}`, "PATCH", { cover: null }));
  if (typeof imagem !== "string" || imagem.length > 1_000_000) throw new HttpErr(400, "Imagem inválida ou grande demais");
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(imagem);
  if (!m) throw new HttpErr(400, "Formato de imagem inválido (use JPEG, PNG ou WebP)");
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), ext = m[1] === "image/jpeg" ? "jpg" : m[1].slice(6);
  const up = await notion(env, "/file_uploads", "POST", { filename: `capa.${ext}`, content_type: m[1] });
  const fd = new FormData(); fd.append("file", new Blob([bytes], { type: m[1] }), `capa.${ext}`);
  const r = await fetch(`https://api.notion.com/v1/file_uploads/${up.id}/send`, {
    method: "POST", headers: { Authorization: "Bearer " + env.NOTION_TOKEN, "Notion-Version": NV }, body: fd, signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.message || "Falha ao enviar a imagem ao Notion (" + r.status + ")"); }
  return capaVer(await notion(env, `/pages/${id}`, "PATCH", { cover: { type: "file_upload", file_upload: { id: up.id } } }));
}
const livroDe = (p) => ({
  capa: capaVer(p),
  id: p.id,
  titulo: txt(p.properties[PL.livroTitulo]?.title),
  autor: txt(p.properties[PL.autor]?.rich_text),
  paginas: p.properties[PL.totalPag]?.number || 0,
  status: p.properties[PL.status]?.select?.name || "Quero ler",
  nota: p.properties[PL.nota]?.number ?? null,
});
const sessaoDe = (p) => ({
  id: p.id,
  livro: p.properties[PL.livro]?.relation?.[0]?.id,
  data: p.properties[PL.data]?.date?.start,
  paginas: p.properties[PL.paginas]?.number || 0,
  minutos: p.properties[PL.minutos]?.number || 0,
});

// Busca livros e sessões uma única vez (usado por /api/tudo, /api/data e /api/leitura)
const dadosLeituraCache = (env, fresco) => comCache("leitura", fresco, () => dadosLeitura(env));
const listaCache = (env, desde, fresco) =>
  comCache("reg:" + (desde || ""), fresco, () => listaRegistros(env, desde)).then((l) => [...l]); // cópia: quem chama acrescenta itens
async function dadosLeitura(env) {
  if (!env.DB_LEITURA_SESSOES) return null;
  const [livros, sess] = await Promise.all([
    env.DB_LEITURA_LIVROS ? consultaDb(env, env.DB_LEITURA_LIVROS) : [],
    consultaDb(env, env.DB_LEITURA_SESSOES),
  ]);
  return { livros, sess };
}
// Sessões viram registros de tempo da categoria Leitura. Sessões só com páginas (minutos = 0)
// entram com minutos ESTIMADOS (ritmo médio min/página do próprio histórico; padrão MIN_POR_PAGINA ou 2).
// Ritmo médio (min/página) das sessões que têm os dois números; sem histórico, usa MIN_POR_PAGINA ou 2
const minPorPagina = (env) => (Number(env.MIN_POR_PAGINA) > 0 ? Number(env.MIN_POR_PAGINA) : 2);

// Depois de salvar uma sessão, ajusta o status do livro aqui no servidor (uma só chamada para o site).
// A sessão já foi gravada: se o ajuste falhar, devolvemos o status pretendido para o site tentar de novo.
async function ajustaStatus(env, livroId, sessaoId, paginas) {
  let novo = null;
  try {
    const livro = livroDe(await paginaDe(env, livroId, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS));
    const outras = await consultaDb(env, env.DB_LEITURA_SESSOES, { property: PL.livro, relation: { contains: livroId } });
    // a sessão recém-criada pode ou não aparecer na consulta: somamos as demais e acrescentamos a nova
    const lidas = paginas + outras.filter((p) => semTracos(p.id) !== semTracos(sessaoId)).reduce((a, p) => a + sessaoDe(p).paginas, 0);
    novo = livro.paginas > 0 && lidas >= livro.paginas ? "Lido" : livro.status === "Quero ler" ? "Lendo" : livro.status;
    if (novo !== livro.status) await notion(env, `/pages/${livroId}`, "PATCH", { properties: { [PL.status]: { select: { name: novo } } } });
    return { status: novo };
  } catch (e) {
    return { statusPendente: novo, statusErro: e.message };
  }
}

function registrosDeLeitura(env, dados, desde) {
  if (!dados) return [];
  const titulos = {};
  for (const l of dados.livros) titulos[l.id] = txt(l.properties[PL.livroTitulo]?.title);
  const lista = dados.sess.map((p) => {
    const pr = p.properties;
    return { id: p.id, livro: pr[PL.livro]?.relation?.[0]?.id, data: pr[PL.data]?.date?.start?.slice(0, 10) || "",
      pag: pr[PL.paginas]?.number || 0, min: pr[PL.minutos]?.number || 0 };
  });
  let sm = 0, sp = 0;
  for (const s of lista) if (s.min > 0 && s.pag > 0) { sm += s.min; sp += s.pag; }
  const minPag = sp > 0 ? sm / sp : minPorPagina(env);
  return lista.filter((s) => s.data && (!desde || s.data >= desde) && (s.min > 0 || s.pag > 0)).map((s) => {
    const estimado = !(s.min > 0);
    return {
      id: "diario:" + s.id, externo: true, categoria: "Leitura", estimado,
      nome: "📚 " + (titulos[s.livro] || "Leitura") + (s.pag ? ` · ${s.pag} p` : ""),
      data: s.data,
      minutos: estimado ? Math.max(1, Math.round(s.pag * minPag)) : s.min,
    };
  });
}

function lerPagina(p) {
  const pr = p.properties;
  return {
    id: p.id,
    nome: txt(pr[P.titulo]?.title),
    categoria: pr[P.categoria]?.select?.name || "",
    data: pr[P.data]?.date?.start?.slice(0, 10) || "",
    minutos: pr[P.minutos]?.number ?? 0,
  };
}

// Lista os registros da base principal (sem a linha de configuração)
async function listaRegistros(env, desde) {
  const registros = [], ds = await dsId(env);
  let cursor;
  do {
    /** @type {any[]} */
const fs = [{ property: P.titulo, title: { does_not_contain: PFX } }];
    if (desde) fs.push({ property: P.data, date: { on_or_after: desde } });
    const body = { page_size: 100, sorts: [{ property: P.data, direction: "descending" }], filter: { and: fs } };
    if (cursor) body.start_cursor = cursor;
    const r = await notion(env, `/data_sources/${ds}/query`, "POST", body);
    registros.push(...r.results.map(lerPagina));
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return registros;
}

// ====== TAREFAS: base unificada "Tarefas unificadas" (site em /tarefas, API em /api/tarefas/*) ======
// Variável: DB_TAREFAS (ID da base). Opcional: DS_TAREFAS (ID do data source, pula a busca automática)
const PT = { nome: "Tarefa", tipo: "Tipo", comodo: "Cômodo", prioridade: "Prioridade", ciclo: "Ciclo (dias)", ultima: "Última conclusão", venc: "Vencimento", status: "Status", meuDia: "Meu dia", ordem: "Ordem do dia" };
const STATUS_T = ["A fazer", "Fazendo", "Feito"];
const PRIORIDADES = ["Alta", "Média", "Baixa"];
const dsTarefas = (env) => (env.DS_TAREFAS ? env.DS_TAREFAS : dsDe(env, env.DB_TAREFAS));
const hojeBR = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const somaDias = (data, n) => { const d = new Date(data + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function consultaTarefas(env) {
  const out = [], ds = await dsTarefas(env);
  let cursor;
  do {
    const body = { page_size: 100 };
    if (cursor) body.start_cursor = cursor;
    const r = await notion(env, `/data_sources/${ds}/query`, "POST", body);
    out.push(...r.results);
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return out;
}
// Só aceita páginas que realmente pertencem à base de tarefas
const tarefaDe = async (env, id) => paginaDe(env, id, await dsTarefas(env), env.DB_TAREFAS);

function lerTarefa(pg) {
  const p = pg.properties;
  return {
    id: pg.id,
    nome: txt(p[PT.nome]?.title),
    tipo: p[PT.tipo]?.select?.name || "",
    comodos: (p[PT.comodo]?.multi_select || []).map((o) => o.name),
    prioridade: p[PT.prioridade]?.select?.name || "",
    ciclo: p[PT.ciclo]?.number ?? null,
    ultima: p[PT.ultima]?.date?.start?.slice(0, 10) || null,
    venc: p[PT.venc]?.date?.start?.slice(0, 10) || null,
    status: p[PT.status]?.status?.name || "",
    // ausente quando a coluna "Meu dia" (tipo Data) ainda não existe no Notion
    meuDia: p[PT.meuDia] && p[PT.meuDia].date !== undefined ? p[PT.meuDia].date?.start?.slice(0, 10) || null : undefined,
    // posição manual no Meu dia; ausente quando a coluna "Ordem do dia" (tipo Número) ainda não existe no Notion
    ordem: p[PT.ordem]?.type === "number" ? p[PT.ordem].number : undefined,
  };
}
// undefined = não mexe; null = limpa o campo
function propsTarefa(t) {
  const props = {};
  if (t.nome !== undefined) props[PT.nome] = { title: [{ text: { content: t.nome } }] };
  if (t.tipo !== undefined) props[PT.tipo] = { select: t.tipo ? { name: t.tipo } : null };
  if (t.prioridade !== undefined) props[PT.prioridade] = { select: t.prioridade ? { name: t.prioridade } : null };
  if (t.comodos !== undefined) props[PT.comodo] = { multi_select: t.comodos.map((name) => ({ name })) };
  if (t.ciclo !== undefined) props[PT.ciclo] = { number: t.ciclo };
  if (t.status) props[PT.status] = { status: { name: t.status } };
  if (t.ultima !== undefined) props[PT.ultima] = { date: t.ultima ? { start: t.ultima } : null };
  if (t.venc !== undefined) props[PT.venc] = { date: t.venc ? { start: t.venc } : null };
  if (t.meuDia !== undefined) props[PT.meuDia] = { date: t.meuDia ? { start: t.meuDia } : null };
  if (t.ordem !== undefined) props[PT.ordem] = { number: t.ordem };
  return props;
}

// Cabeçalhos de segurança do site
const SEG = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204 });

    const url = new URL(req.url);
    const rota = url.pathname;

    // A página inicial é Tarefas; o Tempo fica em /tempo
    if (rota === "/") return Response.redirect(url.origin + "/tarefas" + url.search, 302);
    
    // Qualquer rota que não seja /api/ vem da pasta public/ (páginas, manifest, sw.js, ícones)
    if (!rota.startsWith("/api/")) {
      const r = await env.ASSETS.fetch(req);
      const h = new Headers(r.headers);
      if ((h.get("Content-Type") || "").includes("text/html")) for (const [k, v] of Object.entries(SEG)) h.set(k, v);
      if (rota === "/sw.js") h.set("Cache-Control", "no-cache");
      return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
    }

    const grava = req.method !== "GET";
    const fresco = url.searchParams.get("fresco") === "1";
    try {
      // ----- login: troca a senha por um cookie de sessão (a senha não fica guardada no aparelho) -----
      if (rota === "/api/auth") {
        if (req.method !== "POST") throw new HttpErr(405, "Método não permitido");
        const ip = req.headers.get("CF-Connecting-IP") || "?";
        if (await bloqueado(env, ip)) throw new HttpErr(429, "Muitas tentativas. Aguarde 10 minutos.");
        const b = await corpo(req);
        if (!(await senhaOk(env, typeof b.senha === "string" ? b.senha : ""))) { await falhou(env, ip); throw new HttpErr(401, "Senha incorreta"); }
        return json({ ok: true }, 200, { "Set-Cookie": setCookie(await criaToken(env), SESSAO_SEG) });
      }
      if (rota === "/api/sair") {
        if (req.method !== "POST") throw new HttpErr(405, "Método não permitido");
        return json({ ok: true }, 200, { "Set-Cookie": setCookie("", 0) });
      }

      // Todas as outras rotas exigem sessão válida
      if (!(await tokenOk(env, lerCookie(req)))) throw new HttpErr(401, "Não autenticado");

      if (grava) limpaCache(); // antes de gravar (e de novo no fim, no "finally")

      // Tudo de uma vez: registros + configuração + estante e sessões (cada base é consultada uma única vez)
      if (req.method === "GET" && rota === "/api/tudo") {
        const desde = url.searchParams.get("desde");
        if (desde && !dataOk(desde)) throw new HttpErr(400, "Parâmetro 'desde' inválido");
        const temL = !!(env.DB_LEITURA_SESSOES && env.DB_LEITURA_LIVROS);
        const [registros, config, lei] = await Promise.all([
          listaCache(env, desde, fresco),
          lerConfig(env).catch(() => null),
          env.DB_LEITURA_SESSOES ? dadosLeituraCache(env, fresco).then((d) => ({ d })).catch((e) => ({ erro: e.message })) : Promise.resolve({ erro: "Configure DB_LEITURA_SESSOES e DB_LEITURA_LIVROS no Worker." }),
        ]);
        const out = { registros, config, minPorPagina: minPorPagina(env) };
        if (lei.erro) out.leitura = { erro: lei.erro };
        else {
          registros.push(...registrosDeLeitura(env, lei.d, desde));
          if (temL) { out.livros = lei.d.livros.map(livroDe); out.sessoes = lei.d.sess.map(sessaoDe).filter((x) => x.data && x.livro); }
          else out.leitura = { erro: "Configure DB_LEITURA_SESSOES e DB_LEITURA_LIVROS no Worker." };
        }
        return json(out);
      }

      // Lista os registros a partir de ?desde=AAAA-MM-DD (mantida por compatibilidade)
      if (req.method === "GET" && rota === "/api/data") {
        const desde = url.searchParams.get("desde");
        if (desde && !dataOk(desde)) throw new HttpErr(400, "Parâmetro 'desde' inválido");
        const registros = await listaCache(env, desde, fresco);
        let erro;
        try { registros.push(...registrosDeLeitura(env, await dadosLeituraCache(env, fresco), desde)); } catch (e) { erro = e.message; }
        return json({ registros, leitura: erro ? { erro } : undefined });
      }

      // Cria um registro de tempo
      if (req.method === "POST" && rota === "/api/registro") {
        const b0 = await corpo(req), v = validaRegistro(b0);
        // somar: sem nome e já existe registro do mesmo dia e categoria => soma os minutos nele
        if (b0.somar === true && !v.nome) {
          const q = await notion(env, `/data_sources/${await dsId(env)}/query`, "POST", { page_size: 1, filter: { and: [
            { property: P.data, date: { equals: v.data } }, { property: P.categoria, select: { equals: v.categoria } },
            { property: P.titulo, title: { equals: `${v.categoria} ${v.data}` } } ] } });
          if (q.results[0]) {
            const total = lerPagina(q.results[0]).minutos + v.minutos;
            if (total > 1440) throw new HttpErr(400, "O total do dia passaria de 1440 minutos");
            const pg = await notion(env, `/pages/${q.results[0].id}`, "PATCH", { properties: { [P.minutos]: { number: total } } });
            return json({ registro: lerPagina(pg), somado: true });
          }
        }
        const page = await notion(env, "/pages", "POST", {
          parent: { type: "data_source_id", data_source_id: await dsId(env) },
          properties: {
            [P.titulo]: { title: [{ text: { content: v.nome || `${v.categoria} ${v.data}` } }] },
            [P.categoria]: { select: { name: v.categoria } },
            [P.data]: { date: { start: v.data } },
            [P.minutos]: { number: v.minutos },
          },
        });
        return json({ registro: lerPagina(page) });
      }

      // Apaga (arquiva) um registro: DELETE /api/registro?id=...
      if (req.method === "DELETE" && rota === "/api/registro") {
        const p = await registroDe(env, url.searchParams.get("id"));
        await notion(env, `/pages/${p.id}`, "PATCH", { archived: true });
        return json({ ok: true });
      }

      // Soma minutos a um registro existente: POST /api/registro/somar { id, minutos }
      if (req.method === "POST" && rota === "/api/registro/somar") {
        const b = await corpo(req), add = num(b.minutos);
        if (!Number.isFinite(add) || add <= 0 || add > 1440) throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
        const p = await registroDe(env, b.id);
        const total = lerPagina(p).minutos + add;
        if (total > 1440) throw new HttpErr(400, "O total do dia passaria de 1440 minutos");
        const pg = await notion(env, `/pages/${p.id}`, "PATCH", { properties: { [P.minutos]: { number: total } } });
        return json({ registro: lerPagina(pg) });
      }

      // Unifica registros sem nome da mesma data e categoria: POST /api/registro/mesclar
      // (limite de chamadas por requisição: o site repete enquanto "restantes" > 0)
      if (req.method === "POST" && rota === "/api/registro/mesclar") {
        const regs = await listaRegistros(env, somaDias(hojeBR(), -400));
        const grupos = new Map();
        for (const r of regs) {
          if (!r.data || !CATEGORIAS.includes(r.categoria) || r.nome !== `${r.categoria} ${r.data}`) continue;
          const k = r.data + "|" + r.categoria;
          if (!grupos.has(k)) grupos.set(k, []);
          grupos.get(k).push(r);
        }
        const ORC = 35;
        let orcamento = ORC, arquivados = 0, restantes = 0, ignorados = 0;
        for (const g of grupos.values()) {
          if (g.length < 2) continue;
          const total = g.reduce((a, r) => a + r.minutos, 0);
          if (total > 1440) { ignorados++; continue; }
          if (g.length > orcamento && orcamento < ORC) { restantes++; continue; }
          const [manter, ...resto] = g;
          await notion(env, `/pages/${manter.id}`, "PATCH", { properties: { [P.minutos]: { number: total } } });
          let jaSomado = 0;
          try {
            for (const r of resto) { await notion(env, `/pages/${r.id}`, "PATCH", { archived: true }); jaSomado += r.minutos; arquivados++; }
          } catch (e) {
            // falhou no meio: o registro mantido fica só com o que já foi absorvido, para não duplicar minutos
            await notion(env, `/pages/${manter.id}`, "PATCH", { properties: { [P.minutos]: { number: manter.minutos + jaSomado } } }).catch(() => {});
            throw e;
          }
          orcamento -= g.length;
        }
        return json({ ok: true, arquivados, restantes, ignorados });
      }

      // Edita um registro: PATCH /api/registro?id=...
      if (req.method === "PATCH" && rota === "/api/registro") {
        const p0 = await registroDe(env, url.searchParams.get("id"));
        const v = validaRegistro(await corpo(req));
        const page = await notion(env, `/pages/${p0.id}`, "PATCH", {
          properties: {
            [P.titulo]: { title: [{ text: { content: v.nome || `${v.categoria} ${v.data}` } }] },
            [P.categoria]: { select: { name: v.categoria } },
            [P.data]: { date: { start: v.data } },
            [P.minutos]: { number: v.minutos },
          },
        });
        return json({ registro: lerPagina(page) });
      }

      // ----- Leitura: estante e sessões (substitui o Worker do Diário de leitura) -----
      if (["/api/leitura", "/api/sessao", "/api/livro", "/api/livro/capa", "/api/capa"].includes(rota) && !(env.DB_LEITURA_SESSOES && env.DB_LEITURA_LIVROS))
        throw new HttpErr(400, "Configure DB_LEITURA_SESSOES e DB_LEITURA_LIVROS no Worker.");

      if (req.method === "GET" && rota === "/api/leitura") {
        const [d, cfg] = await Promise.all([dadosLeituraCache(env, fresco), lerConfig(env).catch(() => null)]);
        return json({
          hoje: hojeBR(), livros: d.livros.map(livroDe), sessoes: d.sess.map(sessaoDe).filter((x) => x.data && x.livro),
          metas: metasDe(cfg), minPorPagina: minPorPagina(env),
        });
      }
      // Metas de leitura: PUT { dia?, mes?, ano?, livro?: { id, inicio, fim } } (fim: null remove a meta do livro; mes/ano: null remove)
      if (req.method === "PUT" && rota === "/api/leitura/metas") {
        const b = await corpo(req);
        const cfg = limpaConfig((await lerConfig(env)) || {}); // lê o que já existe para mexer só no que foi enviado
        const lei = { ...(cfg.leitura || {}), livros: { ...((cfg.leitura && cfg.leitura.livros) || {}) } };
        let mudou = false;
        if (b.dia !== undefined) {
          const n = num(b.dia);
          if (!Number.isInteger(n) || n < 1 || n > 10000) throw new HttpErr(400, "Meta diária inválida (de 1 a 10000 páginas)");
          lei.dia = n; cfg.pag = n; mudou = true;
        }
        for (const [k, nome] of [["mes", "mensal"], ["ano", "anual"]]) {
          if (b[k] === undefined) continue;
          if (b[k] === null || b[k] === "") delete lei[k];
          else {
            const n = num(b[k]);
            if (!Number.isInteger(n) || n < 1 || n > 1000000) throw new HttpErr(400, "Meta " + nome + " inválida");
            lei[k] = n;
          }
          mudou = true;
        }
        if (b.livro !== undefined) {
          const lv = b.livro;
          if (!lv || typeof lv !== "object" || !ID_RE.test(lv.id || "")) throw new HttpErr(400, "Livro inválido");
          if (lv.fim === null) delete lei.livros[lv.id];
          else {
            if (!dataOk(lv.inicio) || !dataOk(lv.fim) || lv.fim < lv.inicio) throw new HttpErr(400, "Datas da meta inválidas (use AAAA-MM-DD; o prazo não pode ser antes do início)");
            if (!env.DB_LEITURA_LIVROS) throw new HttpErr(400, "Configure DB_LEITURA_LIVROS no Worker.");
            await paginaDe(env, lv.id, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS); // só livros da estante
            lei.livros[lv.id] = { inicio: lv.inicio, fim: lv.fim };
          }
          mudou = true;
        }
        if (!mudou) throw new HttpErr(400, "Nada para atualizar");
        const corte = somaDias(hojeBR(), -730); // prazos encerrados há mais de 2 anos saem (mantém a configuração pequena)
        for (const [id, m] of Object.entries(lei.livros)) if (m.fim < corte) delete lei.livros[id];
        const limpa2 = limpaLeitura(lei);
        if (Object.keys(limpa2).length) cfg.leitura = limpa2; else delete cfg.leitura;
        await gravaConfig(env, cfg);
        return json({ ok: true, metas: metasDe(cfg) });
      }
      if (req.method === "POST" && rota === "/api/sessao") {
        const b = await corpo(req), paginas = num(b.paginas), minutos = b.minutos == null || b.minutos === "" ? 0 : num(b.minutos);
        if (!ID_RE.test(b.livro || "")) throw new HttpErr(400, "Livro inválido");
        if (!Number.isFinite(paginas) || paginas <= 0 || paginas > 10000) throw new HttpErr(400, "Páginas deve ser um número maior que zero");
        if (!Number.isFinite(minutos) || minutos < 0 || minutos > 1440) throw new HttpErr(400, "Minutos inválidos");
        if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
        const sessao = await notion(env, "/pages", "POST", {
          parent: { type: "data_source_id", data_source_id: await dsDe(env, env.DB_LEITURA_SESSOES) },
          properties: {
            [PL.sessTitulo]: { title: [{ text: { content: b.data } }] },
            [PL.livro]: { relation: [{ id: b.livro }] },
            [PL.data]: { date: { start: b.data } },
            [PL.paginas]: { number: paginas },
            [PL.minutos]: { number: minutos },
          },
        });
        return json({ ok: true, ...(await ajustaStatus(env, b.livro, sessao.id, paginas)) });
      }
      if (req.method === "POST" && rota === "/api/livro") {
        const b = await corpo(req), paginas = num(b.paginas), titulo = limpa(b.titulo);
        if (!titulo) throw new HttpErr(400, "Informe o título");
        if (!Number.isFinite(paginas) || paginas <= 0 || paginas > 10000) throw new HttpErr(400, "Total de páginas inválido");
        const nova = await notion(env, "/pages", "POST", {
          parent: { type: "data_source_id", data_source_id: await dsDe(env, env.DB_LEITURA_LIVROS) },
          properties: {
            [PL.livroTitulo]: { title: [{ text: { content: titulo } }] },
            [PL.autor]: { rich_text: [{ text: { content: limpa(b.autor) } }] },
            [PL.totalPag]: { number: Math.round(paginas) },
            [PL.status]: { select: { name: "Quero ler" } },
          },
        });
        // capa opcional: se falhar, o livro já foi criado e o aviso volta na resposta
        if (b.imagem) { try { await enviaCapa(env, nova.id, b.imagem); } catch (e) { return json({ ok: true, capaErro: e.message || "Não foi possível enviar a capa" }); } }
        return json({ ok: true });
      }
      if (req.method === "PATCH" && rota === "/api/livro") {
        const b = await corpo(req);
        const props = {};
        if (b.status != null) {
          if (!STATUS_LIVRO.includes(b.status)) throw new HttpErr(400, "Status inválido");
          props[PL.status] = { select: { name: b.status } };
        }
        if (b.nota != null) {
          const n = num(b.nota);
          if (!Number.isFinite(n) || n < 0 || n > 100) throw new HttpErr(400, "Nota inválida");
          props[PL.nota] = { number: n };
        }
        if (!Object.keys(props).length) throw new HttpErr(400, "Nada para atualizar");
        await paginaDe(env, b.id, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS); // só consulta o Notion depois de validar
        await notion(env, `/pages/${b.id}`, "PATCH", { properties: props });
        return json({ ok: true });
      }

      // Capa do livro: GET devolve a imagem (com cache longo; ?v= muda quando a capa muda)
      if (req.method === "GET" && rota === "/api/capa") {
        const p = await paginaDe(env, url.searchParams.get("id"), await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS);
        const u = capaUrl(p); if (!u) throw new HttpErr(404, "Livro sem capa");
        const r = await fetch(u, { signal: AbortSignal.timeout(15000) }), ct = r.headers.get("Content-Type") || "";
        if (!r.ok || !/^image\/(jpeg|png|webp|gif)/.test(ct)) throw new HttpErr(502, "Não foi possível obter a capa");
        return new Response(r.body, { headers: { "Content-Type": ct, "Cache-Control": "private, max-age=2592000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" } });
      }
      // PUT { id, imagem: "data:image/jpeg;base64,..." } envia/troca a capa; imagem: null remove
      if (req.method === "PUT" && rota === "/api/livro/capa") {
        const b = await corpo(req);
        if (!("imagem" in b)) throw new HttpErr(400, "Informe a imagem (ou null para remover)");
        await paginaDe(env, b.id, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS);
        return json({ ok: true, capa: await enviaCapa(env, b.id, b.imagem) });
      }

      // ----- Estudo (site em /estudo) -----
      if (rota.startsWith("/api/estudo") && !(env.DB_ESTUDO_ASSUNTOS && env.DB_ESTUDO_SESSOES))
        throw new HttpErr(400, "Configure DB_ESTUDO_ASSUNTOS e DB_ESTUDO_SESSOES no Worker.");

      if (req.method === "GET" && rota === "/api/estudo") {
        const d = await dadosEstudoCache(env, fresco);
        return json({ hoje: hojeBR(), assuntos: d.a.map(assuntoDe).filter((x) => x.titulo), sessoes: d.s.map(sessEstudoDe).filter((x) => x.data && x.assunto) });
      }
      if (req.method === "POST" && rota === "/api/estudo/assunto") {
        const b = await corpo(req), titulo = limpa(b.titulo), materia = limpa(b.materia, 60);
        if (!titulo) throw new HttpErr(400, "Informe o nome do assunto");
        const props = { [PE.titulo]: { title: [{ text: { content: titulo } }] }, [PE.status]: { select: { name: "A estudar" } }, [PE.revs]: { number: 0 } };
        if (materia) props[PE.materia] = { select: { name: materia.replace(/,/g, " ") } };
        const meta = opcMeta(b.meta), prazo = opcDia(b.prazo, "Prazo");
        if (meta) props[PE.meta] = { number: meta };
        if (prazo) props[PE.prazo] = { date: { start: prazo } };
        const p = await notion(env, "/pages", "POST", { parent: { type: "data_source_id", data_source_id: await dsDe(env, env.DB_ESTUDO_ASSUNTOS) }, properties: props });
        return json({ ok: true, assunto: assuntoDe(p) });
      }
      if (req.method === "PATCH" && rota === "/api/estudo/assunto") {
        const b = await corpo(req), atual = assuntoDe(await assuntoValido(env, b.id)), props = {}, hoje = hojeBR();
        if (b.titulo !== undefined) { const t = limpa(b.titulo); if (!t) throw new HttpErr(400, "Informe o nome do assunto"); props[PE.titulo] = { title: [{ text: { content: t } }] }; }
        if (b.materia !== undefined) { const m = limpa(b.materia, 60).replace(/,/g, " "); props[PE.materia] = { select: m ? { name: m } : null }; }
        if (b.status !== undefined) {
          if (!STATUS_ESTUDO.includes(b.status)) throw new HttpErr(400, "Status inválido");
          props[PE.status] = { select: { name: b.status } };
          if (b.status === "Dominado") props[PE.prox] = { date: null };
        }
        if (b.meta !== undefined) { const m = opcMeta(b.meta); props[PE.meta] = { number: m }; }
        if (b.prazo !== undefined) { const d = opcDia(b.prazo, "Prazo"); props[PE.prazo] = { date: d ? { start: d } : null }; }
        if (b.prox !== undefined) {
          const d = opcDia(b.prox, "Data da revisão"); props[PE.prox] = { date: d ? { start: d } : null };
          if (d) props[PE.intervalo] = { number: Math.max(1, diasEntre(hoje, d)) };                           // data escolhida à mão vira o intervalo atual
        }
        if (b.acao === "agendar") {                                                                         // marca a próxima revisão pelo intervalo
          const iv = atual.intervalo > 0 ? atual.intervalo : INTERVALOS_REV[Math.min(atual.revs, INTERVALOS_REV.length - 1)];
          props[PE.prox] = { date: { start: estSoma(hoje, iv) } }; props[PE.intervalo] = { number: iv };
        }
        if (b.acao === "revisar") {                                                                         // revisão feita hoje (sem tempo): vale a nota, padrão Bom
          const ag = agendaRevisao(atual, hoje, lerNota(b.nota) ?? 3);
          props[PE.revs] = { number: atual.revs + 1 };
          props[PE.prox] = { date: { start: ag.prox } }; props[PE.intervalo] = { number: ag.intervalo }; props[PE.facil] = { number: ag.facil };
          if (atual.status !== "Dominado") props[PE.status] = { select: { name: "Revisando" } };
        }
        if (!Object.keys(props).length) throw new HttpErr(400, "Nada para atualizar");
        const { r, perdeu } = await gravaOpc(props, OPC_ASSUNTO, (pr) => notion(env, `/pages/${atual.id}`, "PATCH", { properties: pr }));
        return json({ ok: true, assunto: assuntoDe(r), ...(perdeu ? { aviso: AVISO_PROPS } : {}) });
      }
      if (req.method === "DELETE" && rota === "/api/estudo/assunto") {
        const p = await assuntoValido(env, url.searchParams.get("id"));
        await notion(env, `/pages/${p.id}`, "PATCH", { archived: true });
        return json({ ok: true });
      }
      if (req.method === "POST" && rota === "/api/estudo/sessao") {
        const b = await corpo(req), minutos = num(b.minutos), tipo = b.tipo || "Estudo";
        if (!TIPOS_ESTUDO.includes(tipo)) throw new HttpErr(400, "Tipo inválido");
        const nota = tipo === "Revisão" ? lerNota(b.nota) : null;
        // revisão avaliada pode ficar sem tempo (0 min); o resto exige 1 a 1440 minutos
        if (!Number.isFinite(minutos) || minutos > 1440 || (minutos <= 0 && !(nota !== null && minutos === 0))) throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
        if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
        const atual = assuntoDe(await assuntoValido(env, b.assunto));
        const sessProps = {
          [PE.sTitulo]: { title: [{ text: { content: atual.titulo.slice(0, 100) } }] },
          [PE.sAssunto]: { relation: [{ id: atual.id }] },
          [PE.sData]: { date: { start: b.data } },
          [PE.sMin]: { number: Math.round(minutos) },
          [PE.sTipo]: { select: { name: tipo } },
        };
        if (nota !== null) sessProps[PE.sNota] = { number: nota };
        const parent = { type: "data_source_id", data_source_id: await dsDe(env, env.DB_ESTUDO_SESSOES) };
        const gs = await gravaOpc(sessProps, OPC_SESSAO, (pr) => notion(env, "/pages", "POST", { parent, properties: pr }));
        // a sessão já está gravada; o ajuste do assunto é um bônus: se falhar, o site só recarrega
        let assunto = null, perdeu = gs.perdeu;
        try {
          const props = {}; let mudou = false;
          if (tipo === "Revisão") {
            const ag = agendaRevisao(atual, b.data, nota ?? 3);
            props[PE.revs] = { number: atual.revs + 1 }; props[PE.prox] = { date: { start: ag.prox } };
            props[PE.intervalo] = { number: ag.intervalo }; props[PE.facil] = { number: ag.facil };
            if (atual.status !== "Dominado") props[PE.status] = { select: { name: "Revisando" } };
            mudou = true;
          } else {
            if (atual.status === "A estudar") { props[PE.status] = { select: { name: "Estudando" } }; mudou = true; }
            if (!atual.prox && atual.revs === 0 && atual.status !== "Dominado") { props[PE.prox] = { date: { start: proxRevisao(b.data, 0) } }; props[PE.intervalo] = { number: 1 }; mudou = true; }
          }
          if (mudou) { const ga = await gravaOpc(props, OPC_ASSUNTO, (pr) => notion(env, `/pages/${atual.id}`, "PATCH", { properties: pr })); assunto = assuntoDe(ga.r); perdeu = perdeu || ga.perdeu; }
        } catch {}
        return json({ ok: true, assunto, ...(perdeu ? { aviso: AVISO_PROPS } : {}) });
      }
      if ((req.method === "PATCH" || req.method === "DELETE") && rota === "/api/estudo/sessao") {
        const p = await paginaDe(env, url.searchParams.get("id"), await dsDe(env, env.DB_ESTUDO_SESSOES), env.DB_ESTUDO_SESSOES);
        if (req.method === "DELETE") { await notion(env, `/pages/${p.id}`, "PATCH", { archived: true }); return json({ ok: true }); }
        const b = await corpo(req), minutos = num(b.minutos);
        if (!Number.isFinite(minutos) || minutos <= 0 || minutos > 1440) throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
        if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
        await notion(env, `/pages/${p.id}`, "PATCH", { properties: { [PE.sMin]: { number: Math.round(minutos) }, [PE.sData]: { date: { start: b.data } } } });
        return json({ ok: true });
      }

      // ----- Tarefas (site em /tarefas) -----
      if (rota.startsWith("/api/tarefas/")) {
        if (!(env.DB_TAREFAS || env.DS_TAREFAS)) throw new HttpErr(400, "Configure DB_TAREFAS no Worker.");
        const sub = rota.slice("/api/tarefas".length);

        // Lê a base inteira
        if (req.method === "GET" && sub === "/dados") return json({ hoje: hojeBR(), tarefas: (await comCache("tarefas", fresco, () => consultaTarefas(env))).map(lerTarefa) });

        // Ajuda a descobrir os nomes reais das colunas: GET /api/tarefas/schema
        if (req.method === "GET" && sub === "/schema") {
          const ds = await notion(env, `/data_sources/${await dsTarefas(env)}`);
          const colunas = {};
          for (const [nome, v] of Object.entries(ds.properties)) {
            const op = (v.select || v.multi_select)?.options?.map((o) => o.name).join(" / ");
            colunas[nome] = v.type + (op ? " [" + op + "]" : "");
          }
          return json({ colunas });
        }

        // Concluir: recorrente => Última conclusão = hoje e Vencimento = hoje + Ciclo; única => Feito
        if (req.method === "POST" && sub === "/concluir") {
          const c = await corpo(req);
          const antes = lerTarefa(await tarefaDe(env, c.id));
          const hoje = hojeBR();
          const novo = antes.ciclo > 0
            ? { ultima: hoje, venc: somaDias(hoje, antes.ciclo), status: "A fazer" }
            : { ultima: hoje, status: "Feito" };
          const pg = await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa(novo) });
          return json({ tarefa: lerTarefa(pg), anterior: { ultima: antes.ultima, venc: antes.venc, status: antes.status } });
        }

        // Desfazer: devolve os valores de antes da conclusão
        if (req.method === "POST" && sub === "/restaurar") {
          const c = await corpo(req);
          const ok = (d) => d === null || dataOk(d);
          if (!STATUS_T.includes(c.status) || !ok(c.ultima) || !ok(c.venc)) throw new HttpErr(400, "Dados inválidos");
          await tarefaDe(env, c.id);
          await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa({ ultima: c.ultima, venc: c.venc, status: c.status }) });
          return json({ ok: true });
        }

        // Criar tarefa
        if (req.method === "POST" && sub === "/criar") {
          const c = await corpo(req);
          const nome = limpa(c.nome);
          if (!nome) throw new HttpErr(400, "Falta o nome da tarefa");
          if (c.prioridade && !PRIORIDADES.includes(c.prioridade)) throw new HttpErr(400, "Prioridade inválida");
          if (c.tipo && (typeof c.tipo !== "string" || c.tipo.length > 40)) throw new HttpErr(400, "Tipo inválido");
          const lista = c.comodos ?? [];
          if (!Array.isArray(lista) || lista.length > 10 || lista.some((x) => typeof x !== "string" || x.length > 40)) throw new HttpErr(400, "Cômodos inválidos");
          const comodos = [...new Set(lista.map((x) => x.replace(/,/g, " ").trim()).filter(Boolean))];
          const ciclo = c.ciclo ? Math.round(Number(c.ciclo)) : null;
          if (ciclo !== null && !(ciclo >= 1 && ciclo <= 3650)) throw new HttpErr(400, "Ciclo inválido");
          if (c.venc && !dataOk(c.venc)) throw new HttpErr(400, "Data inválida");
          if (c.ultima && (!dataOk(c.ultima) || c.ultima > hojeBR())) throw new HttpErr(400, "Última conclusão inválida");
          const pg = await notion(env, "/pages", "POST", {
            parent: { type: "data_source_id", data_source_id: await dsTarefas(env) },
            properties: propsTarefa({ nome, tipo: c.tipo, comodos, prioridade: c.prioridade, ciclo, venc: c.venc || undefined, ultima: c.ultima || undefined, status: "A fazer", meuDia: c.meuDia === true ? hojeBR() : undefined }),
          });
          return json({ tarefa: lerTarefa(pg) });
        }

        // Meu dia: marca com a data de hoje; no dia seguinte a marca deixa de valer sozinha
        if (req.method === "POST" && sub === "/meudia") {
          const c = await corpo(req);
          if (typeof c.incluir !== "boolean") throw new HttpErr(400, "Dados inválidos");
          const antes = lerTarefa(await tarefaDe(env, c.id));
          if (antes.meuDia === undefined) throw new HttpErr(400, 'Crie no Notion a coluna "Meu dia", do tipo Data.');
          const pg = await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa({ meuDia: c.incluir ? hojeBR() : null, ordem: antes.ordem === undefined ? undefined : null }) });
          return json({ tarefa: lerTarefa(pg) });
        }

        // Ordem manual do Meu dia: grava a posição (0, 1, 2…) das tarefas de hoje, na ordem recebida
        if (req.method === "POST" && sub === "/ordemdia") {
          const c = await corpo(req);
          if (!Array.isArray(c.ids) || c.ids.length > 100 || c.ids.some((x) => typeof x !== "string")) throw new HttpErr(400, "Dados inválidos");
          const ids = c.ids.filter((x) => ID_RE.test(x));
          const hoje = hojeBR();
          const todas = (await consultaTarefas(env)).map(lerTarefa);
          if (todas.length && todas.every((t) => t.ordem === undefined)) throw new HttpErr(400, 'Crie no Notion a coluna "Ordem do dia", do tipo Número.');
          const porId = new Map(todas.map((t) => [semTracos(t.id), t]));
          const fila = [];
          ids.forEach((id, i) => { const t = porId.get(semTracos(id)); if (t && t.meuDia === hoje && t.ordem !== i) fila.push([t.id, i]); });
          for (let k = 0; k < fila.length; k += 3) // poucas por vez, por causa do limite de requisições do Notion
            await Promise.all(fila.slice(k, k + 3).map(([id, i]) => notion(env, `/pages/${id}`, "PATCH", { properties: propsTarefa({ ordem: i }) })));
          return json({ ok: true, gravadas: fila.length });
        }

        // Pular: adia uma repetida para a próxima vez, sem registrar conclusão
        if (req.method === "POST" && sub === "/pular") {
          const c = await corpo(req);
          const antes = lerTarefa(await tarefaDe(env, c.id));
          if (!(antes.ciclo > 0)) throw new HttpErr(400, "Só dá para pular tarefas que se repetem");
          const hoje = hojeBR();
          // atrasada ou de hoje: conta a partir de hoje; futura: pula a ocorrência marcada
          const base = antes.venc && antes.venc > hoje ? antes.venc : hoje;
          const novo = { venc: somaDias(base, antes.ciclo), status: "A fazer", meuDia: antes.meuDia === undefined ? undefined : null };
          const pg = await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa(novo) });
          return json({ tarefa: lerTarefa(pg) });
        }

        // Editar: só mexe nos campos enviados (vazio limpa tipo, prioridade, ciclo e datas)
        if (req.method === "POST" && sub === "/editar") {
          const c = await corpo(req);
          await tarefaDe(env, c.id);
          const novo = {};
          if (c.nome !== undefined) { const nome = limpa(c.nome); if (!nome) throw new HttpErr(400, "Falta o nome da tarefa"); novo.nome = nome; }
          if (c.tipo !== undefined) { if (typeof c.tipo !== "string" || c.tipo.length > 40) throw new HttpErr(400, "Tipo inválido"); novo.tipo = c.tipo.trim(); }
          if (c.prioridade !== undefined) { if (c.prioridade && !PRIORIDADES.includes(c.prioridade)) throw new HttpErr(400, "Prioridade inválida"); novo.prioridade = c.prioridade || ""; }
          if (c.comodos !== undefined) {
            if (!Array.isArray(c.comodos) || c.comodos.length > 10 || c.comodos.some((x) => typeof x !== "string" || x.length > 40)) throw new HttpErr(400, "Cômodos inválidos");
            novo.comodos = [...new Set(c.comodos.map((x) => x.replace(/,/g, " ").trim()).filter(Boolean))];
          }
          if (c.ciclo !== undefined) {
            if (c.ciclo === null || c.ciclo === "") novo.ciclo = null;
            else { const n = Math.round(Number(c.ciclo)); if (!(n >= 1 && n <= 3650)) throw new HttpErr(400, "Ciclo inválido"); novo.ciclo = n; }
          }
          for (const k of ["venc", "ultima"]) {
            if (c[k] === undefined) continue;
            if (c[k] === null || c[k] === "") novo[k] = null;
            else if (!dataOk(c[k])) throw new HttpErr(400, "Data inválida");
            else novo[k] = c[k];
          }
          if (c.status !== undefined) { if (!STATUS_T.includes(c.status)) throw new HttpErr(400, "Status inválido"); novo.status = c.status; }
          if (!Object.keys(novo).length) throw new HttpErr(400, "Nada para atualizar");
          const pg = await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa(novo) });
          return json({ tarefa: lerTarefa(pg) });
        }

        // Excluir: arquiva a página (dá para restaurar pela lixeira do Notion)
        if (req.method === "POST" && sub === "/excluir") {
          const c = await corpo(req);
          await tarefaDe(env, c.id);
          await notion(env, `/pages/${c.id}`, "PATCH", { archived: true });
          return json({ ok: true });
        }

        throw new HttpErr(404, "Rota não encontrada");
      }
if ((req.method === "PATCH" || req.method === "DELETE") && rota === "/api/sessao") {
  const p = await paginaDe(env, url.searchParams.get("id"), await dsDe(env, env.DB_LEITURA_SESSOES), env.DB_LEITURA_SESSOES);
  if (req.method === "DELETE") {
    await notion(env, `/pages/${p.id}`, "PATCH", { archived: true });
    return json({ ok: true });
  }
  const b = await corpo(req), paginas = num(b.paginas), minutos = b.minutos == null || b.minutos === "" ? 0 : num(b.minutos);
  if (!ID_RE.test(b.livro || "")) throw new HttpErr(400, "Livro inválido");
  if (!Number.isFinite(paginas) || paginas <= 0 || paginas > 10000) throw new HttpErr(400, "Páginas deve ser um número maior que zero");
  if (!Number.isFinite(minutos) || minutos < 0 || minutos > 1440) throw new HttpErr(400, "Minutos inválidos");
  if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
  await notion(env, `/pages/${p.id}`, "PATCH", { properties: {
    [PL.sessTitulo]: { title: [{ text: { content: b.data } }] },
    [PL.livro]: { relation: [{ id: b.livro }] },
    [PL.data]: { date: { start: b.data } },
    [PL.paginas]: { number: paginas },
    [PL.minutos]: { number: minutos },
  } });
  return json({ ok: true, ...(await ajustaStatus(env, b.livro, p.id, paginas)) });
}

      // Lê as configurações (metas, folgas): GET /api/config
      if (req.method === "GET" && rota === "/api/config") return json({ config: await lerConfig(env) });

      // Salva as configurações: PUT /api/config
      // O site de tempo não conhece as metas de leitura (nem a meta diária de páginas): o que já está salvo é mantido.
      if (req.method === "PUT" && rota === "/api/config") {
        const b = await corpo(req), novo = limpaConfig(b);
        const atual = await lerConfig(env);
        if (atual) {
          if (b.pag === undefined && Number.isInteger(atual.pag) && atual.pag >= 1 && atual.pag <= 10000) novo.pag = atual.pag;
          if (b.leitura === undefined) { const l = limpaLeitura(atual.leitura, false); if (Object.keys(l).length) novo.leitura = l; }
        }
        await gravaConfig(env, novo);
        return json({ ok: true });
      }

      // Ajuda a descobrir os nomes reais das colunas: GET /api/schema
      if (req.method === "GET" && rota === "/api/schema") {
        const db = await notion(env, `/data_sources/${await dsId(env)}`);
        const colunas = {};
        for (const [nome, v] of Object.entries(db.properties)) {
          colunas[nome] = v.type + (v.select ? " [" + v.select.options.map((o) => o.name).join(" / ") + "]" : "");
        }
        return json({ colunas });
      }

      return json({ erro: "Rota não encontrada" }, 404);
    } catch (e) {
      const status = e instanceof HttpErr ? e.status : 500;
      return json({ erro: e.name === "TimeoutError" ? "O Notion demorou demais para responder" : e.message }, status);
    } finally {
      if (grava) limpaCache(); // descarta o que possa ter sido lido enquanto a gravação acontecia
    }
  },
};
