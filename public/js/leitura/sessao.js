// Entrada e saída da conta.
import { limpaCache } from "./cache.js";
import { PEND } from "./config.js";
import { D, S } from "./estado.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { criarSessao } from "../lib/sessaoApp.js";
import { ls } from "../lib/ls.js";

const sessao = criarSessao({
  D, S, limpaCache, carregar,
  ui: { novo: true, estima: true },
  preparar() {
    S.editLivro = null; S.editDados = false; S.formAtual = null; S.formMetas = null;
    Object.assign(D, { hoje: hojeBR(), livros: [], sessoes: [], metas: { dia: 20, mes: null, ano: null, livros: {} }, minPorPagina: 2 });
  },
  sairExtra() { ls.del(PEND); },
});
export const mostrarLogin = sessao.mostrarLogin;
export const sair = sessao.sair;
