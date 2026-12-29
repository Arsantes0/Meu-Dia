// Estado da página. Os módulos importam este objeto e o alteram por propriedade (S.x = ...).
import { METAS_PADRAO } from "./config.js";
import { ls } from "../lib/ls.js";

export const S = {
  registros: ls.get("tempo_cache", []),                              // registros de tempo (inclui os "tmp:" ainda não confirmados)
  metas: { ...METAS_PADRAO, ...ls.get("tempo_metas", {}) },         // minutos por categoria (Tela = limite)
  diasMeta: ls.get("tempo_dias", {}),                                // exceções por dia da semana
  periodo: ls.get("tempo_periodo", {}),                              // metas de mês e ano (min) por categoria: { Estudo: { mes, ano } }
  tol: ls.get("tempo_tol", 0),                                       // faltas toleradas por semana
  freq: ls.get("tempo_freq", {}),
  banco: ls.get("tempo_banco", null),                                 // banco de horas: { desde, taxa } (null = desativado)
  semanas: ls.get("tempo_semanas", {}),                               // semanas[c] = N minutos na semana (semana livre, distribuição livre)
  aba: ls.get("tempo_aba", "metas"), mesOff: 0, semOff: 0,           // aba atual (V120: abre nas Metas por padrão); deslocamento de mês e de semana (0 = atual, -1 = anterior...)
  editId: null,                                                      // registro em edição
  cron: ls.get("tempo_cron", null),                                  // cronômetro = { cat, nome, data, t0, acc, pausado }
  cronSalvando: false, listaCompleta: false,
  // gravações otimistas: enquanto há gravação em andamento (ou se alguma começou depois de um carregamento), a resposta do servidor é descartada
  pendentes: 0, versao: 0, recarregar: false, seqTmp: 0, msgCarga: "", filaSoma: Promise.resolve(),
  leitura: ls.get("leitura_cache", { livros: [], sessoes: [] }),     // estante e sessões (só para as Análises)
  metaPag: ls.get("tempo_metapag", 20),                              // meta diária de páginas
  pomo: ls.get("tempo_pomo", { on: false, fase: "foco", ciclos: 0 }), // modo Pomodoro do cronômetro
};
// Ganchos preenchidos pelo main.js (evitam imports circulares entre a tela e as ações)
export const hooks = { render: () => {}, login: () => {} };
export const renderizar = () => hooks.render();
