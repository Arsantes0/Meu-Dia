// Carregamento dos dados e controle das gravações em andamento.
import { salvaCache } from "./cache.js";
import { R, ULT } from "./config.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { criaApi } from "../lib/api.js";
import { $ } from "../lib/dom.js";
import { erroAtual, mostrarErro } from "../lib/erro.js";

const api = criaApi({ chaveUltimaGravacao: ULT, aoSessaoExpirada: (msg) => hooks.login(msg) });
const { gravouHaPouco } = api;
// GET sem corpo; com corpo, POST
export const chamar = (caminho, corpo) => api.chamar(caminho, corpo, corpo ? "POST" : "GET");
// Atualiza em segundo plano. Respostas que cruzam com uma gravação são descartadas e pedidas de novo.
export async function carregar(forcar) {
  const marca = S.versao;
  try {
    const novo = await chamar(R + "/dados" + (forcar === true || gravouHaPouco() ? "?fresco=1" : ""));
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
export function falhaGravacao(oQue, e) {
  if (e.login) return;
  S.recarregar = true; // confere no servidor se chegou a gravar
  mostrarErro(`Não foi possível ${oQue}: ${e.message}. A tela foi restaurada; confira antes de tentar de novo.`);
}
window.addEventListener("beforeunload", (e) => { if (S.pendentes) { e.preventDefault(); e.returnValue = ""; } });
