// Regra das revisões espaçadas (mesma do servidor; o servidor é quem grava). Sem DOM: pode ser testada isolada.
import { n1 } from "../lib/formato.js";

export const INTERVALOS = [1, 3, 7, 14, 30, 60, 120];
export const NOTAS = [[1, "😵", "Errei"], [2, "😓", "Difícil"], [3, "🙂", "Bom"], [4, "😎", "Fácil"]];
export const nomeNota = (n) => (NOTAS.find((x) => x[0] === n) || [])[2] || "";
export function agendaRevisao(a, hoje, nota) {
  const ant = a.intervalo > 0 ? a.intervalo : INTERVALOS[Math.min(a.revs, INTERVALOS.length - 1)], f0 = a.facil > 0 ? a.facil : 2.5;
  const real = a.prox ? ant + Math.round((Date.parse(hoje + "T00:00:00Z") - Date.parse(a.prox + "T00:00:00Z")) / 86400000) : ant;
  const base = Math.min(Math.max(ant, real), ant * 2), bom = Math.max(Math.round(base * f0), ant + 1);
  let f = f0, d;
  if (nota === 1) { f = f0 - 0.2; d = 1; } else if (nota === 2) { f = f0 - 0.15; d = Math.max(Math.ceil(ant * 1.2), ant + 1); }
  else if (nota === 3) d = bom; else { f = f0 + 0.15; d = Math.max(Math.round(base * f * 1.3), bom + 1); }
  return { intervalo: Math.min(365, Math.max(1, d)), facil: Math.round(Math.min(3.2, Math.max(1.3, f)) * 100) / 100 };
}
export const fmtIv = (d) => (d < 30 ? `${d} d` : d < 365 ? `${n1(d / 30)} m` : "1 ano");
