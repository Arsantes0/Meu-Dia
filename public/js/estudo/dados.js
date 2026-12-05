// Consultas sobre os dados carregados (índices, revisões pendentes, estados).
import { DSEM } from "./config.js";
import { D, IDX } from "./estado.js";
import { dias, fmt, somaDias } from "../lib/datas.js";
import { plural } from "../lib/formato.js";

export const nomeDia = (d) => (d === D.hoje ? "Hoje" : d === somaDias(D.hoje, 1) ? "Amanhã" : `${DSEM[new Date(d + "T12:00:00").getDay()]} ${fmt(d)}`);
export const corMateria = (m) => { if (!m) return "var(--mute)"; let x = 7; for (const c of m) x = (x * 31 + c.charCodeAt(0)) % 360; return `hsl(${x} 55% 55%)`; };
export const assuntoPor = (id) => D.assuntos.find((a) => a.id === id);
export function indexa() {
  IDX.dia = {}; IDX.assunto = {};
  for (const s of D.sessoes) { IDX.dia[s.data] = (IDX.dia[s.data] || 0) + s.minutos; IDX.assunto[s.assunto] = (IDX.assunto[s.assunto] || 0) + s.minutos; }
}
export const sequencia = () => { let d = IDX.dia[D.hoje] ? D.hoje : somaDias(D.hoje, -1), n = 0; while (IDX.dia[d] > 0 && n < 400) { n++; d = somaDias(d, -1); } return n; };
export const pendentesRev = () => D.assuntos.filter((a) => a.prox && a.prox <= D.hoje && a.status !== "Dominado").sort((a, b) => a.prox.localeCompare(b.prox));
export const estadoRev = (a) => (!a.prox ? null : a.prox < D.hoje ? ["pend", `Revisão pendente há ${plural(dias(a.prox, D.hoje), "dia", "dias")}`] : a.prox === D.hoje ? ["warn", "Revisar hoje"] : ["neu", "Revisão " + fmt(a.prox)]);
export const estadoPrazo = (a) => { if (!a.prazo) return null; const d = dias(D.hoje, a.prazo); return [d < 0 ? "pend" : d <= 3 ? "warn" : "neu", d < 0 ? `🎯 prazo era ${fmt(a.prazo)}` : d === 0 ? "🎯 prazo hoje" : `🎯 ${fmt(a.prazo)} · ${plural(d, "dia", "dias")}`]; };
export const dia10 = (s) => String(s.data).slice(0, 10);
