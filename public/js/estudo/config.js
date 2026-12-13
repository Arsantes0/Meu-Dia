// Constantes da página de Estudo.
import { DIAS_CURTO as DSEM } from "../lib/datas.js";
export const R = "/api/estudo";
export const CACHE = "estudo_cache", ULT = "estudo_ult_gravacao", CRON = "estudo_cron", METAK = "estudo_meta";
export const STATUS = ["A estudar", "Estudando", "Revisando", "Dominado"], TIPOS = ["Estudo", "Revisão", "Fichamento", "Escrita", "Simulado", "Prática oral"];
// Contagem regressiva do cronômetro de Estudo (min). 0 = contar para cima. Cada tipo pode ter um valor sugerido.
export const OPCOES_ALVO_ESTUDO = [0, 10, 15, 25, 45, 60, 90, 180, 240];
export const ALVO_TIPO = { "Prática oral": 10, Simulado: 180 };
export const DICA_ALVO = { 10: " · apresentação oral", 180: " · prova escrita" };
export const COR_STATUS = { "A estudar": "var(--field)", Estudando: "var(--primary)", Revisando: "var(--warn)", Dominado: "var(--ok)" };
export { DSEM };
export const JANELAS = [[14, "14 dias"], [30, "30 dias"], [90, "90 dias"], [0, "Tudo"]];
// Áreas do estudo (V120): separa Inglês e Mestrado do estudo geral. "Todas" = visão completa.
export const AREAS = [["Todas", "Todas"], ["Geral", "Geral"], ["Inglês", "Inglês"], ["Mestrado", "Mestrado"]];
