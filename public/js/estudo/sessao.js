// Entrada e saída da conta.
import { carregaMeta } from "./acoes.js";
import { limpaCache } from "./cache.js";
import { D, S } from "./estado.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { criarSessao } from "../lib/sessaoApp.js";

const sessao = criarSessao({
  D, S, limpaCache, carregar,
  ui: { novo: false, estima: false },
  preparar() {
    S.editId = null;
    Object.assign(D, { hoje: hojeBR(), assuntos: [], sessoes: [] });
  },
  aposEntrada() { carregaMeta(); },
});
export const mostrarLogin = sessao.mostrarLogin;
export const sair = sessao.sair;
