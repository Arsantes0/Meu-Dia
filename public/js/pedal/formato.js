// Formato e pequenas regras de apresentação do Pedal.
import { fmt } from "../lib/datas.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const km1 = (x) => (Number(x) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
export const km2 = (x) => (Number(x) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const int = (x) => (Number(x) || 0).toLocaleString("pt-BR");
export const rot = (d) => fmt(d); // dd/mm

// Rótulo relativo amigável para datas de saída
export function quando(d, hoje) {
  if (!d) return "";
  if (d === hoje) return "Hoje";
  const y = new Date(d + "T00:00:00Z"); y.setUTCDate(y.getUTCDate() + 1);
  if (y.toISOString().slice(0, 10) === hoje) return "Ontem";
  return fmt(d);
}
