// Consultas sobre os dados carregados (páginas por dia, sequência, ritmo).
import { D } from "./estado.js";
import { somaDias } from "../lib/datas.js";

export const livroPor = (id) => D.livros.find((l) => l.id === id);
export const ultimoDiaDoMes = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10); // mes de 1 a 12

export function paginasPorDia() {
  const mp = {};
  for (const s of D.sessoes) if (s.paginas > 0) { const d = String(s.data).slice(0, 10); mp[d] = (mp[d] || 0) + s.paginas; }
  return mp;
}
export const lidasEntre = (pd, ini, fim) => Object.entries(pd).reduce((a, [d, v]) => a + (d >= ini && d <= fim ? v : 0), 0);
export function sequencia(pd) {
  let n = 0, d = pd[D.hoje] ? D.hoje : somaDias(D.hoje, -1);
  while (pd[d]) { n++; d = somaDias(d, -1); }
  return n;
}
// mesma regra do servidor: média das sessões com minutos e páginas; sem histórico, o padrão
export function ritmoMinPag() {
  let m = 0, p = 0;
  for (const s of D.sessoes) if (s.minutos > 0 && s.paginas > 0) { m += s.minutos; p += s.paginas; }
  return p ? m / p : D.minPorPagina || 2;
}
// min/página só das sessões com minutos registrados em todo o histórico; 0 se não houver nenhuma (sem padrão)
export function ritmoRegistrado() {
  let m = 0, p = 0;
  for (const s of D.sessoes) if (s.minutos > 0 && s.paginas > 0) { m += s.minutos; p += s.paginas; }
  return p ? m / p : 0;
}
export const lidasDoLivro = (l) => (l.status === "Lido" ? l.paginas : D.sessoes.filter((s) => s.livro === l.id).reduce((a, s) => a + s.paginas, 0));
