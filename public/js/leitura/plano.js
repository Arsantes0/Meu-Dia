// Plano de leitura de um período (ou de um livro): quanto falta, atraso e ritmo necessário.
// O cálculo central vem do núcleo compartilhado de metas (Lote B1); aqui ficam só os aliases de vocabulário da Leitura.
import { pag } from "./ui.js";
import { fmt } from "../lib/datas.js";
import { planoDePeriodo } from "../lib/meta-core.js";

export function plano(ini, fim, meta, lidas, hoje, lidasHoje) {
  const b = planoDePeriodo({ ini, fim, meta, feito: lidas, hoje });
  return {
    ini, fim, meta, lidas, lidasHoje, total: b.total, d: b.d, passou: b.passou, futuro: b.futuro,
    diasRest: b.diasRest, q: b.q, e0: b.e0, e1: b.e1,
    atrasadas: b.atrasado, acima: b.acima, falta: b.falta, hojeFalta: b.hojeFalta,
    ritmoNec: b.diasRest ? Math.max(0, meta - (lidas - lidasHoje)) / b.diasRest : null,
    ritmoAtual: b.d > 0 ? lidas / b.d : 0,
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
