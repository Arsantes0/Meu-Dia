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
};

// Ganchos preenchidos pelo main.js (evitam imports circulares entre a tela e as ações)
export const hooks = { render: () => {}, login: () => {} };
export const renderizar = () => hooks.render();
