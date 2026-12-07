// Deduplicação de operações por chave de idempotência (X-Idempotencia-Key).
// O cliente (js/lib/api.js + js/lib/fila-sync.js) manda a MESMA chave quando tenta
// de novo uma gravação que pode ter sido perdida na rede. Aqui o Worker guarda a
// primeira resposta daquela chave e a devolve nas tentativas seguintes — assim um
// retry nunca duplica conclusões, registros ou edições.
// Guardamos no Workers KV (RATE_KV, reaproveitado) com TTL de 24h; sem binding,
// cai numa memória LRU bem pequena (suficiente para os testes locais).
import { HEADERS_BASE } from "./util.js";

const TTL_SEG = 86400;          // 24 horas de validade da resposta memorizada
const MAX_CORPO = 4096;         // só memoriza respostas JSON pequenas
const MAX_MEMORIA = 200;        // fallback em memória: nº máximo de chaves

/** @typedef {{rota:string,status:number,body:string}} Vista */

const memoria = new Map(); // inserção ordenada = ordem de chegada

function lerMemoria(idemKey) {
  const v = memoria.get(idemKey);
  if (!v) return null;
  if (Date.now() > v.expiraEm) { memoria.delete(idemKey); return null; }
  return v.valor;
}

function salvarMemoria(idemKey, valor) {
  if (memoria.size >= MAX_MEMORIA) {
    // elimina o mais antigo (primeira chave inserida)
    const primeiro = memoria.keys().next();
    if (!primeiro.done) memoria.delete(primeiro.value);
  }
  memoria.set(idemKey, { valor, expiraEm: Date.now() + TTL_SEG * 1000 });
}

/** Procura uma resposta já registrada para esta chave/rota. */
export async function lerVista(env, idemKey, rota) {
  if (!idemKey) return null;
  const bruto = env.RATE_KV ? await env.RATE_KV.get("idem:" + idemKey, "text").catch(() => null) : null;
  const visto = bruto ? JSON.parse(bruto) : null;
  const candidato = visto || memoria.get(idemKey)?.valor || null;
  if (!candidato || candidato.rota !== rota) return null;
  return candidato;
}

/** Memoriza a resposta final de uma gravação (apenas rotas iguais poderão reutilizá-la). */
export async function guardarVista(env, idemKey, rota, resposta) {
  if (!idemKey) return;
  let texto = "";
  try {
    texto = await resposta.clone().text();
  } catch {
    return;
  }
  if (texto.length > MAX_CORPO) return;
  const registro = { rota, status: resposta.status, body: texto };
  if (env.RATE_KV) {
    await env.RATE_KV.put("idem:" + idemKey, JSON.stringify(registro), { expirationTtl: TTL_SEG }).catch(() => {});
  } else {
    salvarMemoria(idemKey, registro);
  }
}

/** Monta uma Response igual à originalmente memorizada. */
export function respostaDaVista(visto) {
  return new Response(visto.body, {
    status: visto.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...HEADERS_BASE },
  });
}
