// Estado da página. Os módulos importam estes objetos e os alteram por propriedade (D.x = ..., S.x = ...).
import { LS_ORD, MODOS_ORDEM } from "./config.js";

export const D = { hoje: "", tarefas: [] };   // dados vindos do servidor
export const anterior = new Map();            // estado antes de concluir (para desfazer nesta sessão)
export const S = {                            // estado da tela e do carregamento
  aba: "dia", tipoFiltro: "Todas", sitFiltro: "Todas", anEscopo: "todas",
  editId: null, formAtual: null,              // o formulário de edição é reaproveitado entre redesenhos
  logado: true, temDados: false, pendentes: 0, versao: 0, recarregar: false, seqTmp: 0, msgCarga: "",
  assinaturaComodos: null,                    // lista de cômodos que gerou os chips do formulário de manutenção
  listaAberta: false,                         // "Escolher das existentes" aberto no Meu dia
  // ordenação do Meu dia
  modoOrdem: (() => { try { const v = localStorage.getItem(LS_ORD); return MODOS_ORDEM.some((m) => m[0] === v) ? v : "prioridade"; } catch { return "prioridade"; } })(),
  modoEscolhido: (() => { try { return localStorage.getItem(LS_ORD) !== null; } catch { return false; } })(),
  ultimaIds: [],                              // tarefas em aberto do Meu dia, na ordem exibida
  ordemFila: null, ordemEnviando: false, arrastando: false,
  rotinaFila: null, rotinaEnviando: false,   // envio da trilha "Minha rotina" ao Notion
};
// Ganchos preenchidos pelo main.js (evitam imports circulares entre a tela e as ações)
export const hooks = { render: () => {}, login: () => {} };
export const renderizar = () => hooks.render();
export const fecharEdicao = () => { S.editId = null; S.formAtual = null; };
