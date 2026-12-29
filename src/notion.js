// Cliente da API do Notion: chamadas com repetição, data sources, cache curto de leituras e validação de páginas.
import { HttpErr, ID_RE, espera, semTracos } from "./util.js";

export const NV = "2025-09-03";

// Chamada ao Notion com tempo limite e repetição segura (429 sempre; 5xx só em leituras/consultas)
export async function notion(env, path, method = "GET", body, tent = 0) {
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

export async function dsDe(env, db) {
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

export const dsId = (env) => dsDe(env, env.DB_TEMPO);

// Cache curto das leituras pesadas, na memória da instância. Qualquer gravação feita por esta instância o esvazia;
// o site pede ?fresco=1 logo depois de gravar, porque a gravação pode ter passado por outra instância.
const CACHE_MS = 20000;

const cacheLeitura = new Map();

export const limpaCache = () => cacheLeitura.clear();

// Áreas de cache afetadas por cada rota de gravação (sem correspondência => limpeza total, conservador).
export function areasDaRota(rota) {
  if (rota.startsWith("/api/registro")) return ["reg"];          // lista de registros do Tempo ("reg:*")
  if (rota.startsWith("/api/leitura")) return ["leitura"];
  if (rota.startsWith("/api/pedal")) return ["pedal"];
  if (rota.startsWith("/api/tarefas")) return ["tarefas"];
  if (rota.startsWith("/api/estudo")) return ["estudo", "reg"];  // a sessão espelha um registro no Tempo
  return null;                                                  // config e demais rotas: limpa tudo (seguro)
}

export function limpaPorRota(rota) {
  const areas = areasDaRota(rota);
  if (!areas) return limpaCache();
  const temArea = (chave, a) => (a === "reg" ? chave.startsWith("reg:") : chave.startsWith(a));
  for (const [k] of cacheLeitura) if (areas.some((a) => temArea(k, a))) cacheLeitura.delete(k);
}

export function comCache(chaveC, fresco, busca) {
  const c = cacheLeitura.get(chaveC);
  if (!fresco && c && Date.now() - c.t < CACHE_MS) return c.p;
  const p = busca();
  if (cacheLeitura.size > 20) cacheLeitura.clear();
  cacheLeitura.set(chaveC, { t: Date.now(), p });
  p.catch(() => { if (cacheLeitura.get(chaveC)?.p === p) cacheLeitura.delete(chaveC); }); // erro não fica em cache
  return p;
}

// Garante que o id é de uma página da base esperada (e nunca a linha "__config__")
export async function paginaDe(env, id, dsEsperado, dbEsperado) {
  if (!ID_RE.test(id || "")) throw new HttpErr(400, "ID inválido");
  const p = await notion(env, `/pages/${id}`);
  const par = p.parent || {};
  const ok = par.data_source_id ? semTracos(par.data_source_id) === semTracos(dsEsperado)
    : par.database_id ? semTracos(par.database_id) === semTracos(dbEsperado) : false;
  if (!ok || p.archived || p.in_trash) throw new HttpErr(404, "Registro não encontrado");
  return p;
}

export async function consultaDb(env, db, filter) {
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
