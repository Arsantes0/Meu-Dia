// Estado da página do Pedal. Os módulos importam este objeto e o alteram por propriedade.
export const D = {
  hoje: "",                                  // data de hoje (do servidor)
  saidas: [],                                // registros de pedal (dos últimos ~400 dias)
  meta: (() => { try { return JSON.parse(localStorage.getItem("pedal_meta")) || {}; } catch { return {}; } })(), // metas próprias legadas (opcional)
  metaRef: null,           // referência semanal espelhada da página Tempo ({modo, minSemana|vezes/minPorVez})
  metaRefCarregado: false, // true depois da primeira tentativa de leitura
};
// O GET /api/pedal devolve { hoje, saidas, meta } e o sincronizador faz Object.assign(D, ...)

export const S = {
  aba: "hoje",
  logado: true, temDados: false, pendentes: 0, versao: 0, recarregar: false, seqTmp: 0, msgCarga: "",
  editId: null,                              // saída em edição
  metaPending: false,                        // opção "meta exclusiva em km" marcada e ainda não salva
  janAn: 30,                                 // janela de análise
  buscarSaida: "",                           // busca textual nas saídas recentes (aba Hoje)
  celebrarSemana: null,                      // { titulo, detalhe }: faixa comemorativa quando a semana bate a meta
};

// Ganchos preenchidos pelo main.js (evitam imports circulares entre a tela e as ações)
export const hooks = { render: () => {}, login: () => {} };
export const renderizar = () => hooks.render();

// ----- Área ao vivo: anúncios acessíveis para leitores de tela (criada uma vez). -----
let _areaViva = null;
function areaViva() {
  if (_areaViva && _areaViva.isConnected) return _areaViva;
  const el = document.createElement("span");
  el.setAttribute("aria-live", "polite");
  el.setAttribute("role", "status");
  Object.assign(el.style, { position: "fixed", left: "-9999px", top: "auto", width: "1px", height: "1px", overflow: "hidden" });
  document.body.appendChild(el);
  _areaViva = el;
  return el;
}
export const anunciar = (txt, ms = 2400) => {
  const el = areaViva();
  el.textContent = "";
  setTimeout(() => { el.textContent = txt; }, 30);
  setTimeout(() => { el.textContent = ""; }, ms);
};
export const anunciarAcao = (txt, detalhe) => anunciar(detalhe ? `${txt} ${detalhe}` : txt);
