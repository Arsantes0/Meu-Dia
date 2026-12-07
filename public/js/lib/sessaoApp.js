// Entrada e saída da conta — núcleo compartilhado entre Tarefas, Leitura e Estudo.
// A página injeta o reset do seu próprio estado; aqui fica apenas o esqueleto comum.
import { $, h } from "./dom.js";
import { mostrarErro } from "./erro.js";
import { encerrarSessao, mostrarFormLogin, tentarEntrar } from "./login.js";

export function criarSessao(o) {
  const { D, S, limpaCache, carregar } = o;
  const ui = Object.assign({ resumo: "resumo", novo: true, estima: false }, o.ui || {});

  function mostrarLogin(msg) {
    if (o.preparar) o.preparar({ D, S });
    S.logado = false; S.temDados = false;
    limpaCache();
    const r = $(ui.resumo); if (r) r.textContent = "";
    if (ui.novo) { const n = $("novo"); if (n) { n.reset(); n.hidden = true; } }
    if (ui.estima) { const e = $(ui.estima); if (e) e.hidden = true; }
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
    if (o.aposEntrada) o.aposEntrada();
  }
  async function sair() {
    await encerrarSessao();
    if (o.sairExtra) o.sairExtra();
    mostrarLogin("");
    mostrarErro(null);
  }
  return { mostrarLogin, sair };
}
