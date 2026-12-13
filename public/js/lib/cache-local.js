// Fábrica de cache local — mecânica única para todas as páginas: JSON no localStorage,
// válido só para o mesmo dia e ignorado quando a sessão foi encerrada neste aparelho.
import { ls } from "./ls.js";

/**
 * @param {object} o
 * @param {string} o.chave           chave no localStorage
 * @param {(c: any) => boolean} o.valido        confere a estrutura do cache lido
 * @param {() => boolean} o.deveSalvar          gate de salvamento (sessão ativa e dados prontos)
 * @param {() => any} o.construir               monta o objeto a guardar
 */
export function criarCacheLocal(o) {
  return {
    ler: () => {
      if (localStorage.getItem("tempo_logado") === "false") return null;
      const c = ls.get(o.chave, null);
      return o.valido(c) ? c : null;
    },
    salvar: () => {
      if (o.deveSalvar && !o.deveSalvar()) return;
      ls.set(o.chave, o.construir());
    },
    limpar: () => ls.del(o.chave),
  };
}
