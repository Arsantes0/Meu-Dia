// Metas de mês e de ano por categoria (em minutos), no estilo das metas de páginas da Leitura:
// mostra quanto falta, quanto precisa por dia para fechar a meta e quanto está acima do ritmo (ou da própria meta).
import { COR, PROD } from "./config.js";
import { soma } from "./dados.js";
import { addDias, addMes, nDias, rotulo } from "./datas.js";
import { S } from "./estado.js";
import { ehLivre, ehSem, minLivre, metaDia } from "./metas.js";
import { fmt } from "./formato.js";
import { $ } from "../lib/dom.js";

// Plano de um período: mesma regra do plano de leitura (meta distribuída igualmente pelos dias do período).
export function planoPeriodo(ini, fim, meta, feito, hoje, feitoHoje) {
  const total = nDias(ini, fim);
  const passou = hoje > fim, futuro = hoje < ini;
  const d = passou ? total : futuro ? 0 : nDias(ini, hoje);
  const diasRest = passou ? 0 : futuro ? total : total - d + 1; // inclui hoje
  const q = meta / total, eps = 1e-6;
  const e1 = passou ? meta : q * d, e0 = passou ? meta : q * Math.max(0, d - 1);
  const atrasado = Math.max(0, Math.ceil(e0 - feito - eps));   // minutos a recuperar para o ritmo do plano
  const acima = Math.max(0, Math.floor(feito - e1 + eps));     // minutos além do ritmo do plano
  const falta = Math.max(0, meta - feito);
  return {
    meta, feito, total, d, passou, diasRest, q, atrasado, acima, falta,
    hojeFalta: !atrasado && !acima && feito < e1 ? Math.ceil(e1 - feito - eps) : 0,
    porDia: diasRest ? Math.ceil(Math.max(0, meta - (feito - feitoHoje)) / diasRest) : null, // por dia, contando hoje
    proj: d > 0 && !passou ? Math.round((feito / d) * total) : null,
  };
}

export function estadoPeriodo(p) {
  if (p.feito >= p.meta) return { nivel: "ok", texto: p.feito > p.meta ? `✅ Meta cumprida · ${fmt(p.feito - p.meta)} a mais que a meta` : "✅ Meta cumprida" };
  if (p.passou) return { nivel: "ruim", texto: `⌛ Período encerrado · faltaram ${fmt(p.falta)}` };
  if (p.atrasado > 0) return { nivel: p.atrasado <= 2 * p.q ? "media" : "ruim", texto: `⏱ ${fmt(p.atrasado)} para recuperar o ritmo do plano` };
  if (p.acima > 0) return { nivel: "ok", texto: `🚀 ${fmt(p.acima)} acima do ritmo da meta` };
  return { nivel: "ok", texto: "✅ Em dia" + (p.hojeFalta ? ` · faça ${fmt(p.hojeFalta)} hoje para fechar o dia` : "") };
}

const CLS_NIVEL = { ok: "up", media: "", ruim: "down" }; // classes de cor já existentes (a CSP não aceita style inline)

// Meta do período derivada da meta SEMANAL de Ajustes: soma, dia a dia, a meta de cada dia (respeita folgas e
// exceções por dia da semana); em "N× por semana" é N × o mínimo por vez, proporcional aos dias do período.
export function metaDerivada(c, ini, fim) {
  if (ehLivre(c)) return Math.round((minLivre(c) * nDias(ini, fim)) / 7);
  if (ehSem(c)) return Math.round((S.freq[c] * (S.metas[c] || 0) * nDias(ini, fim)) / 7);
  let t = 0;
  for (let d = ini; d <= fim; d = addDias(d, 1)) t += metaDia(c, d);
  return t;
}

function painel(c, titulo, sub, ini, fim, meta, mp, hoje) {
  const cabeca = `<div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</span><span class="dabs">${titulo} · ${sub}</span></div>`;
  if (!meta) return `<div class="cmp-cat">${cabeca}<div class="mut">Sem meta neste período (folga ou meta zerada) — veja Ajustes › Metas.</div></div>`;
  const feito = soma(mp, ini, fim, c), p = planoPeriodo(ini, fim, meta, feito, hoje, mp[hoje]?.[c] || 0), est = estadoPeriodo(p);
  const pct = Math.min(100, Math.round((feito / meta) * 100));
  const linhas = [`${fmt(feito)} de ${fmt(meta)} (${pct}%)`];
  if (feito < meta && !p.passou) {
    linhas.push(`Faltam ${fmt(p.falta)} para a meta${p.porDia != null ? ` · precisa de ${fmt(p.porDia)} por dia nos ${p.diasRest} dia(s) restantes (contando hoje)` : ""}`);
    if (p.proj != null) linhas.push(`Projeção no ritmo atual: ${fmt(p.proj)} no período (${p.proj >= meta ? "bate a meta" : `${fmt(meta - p.proj)} a menos que a meta`})`);
    if (p.d > 0 && p.feito > 0 && p.atrasado > 0) {
      const ritmo = p.feito / p.d; // média por dia dentro do período
      const diasPrev = Math.ceil((meta - p.feito) / ritmo);
      linhas.push(`📅 Previsão pelo ritmo atual (~${fmt(ritmo)}/dia): fecharia por volta de ${rotulo(addDias(hoje, diasPrev))} (${diasPrev} dia(s) daqui)`);
    }
  }
  return `<div class="cmp-cat">${cabeca}
    <div class="bar" aria-hidden="true"><i data-w="${pct}" data-bg="${feito >= meta ? "var(--ok)" : COR[c]}"></i></div>
    <div class="u-mt6"><b class="${CLS_NIVEL[est.nivel]}">${est.texto}</b></div>
    ${linhas.map((t) => `<div class="mut">${t}</div>`).join("")}</div>`;
}

// Painéis do mês e do ano corrente para todas as categorias produtivas (só as que têm meta definida em algum dos dois)
export function htmlMetasPeriodo(mp, hoje) {
  const ano = hoje.slice(0, 4), iniMes = hoje.slice(0, 8) + "01", fimMes = addDias(addMes(iniMes, 1), -1);
  const iniAno = ano + "-01-01", fimAno = ano + "-12-31";
  const cats = PROD;
  const rotMes = `dia ${Number(hoje.slice(8))} de ${Number(fimMes.slice(8))}`, rotAno = `${ano} · dia ${nDias(iniAno, hoje)} de ${nDias(iniAno, fimAno)}`;
  return cats.map((c) => {
    const m = S.periodo?.[c] || {};
    // meta própria (opcional, em Ajustes) vence; sem ela vale a meta semanal multiplicada pelos dias do período
    const mes = m.mes || metaDerivada(c, iniMes, fimMes), ano = m.ano || metaDerivada(c, iniAno, fimAno);
    return painel(c, "Meta do mês" + (m.mes ? "" : " (da meta semanal)"), rotMes, iniMes, fimMes, mes, mp, hoje)
      + painel(c, "Meta do ano" + (m.ano ? "" : " (da meta semanal)"), rotAno, iniAno, fimAno, ano, mp, hoje);
  }).join("");
}

// Painel da aba "Metas" (fora do Histórico): metas do mês e do ano por categoria
export function renderPainelMetas(mp, hoje) {
  const el = $("metas-periodo"); if (!el) return;
  el.innerHTML = htmlMetasPeriodo(mp, hoje);
}
