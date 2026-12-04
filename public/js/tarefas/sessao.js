// Entrada e saída da conta.
import { reiniciaDia } from "./abas/dia.js";
import { reiniciaManut } from "./abas/manutencao.js";
import { limpaCache } from "./cache.js";
import { D, S, anterior } from "./estado.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { encerrarSessao, mostrarFormLogin, tentarEntrar } from "../lib/login.js";

export function mostrarLogin(msg) {
  reiniciaDia(); reiniciaManut();
  S.logado = false; S.temDados = false; S.editId = null; S.formAtual = null; anterior.clear();
  Object.assign(D, { hoje: hojeBR(), tarefas: [] });
  limpaCache();
  $("resumo").textContent = "";
  $("novo").reset(); $("novo").hidden = true;
  mostrarErro(msg);
  mostrarFormLogin(entrar);
}
async function entrar(ev) {
  const res = await tentarEntrar(ev);
  if (!res) return;
  if (!res.ok) return mostrarLogin(res.erro);
  S.logado = true; mostrarErro(null);
  $("app").replaceChildren(h("p", { class: "vazio" }, "Carregando…"));
  carregar();
}
export async function sair() {
  await encerrarSessao();
  mostrarLogin("");
  mostrarErro(null);
}
