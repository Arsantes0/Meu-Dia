// Entrada, saída e início da página.
import { montarAjustes } from "./ajustes.js";
import { msg } from "./aviso.js";
import { CATS } from "./config.js";
import { cronUI } from "./cronometro.js";
import { hojeStr } from "./datas.js";
import { S, renderizar } from "./estado.js";
import { ls } from "../lib/ls.js";
import { mostrarAba } from "./navegacao.js";
import { carregar } from "./sync.js";
import { $ } from "../lib/dom.js";
import { postarSenha, postarSair } from "../lib/login.js";

export function mostrarLogin(m) { msg(m); $("cfg").hidden = false; $("app").hidden = true; }
export async function salvarSenha() {
  const s = $("senha").value; if (!s) return;
  const btn = $("btn-login"); btn.disabled = true;
  const r = await postarSenha(s);
  if (r.ok) { $("senha").value = ""; ls.set("tempo_logado", true); $("msg").textContent = ""; iniciar(); }
  else mostrarLogin(r.erro);
  btn.disabled = false;
}
export async function sair() {
  await postarSair();
  ls.set("tempo_logado", false); ls.set("tempo_cache", []); ls.set("leitura_cache", { livros: [], sessoes: [] }); ls.set("tempo_status_pend", {});
  ls.del("tarefas_cache"); ls.del("leitura_pag_cache");
  S.registros = []; S.leitura = { livros: [], sessoes: [] };
  mostrarLogin("");
}

export function iniciar() {
  if (!ls.get("tempo_logado", false)) return mostrarLogin("");
  $("cfg").hidden = true; $("app").hidden = false;
  $("f-cat").innerHTML = CATS.map((c) => `<option>${c}</option>`).join("");
  const ultCat = ls.get("tempo_ultcat", CATS[0]);
  if (CATS.includes(ultCat)) $("f-cat").value = ultCat;
  $("f-data").value = hojeStr();
  $("heat-cat").innerHTML = `<option value="tot">Total (Estudo + Leitura + Atividade)</option>` + CATS.map((c) => `<option>${c}</option>`).join("");
  mostrarAba();
  montarAjustes();
  $("c-cat").innerHTML = CATS.map((c) => `<option>${c}</option>`).join("");
  if (CATS.includes(ultCat)) $("c-cat").value = ultCat;
  cronUI();
  renderizar();     // mostra o cache na hora
  carregar();   // depois atualiza pelo Notion
}
