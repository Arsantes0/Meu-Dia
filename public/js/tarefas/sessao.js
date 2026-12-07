// Entrada e saída da conta.
import { reiniciaDia } from "./abas/dia.js";
import { reiniciaManut } from "./abas/manutencao.js";
import { limpaCache } from "./cache.js";
import { D, S, anterior } from "./estado.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { criarSessao } from "../lib/sessaoApp.js";

const sessao = criarSessao({
  D, S, limpaCache, carregar,
  preparar() {
    reiniciaDia(); reiniciaManut();
    S.editId = null; S.formAtual = null; anterior.clear();
    Object.assign(D, { hoje: hojeBR(), tarefas: [] });
  },
});
export const mostrarLogin = sessao.mostrarLogin;
export const sair = sessao.sair;
