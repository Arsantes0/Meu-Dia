// Constantes da página de Estudo.
export const R = "/api/estudo";
export const CACHE = "estudo_cache", ULT = "estudo_ult_gravacao", CRON = "estudo_cron", METAK = "estudo_meta";
export const STATUS = ["A estudar", "Estudando", "Revisando", "Dominado"], TIPOS = ["Estudo", "Revisão"];
export const COR_STATUS = { "A estudar": "var(--field)", Estudando: "var(--primary)", Revisando: "var(--warn)", Dominado: "var(--ok)" };
export const DSEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const JANELAS = [[14, "14 dias"], [30, "30 dias"], [90, "90 dias"], [0, "Tudo"]];
