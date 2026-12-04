// Carregamento dos dados e controle das gravações em andamento.
import { filaPend, salvaCache, tiraPendente } from "./cache.js";
import { R, ULT } from "./config.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { criaApi } from "../lib/api.js";
import { $ } from "../lib/dom.js";
import { erroAtual, mostrarErro } from "../lib/erro.js";

export const { chamar, marcaGravacao, gravouHaPouco } = criaApi({ chaveUltimaGravacao: ULT, aoSessaoExpirada: (msg) => hooks.login(msg) });
// Atualiza em segundo plano. Respostas que cruzam com uma gravação são descartadas e pedidas de novo.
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
    reenviaStatus();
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

// Refaz mudanças de status que ficaram pendentes (o servidor ajusta o status ao registrar leitura)
async function reenviaStatus() {
  if (S.reenviando) return;
  const fila = Object.entries(filaPend());
  if (!fila.length) return;
  S.reenviando = true;
  let mudou = false;
  for (const [id, status] of fila) {
    try { await chamar("/api/livro", { id, status }, "PATCH"); tiraPendente(id); mudou = true; }
    catch (e) { if (e.message === "Registro não encontrado") tiraPendente(id); if (e.login) break; }
  }
  S.reenviando = false;
  if (mudou && S.logado) carregar(true);
}
