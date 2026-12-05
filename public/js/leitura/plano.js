// Plano de leitura de um período (ou de um livro): quanto falta, atraso e ritmo necessário.
import { pag } from "./ui.js";
import { dias, fmt } from "../lib/datas.js";

export function plano(ini, fim, meta, lidas, hoje, lidasHoje) {
  const total = dias(ini, fim) + 1;
  const passou = hoje > fim, futuro = hoje < ini;
  const d = passou ? total : futuro ? 0 : dias(ini, hoje) + 1;
  const diasRest = passou ? 0 : futuro ? total : total - d + 1;
  const q = meta / total;
  const e1 = passou ? meta : q * d, e0 = passou ? meta : q * Math.max(0, d - 1), eps = 1e-6;
  const atrasadas = Math.max(0, Math.ceil(e0 - lidas - eps));
  const acima = Math.max(0, Math.floor(lidas - e1 + eps));
  const falta = Math.max(0, meta - lidas);
  return {
    ini, fim, meta, lidas, lidasHoje, total, d, passou, futuro, diasRest, q, e0, e1, atrasadas, acima, falta,
    hojeFalta: !atrasadas && !acima && lidas < e1 ? Math.ceil(e1 - lidas - eps) : 0,
    ritmoNec: diasRest ? Math.max(0, meta - (lidas - lidasHoje)) / diasRest : null,
    ritmoAtual: d > 0 ? lidas / d : 0,
  };
}
export function estadoPlano(p) {
  if (p.lidas >= p.meta) return { nivel: "ok", texto: p.lidas > p.meta ? `✅ Meta cumprida · ${pag(p.lidas - p.meta)} além da meta` : "✅ Meta cumprida" };
  if (p.passou) return { nivel: "ruim", texto: `⌛ Prazo encerrado · faltaram ${pag(p.falta)}` };
  if (p.futuro) return { nivel: "ok", texto: `Começa em ${fmt(p.ini)}` };
  if (p.atrasadas > 0) return { nivel: p.atrasadas <= 2 * p.q ? "media" : "ruim", texto: `📖 ${pag(p.atrasadas)} para recuperar o ritmo do plano` };
  if (p.acima > 0) return { nivel: "ok", texto: `🚀 ${pag(p.acima)} acima da meta` };
  return { nivel: "ok", texto: "✅ Em dia" + (p.hojeFalta ? ` · leia ${pag(p.hojeFalta)} hoje para fechar o dia` : "") };
}
