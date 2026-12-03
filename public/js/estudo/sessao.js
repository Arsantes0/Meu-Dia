// Entrada e saída da conta.
import { carregaMeta } from "./acoes.js";
import { limpaCache } from "./cache.js";
import { D, S } from "./estado.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { encerrarSessao, mostrarFormLogin, tentarEntrar } from "../lib/login.js";

export function mostrarLogin(msg) {
  S.logado = false; S.temDados = false; S.editId = null;
  Object.assign(D, { hoje: hojeBR(), assuntos: [], sessoes: [] });
  limpaCache();
  $("resumo").textContent = "";
  mostrarErro(msg);
  mostrarFormLogin(entrar);
}
async function entrar(ev) {
  const res = await tentarEntrar(ev);
  if (!res) return;
  if (!res.ok) return mostrarLogin(res.erro);
  S.logado = true; mostrarErro(null);
  $("app").replaceChildren(h("p", { class: "vazio" }, "Carregando…"));
  carregar(); carregaMeta();
}
export async function sair() {
  await encerrarSessao();
  mostrarLogin("");
  mostrarErro(null);
}
