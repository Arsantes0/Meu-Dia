// Cache local (só vale para o mesmo dia).
import { CACHE } from "./config.js";
import { D, S } from "./estado.js";
import { hojeBR } from "../lib/datas.js";
import { criarCacheLocal } from "../lib/cache-local.js";

const cache = criarCacheLocal({
  chave: CACHE,
  valido: (c) => !!c && c.hoje === hojeBR() && Array.isArray(c.tarefas),
  deveSalvar: () => S.logado && S.temDados,
  construir: () => ({
    hoje: D.hoje,
    // tarefa nova sem confirmação do Notion não é guardada
    tarefas: D.tarefas.filter((t) => !String(t.id).startsWith("tmp:")).map(({ pend, ...t }) => t),
  }),
});

export const lerCache = cache.ler;
export const salvaCache = cache.salvar;
export const limpaCache = cache.limpar;
