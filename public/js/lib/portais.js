// Portais (dungeons): regras puras, usadas pelo Worker e pelo navegador.
import { dias, somaDias } from "./datas.js";

export const AREAS = ["Estudo", "Leitura", "Atividade física", "Tela"]; // Tela = limite máximo
export const TETO_SEMANA = 180;
export const segunda = (d) => somaDias(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
export const rank = (m) => (m <= 30 ? "E" : m <= 60 ? "D" : m <= 120 ? "C" : m <= 180 ? "B" : m <= 240 ? "A" : "S");
export const valor = (p) => (p.a === "Tela" ? p.v : Math.floor(p.m / 2));
export function nivel(xp) {
  let n = 1, resta = xp, pede = 100;
  while (resta >= pede) { resta -= pede; n++; pede += 50; }
  return { n, resta, pede };
}

// mp = { data: { categoria: minutos } }. Só dias encerrados (ou fugas) mexem no banco e no XP.
export function avaliar(e, mp, hoje, desde) {
  const arq = e?.arq && e.arq.ate >= desde ? e.arq : { xp: 0, min: 0 };
  const usado = {}, perdas = {}, itens = [];
  let min = arq.min, xp = arq.xp;
  for (const p of [...(e?.l || [])].sort((a, b) => a.d.localeCompare(b.d))) {
    if (p.d < desde) continue;
    const v = valor(p), tela = p.a === "Tela", reg = mp[p.d]?.[p.a];
    let feito = reg || 0, falta, ganhaXp = 0;
    if (p.f) falta = null;
    else if (tela) {
      falta = reg === undefined ? null : Math.min(1, Math.max(0, reg - p.m) / p.m);
    } else { // mesma área no mesmo dia: os tempos se somam
      const k = p.d + p.a, antes = usado[k] || 0;
      feito = Math.min(p.m, Math.max(0, (reg || 0) - antes));
      usado[k] = antes + p.m;
      falta = (p.m - feito) / p.m;
    }
    let efeito = p.f ? -Math.floor(v / 2) : falta === null ? 0 : falta === 0 ? v : -Math.floor(v * falta);
    if (!p.f && falta !== null) ganhaXp = tela ? (falta === 0 ? v : 0) : feito;
    const fechado = p.f || p.d < hoje;
    if (fechado) {
      if (efeito < 0) {
        const s = segunda(p.d), ja = perdas[s] || 0;
        efeito = -Math.min(-efeito, TETO_SEMANA - ja);
        perdas[s] = ja - efeito;
      }
      min += efeito; xp += ganhaXp;
    }
    itens.push({ ...p, valor: v, feito, falta, efeito, xp: ganhaXp, fechado });
  }
  return { min, xp, itens };
}

// Semanas com mais de 4 semanas viram um resumo (a configuração no Notion tem tamanho limitado).
export function paraArquivar(e, mp, hoje, desde) {
  const ate = somaDias(segunda(hoje), -29);
  if (!(e?.l || []).some((p) => p.d <= ate)) return null;
  const r = avaliar({ ...e, l: e.l.filter((p) => p.d <= ate) }, mp, hoje, desde);
  return { ate, xp: r.xp, min: r.min };
}

const PADRAO = { "Estudo": 60, "Leitura": 15, "Atividade física": 45 };
function duracao(cfg, a, d) {
  const meta = cfg.metas?.[a] || PADRAO[a];
  if (cfg.freq?.[a] || cfg.semanas?.[a]) return meta; // metas semanais não têm folga fixa
  const x = cfg.dias?.[a]?.[new Date(d + "T00:00:00Z").getUTCDay()];
  return x == null ? meta : x; // 0 = folga
}

// Abre os portais do Sistema da semana (só de hoje em diante, uma vez por semana).
export function gerar(e, cfg, hoje) {
  const s = segunda(hoje);
  if (e.off || e.g === s) return e;
  const q = e.prox && e.prox[0] <= s ? e.prox[1] : e.q ?? 3;
  const livres = 7 - dias(s, hoje), n = Math.min(livres, Math.round((q * livres) / 7));
  const areas = AREAS.slice(0, 3), semana = dias("2026-01-05", s) / 7, l = [...(e.l || [])];
  for (let i = 0; i < n; i++) {
    const d = somaDias(hoje, Math.floor((i * livres) / n));
    for (let t = 0; t < 3; t++) {
      const a = areas[(semana + i + t) % 3], m = duracao(cfg, a, d);
      if (m > 0) { l.push({ i: `s${d}-${i}`, a, d, m, s: 1 }); break; }
    }
  }
  const out = { ...e, q, g: s, l };
  delete out.prox;
  return out;
}

// Ações do usuário. Lança Error com mensagem legível quando a regra não permite.
export function agir(e0, b, cfg, hoje) {
  const nao = (m) => { throw new Error(m); };
  const e = { q: 3, ...e0, l: [...(e0?.l || [])] };
  const dataOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && somaDias(d, 0) === d;
  const i = e.l.findIndex((p) => p.i === b.id), p = e.l[i];
  if (b.acao === "sync") return gerar(e, cfg, hoje);
  if (b.acao === "criar") {
    const m = Math.round(Number(b.m)), v = Math.round(Number(b.v));
    if (!AREAS.includes(b.a) || !dataOk(b.d) || b.d < hoje) nao("Escolha a área e uma data de hoje em diante.");
    if (!(m >= 5 && m <= 1440)) nao("O tempo deve ficar entre 5 e 1440 minutos.");
    if (b.a === "Tela" && !(v >= 5 && v <= 240)) nao("Em Tela, o valor deve ficar entre 5 e 240 minutos.");
    if (e.l.length >= 150) nao("Há portais demais guardados.");
    const nome = String(b.n || "").trim().slice(0, 40);
    e.l.push({ i: "u" + Date.now().toString(36), a: b.a, d: b.d, m, ...(b.a === "Tela" ? { v } : {}), ...(nome ? { n: nome } : {}) });
  } else if (b.acao === "cancelar") {
    if (!p || p.f || p.d < hoje) nao("Este portal não pode mais ser cancelado.");
    if (p.d === hoje) e.l[i] = { ...p, f: 1 }; else e.l.splice(i, 1);
  } else if (b.acao === "remarcar") {
    if (!p || p.r || p.f || p.d <= hoje) nao("Só dá para remarcar uma vez, até a véspera.");
    if (!dataOk(b.d) || b.d < hoje || b.d === p.d || segunda(b.d) !== segunda(p.d)) nao("Escolha outro dia da mesma semana.");
    e.l[i] = { ...p, d: b.d, r: 1 };
  } else if (b.acao === "ajustes") {
    const q = Number(b.q);
    if (!Number.isInteger(q) || q < 1 || q > 7) nao("Escolha de 1 a 7 portais.");
    e.prox = [somaDias(segunda(hoje), 7), q];
  } else if (b.acao === "pausa") {
    e.off = !!b.off;
    if (e.off) e.l = e.l.filter((x) => !x.s || x.d <= hoje);
  } else if (b.acao === "arquivar") {
    if (!dataOk(b.ate) || b.ate >= somaDias(segunda(hoje), -21) || !Number.isFinite(b.xp) || !Number.isFinite(b.min)) nao("Arquivo inválido.");
    e.arq = { ate: b.ate, xp: b.xp, min: b.min };
    e.l = e.l.filter((x) => x.d > b.ate);
  } else nao("Ação desconhecida.");
  return e;
}
