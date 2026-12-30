// Estado da página. Os módulos importam estes objetos e os alteram por propriedade (D.x = ..., S.x = ...).
import { LS_ORD, MODOS_ORDEM } from "./config.js";
import { ls } from "../lib/ls.js";

export const D = { hoje: "", tarefas: [] };   // dados vindos do servidor
// estado antes de concluir (para desfazer): sobrevive a recargas da página neste aparelho
const ANTERIOR_KEY = "tarefas_desfazer";
let _anteriores = new Map(ls.get(ANTERIOR_KEY, []).map(({ id, v }) => [id, v]));
function persistirAnteriores() {
  ls.set(ANTERIOR_KEY, [..._anteriores.entries()].slice(-20).map(([id, v]) => ({ id, v })));
}
export const anterior = {
  get: (id) => _anteriores.get(id),
  has: (id) => _anteriores.has(id),
  set: (id, v) => { _anteriores.set(id, v); persistirAnteriores(); },
  delete: (id) => { _anteriores.delete(id); persistirAnteriores(); },
  clear: () => { _anteriores.clear(); ls.del(ANTERIOR_KEY); },
};
// anúncio para leitores de tela (concluir, desfazer, pular…)
export const anunciar = (txt) => {
  const el = document.getElementById("tarefas-live"); if (!el) return;
  el.textContent = ""; setTimeout(() => { el.textContent = txt; }, 40);
};
export const S = {                            // estado da tela e do carregamento
  aba: "dia", tipoFiltro: "Todas", sitFiltro: "Todas", anEscopo: "todas",
  soCasa: false,                              // filtro “Casa” na aba Todas (só nesta sessão)
  casaComodo: "Todos", casaSit: "Todas", casaOrdem: "urg", // filtros e ordem do filtro Casa (sessão)
  editId: null, formAtual: null, soSemTipo: false, tipoLote: "",
             // o formulário de edição é reaproveitado entre redesenhos
  logado: true, temDados: false, pendentes: 0, versao: 0, recarregar: false, seqTmp: 0, msgCarga: "",
  assinaturaComodos: null,                    // lista de cômodos que gerou os chips do formulário de manutenção
  listaAberta: false,                         // "Escolher das existentes" aberto no Meu dia
  selMode: false, selAba: null, sel: new Set(),             // seleção de várias tarefas do Meu dia (tirar/excluir em lote)
  // ordenação do Meu dia
  modoOrdem: (() => { try { const salvo = localStorage.getItem(LS_ORD), v = salvo === "prioridade" ? "venc" : salvo; return MODOS_ORDEM.some((m) => m[0] === v) ? v : "rotina"; } catch { return "rotina"; } })(),
  modoEscolhido: (() => { try { return localStorage.getItem(LS_ORD) !== null; } catch { return false; } })(),
  ultimaIds: [],                              // tarefas em aberto do Meu dia, na ordem exibida
  ordemFila: null, ordemEnviando: false, arrastando: false,
  rotinaFila: null, rotinaEnviando: false,   // envio da trilha "Minha rotina" ao Notion
};
// Ganchos preenchidos pelo main.js (evitam imports circulares entre a tela e as ações)
export const hooks = { render: () => {}, login: () => {} };
export const renderizar = () => hooks.render();
export const fecharEdicao = () => { S.editId = null; S.formAtual = null; };
