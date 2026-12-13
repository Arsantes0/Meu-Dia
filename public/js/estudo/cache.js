// Cache local (só vale para o mesmo dia).
import { CACHE } from "./config.js";
import { D, S } from "./estado.js";
import { hojeBR } from "../lib/datas.js";
import { criarCacheLocal } from "../lib/cache-local.js";

const cache = criarCacheLocal({
  chave: CACHE,
  valido: (c) => !!c && c.hoje === hojeBR() && Array.isArray(c.assuntos) && Array.isArray(c.sessoes),
  deveSalvar: () => S.logado && S.temDados,
  construir: () => ({ ...D, sessoes: D.sessoes.filter((s) => !String(s.id).startsWith("tmp:")) }),
});

export const lerCache = cache.ler;
export const salvaCache = cache.salvar;
export const limpaCache = cache.limpar;
