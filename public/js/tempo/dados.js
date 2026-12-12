// Consultas sobre os registros carregados (minutos por dia, registro do dia, páginas por dia).
import { CATS, PROD } from "./config.js";
import { addDias } from "./datas.js";
import { S } from "./estado.js";
import { ehSemanal } from "./metas.js";

export const ehTmp = (r) => String(r.id).startsWith("tmp:");

// Cada toque em +15/+30/+60 soma no registro do dia em vez de criar outro. As gravações vão em fila (uma por vez),
// então 7 toques seguidos viram 1 registro com a soma. Registros com nome próprio nunca são misturados.
export const semNome = (r) => !r.nome || r.nome === `${r.categoria} ${r.data}`;
export const achaDoDia = (v) => S.registros.find((r) => !r.externo && r.data === v.data && r.categoria === v.categoria && semNome(r));

export function porDia() {
  const mp = {};
  for (const r of S.registros) {
    if (!r.data || !CATS.includes(r.categoria)) continue;
    (mp[r.data] ??= {})[r.categoria] = ((mp[r.data] ?? {})[r.categoria] || 0) + (r.minutos || 0);
  }
  return mp;
}
export const soma = (mp, de, ate, cat) => {
  let t = 0;
  for (let d = de; d <= ate; d = addDias(d, 1)) t += (mp[d]?.[cat]) || 0;
  return t;
};
export const totalDia = (mp, d) => PROD.reduce((s, c) => s + (mp[d]?.[c] || 0), 0);
export const totalDiaD = (mp, d) => PROD.reduce((s, c) => s + (ehSemanal(c) ? 0 : (mp[d]?.[c] || 0)), 0); // só categorias com meta por dia

export function paginasPorDia() {
  const mp = {};
  S.leitura.sessoes.forEach((s) => { const d = s.data.slice(0, 10); mp[d] = (mp[d] || 0) + s.paginas; });
  return mp;
}
