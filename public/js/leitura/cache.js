// Cache local (só vale para o mesmo dia) e fila de mudanças de status que o servidor ainda não aceitou.
import { CACHE, PEND } from "./config.js";
import { D, S } from "./estado.js";
import { hojeBR } from "../lib/datas.js";
import { criarCacheLocal } from "../lib/cache-local.js";
import { ls } from "../lib/ls.js";

const cache = criarCacheLocal({
  chave: CACHE,
  valido: (c) => !!c && c.hoje === hojeBR() && Array.isArray(c.livros) && Array.isArray(c.sessoes) && c.metas,
  deveSalvar: () => S.logado && S.temDados,
  construir: () => {
    const sessoes = D.sessoes.filter((s) => !String(s.id).startsWith("tmp:"));
    return { ...D, sessoes };
  },
});

export const lerCache = cache.ler;
export const salvaCache = cache.salvar;
export const limpaCache = cache.limpar;

// Mudanças de status de livro que o servidor não conseguiu fazer (ficam na fila até dar certo)
export const filaPend = () => ls.get(PEND, {});
const gravaFila = (f) => ls.set(PEND, f);
export const guardaPendente = (id, status) => gravaFila({ ...filaPend(), [id]: status });
export const tiraPendente = (id) => { const f = filaPend(); delete f[id]; gravaFila(f); };
