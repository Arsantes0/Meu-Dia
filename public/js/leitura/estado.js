// Estado da página. Os módulos importam estes objetos e os alteram por propriedade (D.x = ..., S.x = ...).
export const D = { hoje: "", livros: [], sessoes: [], metas: { dia: 20, mes: null, ano: null, livros: {} }, minPorPagina: 2 };   // dados vindos do servidor
export const S = {                                          // estado da tela e do carregamento
  aba: "metas", statusFiltro: "Todos", janAnalise: 30,
  editLivro: null, formAtual: null,   // o formulário de meta do livro é reaproveitado entre redesenhos
  formMetas: null,                    // idem para o formulário das metas gerais
  formLivro: null,                    // idem para o formulário de novo livro
  modo: "pag",                        // como informar o ponto em que parou: "pag" ou "pct"
  registroAberto: false,              // formulário "+ Registrar leitura" aberto (abas Livros/Análises)
  editSessao: null, formSess: null,   // registro de leitura em edição
  logado: true, temDados: false, pendentes: 0, versao: 0, recarregar: false, seqTmp: 0, msgCarga: "", reenviando: false,
};
// Ganchos preenchidos pelo main.js (evitam imports circulares entre a tela e as ações)
export const hooks = { render: () => {}, login: () => {} };
export const renderizar = () => hooks.render();
