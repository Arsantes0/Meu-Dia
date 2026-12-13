// Estado da página. Os módulos importam estes objetos e os alteram por propriedade (D.x = ..., S.x = ...).
export const D = { hoje: "", assuntos: [], sessoes: [] };   // dados vindos do servidor
export const IDX = { dia: {}, assunto: {} };                // minutos por dia e por assunto (veja indexa())
export const S = {                                          // estado da tela e do carregamento
  aba: "estudar", filtro: "Todos", editId: null, selAssunto: "", tipoSel: "Estudo", areaSel: "Todas", metaDia: 60,
  avalId: null,        // assunto cuja avaliação de revisão está aberta
  buscarAssunto: "",   // busca textual na aba Assuntos
  destacarAssunto: null, // assunto recém-aberto pelas Análises (destaque + rolagem)
  proxAviso: null,     // { titulo, prox, intervalo }: próxima revisão logo após registrar
  avisoMetaBatida: false, // comemoração da meta diária pendente de exibição
  janAn: 30,           // janela da S.aba Análises
  logado: true, temDados: false, pendentes: 0, versao: 0, recarregar: false, seqTmp: 0, msgCarga: "",
};
// Ganchos preenchidos pelo main.js (evitam imports circulares entre a tela e as ações)
export const hooks = { render: () => {}, login: () => {} };
export const renderizar = () => hooks.render();
export function irAba(a) { S.aba = a; S.editId = null; renderizar(); }

// ----- Área ao vivo: anúncios acessíveis para leitores de tela (criada uma vez). -----
import { anunciar, anunciarAcao } from "../lib/aviso.js";
export { anunciar, anunciarAcao };
