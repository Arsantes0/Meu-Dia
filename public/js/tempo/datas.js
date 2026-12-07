// Datas no calendário de Brasília (AAAA-MM-DD). hojeStr e addDias são as funções da lib com os nomes usados nesta página.
import { hojeBR, somaDias } from "../lib/datas.js";

export const hojeStr = hojeBR;
export const addDias = somaDias;
export { somaDias }; // nome original, esperado por usos externos/testes
const dt = (s) => new Date(s + "T12:00:00Z");
export const dow = (s) => dt(s).getUTCDay(); // 0 = domingo
export const dsem = (s) => (dow(s) + 6) % 7; // posição na semana: 0 = segunda … 6 = domingo (a semana começa na segunda)
export const inicioSemana = (s) => addDias(s, -dsem(s));
export const rotulo = (s) => s.slice(8, 10) + "/" + s.slice(5, 7);
export const addMes = (s, n) => { const d = dt(s.slice(0, 8) + "01"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
export const nDias = (a, b) => Math.round((dt(b) - dt(a)) / 864e5) + 1;
export const minD = (a, b) => (a < b ? a : b);
export const maxD = (a, b) => (a > b ? a : b);
