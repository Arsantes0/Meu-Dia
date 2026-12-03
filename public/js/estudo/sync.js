// Carregamento dos dados e controle das gravações em andamento.
import { salvaCache } from "./cache.js";
import { R, ULT } from "./config.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { criaApi } from "../lib/api.js";
import { $ } from "../lib/dom.js";
import { erroAtual, mostrarErro } from "../lib/erro.js";

export const { chamar, marcaGravacao, gravouHaPouco } = criaApi({ chaveUltimaGravacao: ULT, aoSessaoExpirada: (msg) => hooks.login(msg) });

export async function carregar(forcar) {
  const marca = S.versao;
  try {
    const novo = await chamar(R + (forcar === true || gravouHaPouco() ? "?fresco=1" : ""));
    if (!S.logado) return;
    if (S.pendentes) { S.recarregar = true; return; }
    if (marca !== S.versao) return carregar(forcar);
    Object.assign(D, novo); S.temDados = true; salvaCache();
    if (erroAtual() === S.msgCarga) mostrarErro(null);
    renderizar();
  } catch (e) {
    if (e.login) return;
    S.msgCarga = S.temDados ? "Mostrando dados salvos neste aparelho. (" + e.message + ")" : e.message;
    mostrarErro(S.msgCarga);
    if (!S.temDados) $("app").replaceChildren();
  }
}
export function inicioGravacao() { S.pendentes++; S.versao++; mostrarErro(null); }
export function fimGravacao() {
  S.pendentes--; S.versao++;
  salvaCache(); renderizar();
  if (!S.pendentes && S.recarregar && S.logado) { S.recarregar = false; carregar(true); }
}
window.addEventListener("beforeunload", (e) => { if (S.pendentes) { e.preventDefault(); e.returnValue = ""; } });
// executa uma gravação com o controle de pendências; devolve true se deu certo
export async function op(fn) {
  inicioGravacao();
  try { await fn(); return true; }
  catch (e) { if (!e.login) { S.recarregar = true; mostrarErro(e); } return false; }
  finally { fimGravacao(); }
}
export const trocaAssunto = (a) => { if (a) D.assuntos = D.assuntos.map((x) => (x.id === a.id ? a : x)); };
