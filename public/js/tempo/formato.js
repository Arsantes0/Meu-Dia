// Formatação de minutos e números. fmt e f1 são as funções da lib com os nomes usados nesta página.
import { hm, n1 } from "../lib/formato.js";

export const fmt = hm;
export const f1 = n1;
export const f2 = (x) => (Math.round(x * 100) / 100).toLocaleString("pt-BR");
export const plural1 = (n) => n + (n === 1 ? " dia" : " dias");
