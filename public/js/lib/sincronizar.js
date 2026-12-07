// Núcleo compartilhado de carregamento e gravação (Tarefas, Leitura e Estudo).
// Cada página injeta seu estado (D, S), seus caches e o endpoint; recebe as funções usuais de volta.
import { criaApi } from "./api.js";
import { $ } from "./dom.js";
import { erroAtual, mostrarErro } from "./erro.js";

export function criaSincronizador(o) {
  const { R, ULT, D, S, hooks, salvaCache, renderizar, onCarregado = null } = o;
  const endpoint = o.url || R;
  const api = criaApi({ chaveUltimaGravacao: ULT, aoSessaoExpirada: (msg) => hooks.login(msg) });
  const { chamar, marcaGravacao, gravouHaPouco } = api;

  // Atualiza em segundo plano. Respostas que cruzam com uma gravação são descartadas e pedidas de novo.
  async function carregar(forcar) {
    const marca = S.versao;
    try {
      const novo = await chamar(endpoint + (forcar === true || gravouHaPouco() ? "?fresco=1" : ""));
      if (!S.logado) return;
      if (S.pendentes) { S.recarregar = true; return; }
      if (marca !== S.versao) return carregar(forcar);
      Object.assign(D, novo); S.temDados = true; salvaCache();
      if (erroAtual() === S.msgCarga) mostrarErro(null);
      renderizar();
      if (onCarregado) onCarregado(novo);
    } catch (e) {
      if (e.login) return;
      S.msgCarga = S.temDados ? "Mostrando dados salvos neste aparelho. (" + e.message + ")" : e.message;
      mostrarErro(S.msgCarga);
      if (!S.temDados) $("app").replaceChildren();
    }
  }
  function inicioGravacao() { S.pendentes++; S.versao++; mostrarErro(null); }
  function fimGravacao() {
    S.pendentes--; S.versao++;
    salvaCache(); renderizar();
    if (!S.pendentes && S.recarregar && S.logado) { S.recarregar = false; carregar(true); }
  }
  function falhaGravacao(oQue, e) {
    if (e.login) return;
    S.recarregar = true; // confere no servidor se chegou a gravar
    mostrarErro(`Não foi possível ${oQue}: ${e.message}. A tela foi restaurada; confira antes de tentar de novo.`);
  }
  // Executa uma gravação com o controle de pendências; devolve true se deu certo.
  async function op(fn) {
    inicioGravacao();
    try { await fn(); return true; }
    catch (e) { if (!e.login) { S.recarregar = true; mostrarErro(e); } return false; }
    finally { fimGravacao(); }
  }
  const trocaAssunto = (a) => { if (a) D.assuntos = D.assuntos.map((x) => (x.id === a.id ? a : x)); };

  window.addEventListener("beforeunload", (e) => { if (S.pendentes) { e.preventDefault(); e.returnValue = ""; } });

  return { chamar, marcaGravacao, gravouHaPouco, carregar, inicioGravacao, fimGravacao, falhaGravacao, op, trocaAssunto };
}
