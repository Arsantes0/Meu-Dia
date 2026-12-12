// Estado da página. Os módulos importam estes objetos e os alteram por propriedade (D.x = ..., S.x = ...).
export const D = { hoje: "", livros: [], sessoes: [], metas: { dia: 20, mes: null, ano: null, livros: {} }, minPorPagina: 2 };   // dados vindos do servidor
export const S = {                                          // estado da tela e do carregamento
  aba: "metas", statusFiltro: "Todos", janAnalise: 30,
  sessPagina: 0, destacarLivro: null, editNotaLivro: null,   // paginação dos registros / destaque e editor de nota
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

// Área ao vivo discreta para anunciar ações importantes (registrar, apagar, salvar…) sem depender do tema de teclado/leitor
let _liveEl = null, _liveTimer = 0;
function liveBox() {
  if (_liveEl && _liveEl.isConnected) return _liveEl;
  _liveEl = document.createElement("div");
  _liveEl.id = "leitura-live";
  _liveEl.setAttribute("role", "status");
  _liveEl.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:99;display:flex;align-items:center;gap:10px;"
    + "background:var(--card,#fff);color:var(--ink,#111);border:1px solid var(--line,#ccc);border-radius:999px;padding:9px 16px;font-size:14px;"
    + "box-shadow:0 2px 14px rgba(0,0,0,.2);opacity:0;transition:opacity .25s;pointer-events:none;max-width:min(92vw,520px);text-align:center";
  document.body.append(_liveEl);
  return _liveEl;
}
export function anunciar(txt, ms = 2600) {
  const b = liveBox();
  clearTimeout(_liveTimer);
  b.textContent = ""; b.style.pointerEvents = "none";
  b.textContent = txt; void b.offsetWidth; b.style.opacity = "1";
  _liveTimer = setTimeout(() => { b.style.opacity = "0"; }, ms);
}
export function anunciarAcao(txt, botao, ms = 20_000) {
  const b = liveBox();
  clearTimeout(_liveTimer);
  b.textContent = ""; b.style.pointerEvents = "auto";
  botao.classList.add("btn", "sec", "peq");
  const sp = document.createElement("span"); sp.textContent = txt;
  b.append(sp, botao); void b.offsetWidth; b.style.opacity = "1";
  _liveTimer = setTimeout(() => { b.style.opacity = "0"; }, ms);
}
