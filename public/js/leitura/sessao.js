// Entrada e saída da conta.
import { limpaCache } from "./cache.js";
import { PEND } from "./config.js";
import { D, S } from "./estado.js";
import { carregar } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { encerrarSessao, mostrarFormLogin, tentarEntrar } from "../lib/login.js";

export function mostrarLogin(msg) {
  S.logado = false; S.temDados = false; S.editLivro = null; S.formAtual = null; S.formMetas = null;
  Object.assign(D, { hoje: hojeBR(), livros: [], sessoes: [], metas: { dia: 20, mes: null, ano: null, livros: {} }, minPorPagina: 2 });
  limpaCache();
  $("resumo").textContent = "";
  $("novo").reset(); $("novo").hidden = true; $("estima").hidden = true;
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
  try { localStorage.removeItem(PEND); } catch {}
  mostrarLogin("");
  mostrarErro(null);
}
