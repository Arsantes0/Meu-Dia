// Portais (dungeons): regras puras, usadas pelo Worker e pelo navegador.
import { dias, somaDias } from "./datas.js";
import { planoDePeriodo } from "./meta-core.js";

export const AREAS = ["Estudo", "Leitura", "Atividade física", "Tela"]; // Tela = limite máximo
export const TETO_SEMANA = 300;
const EXTRA = 3; // portais do Sistema além da quantidade escolhida
export const INDICADORES = { "Estudo": "Saber", "Leitura": "Cultura", "Atividade física": "Defesa", "Tela": "Ordem" };
export const segunda = (d) => somaDias(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
export const rank = (m) => (m <= 30 ? "E" : m <= 60 ? "D" : m <= 120 ? "C" : m <= 180 ? "B" : m <= 240 ? "A" : "S");
export const valor = (p) => (p.a === "Tela" ? p.v : Math.floor((p.m + (p.m2 || 0)) / 2));
export function nivel(xp) {
  let n = 1, resta = xp, pede = 100;
  while (resta >= pede) { resta -= pede; n++; pede += 50; }
  return { n, resta, pede };
}

// Dívida do banco: um registro por dia (cabe na configuração), exibido como dv portais de 15 min.
export const FENDA_MIN = 15, FENDA_MAX = 4;
export const diasDevendo = (e, hoje) => (e?.dv ? dias(e.dv, hoje) + 1 : 0);
export function fendas(e, cfg, hoje, devendo) {
  if (typeof devendo !== "boolean") return e;
  if (!devendo) {
    if (!e.dv) return e;
    const { dv, ...resto } = e; // dívida quitada: a contagem recomeça na próxima
    return resto;
  }
  const out = e.dv ? e : { ...e, dv: hoje };
  const id = "d" + hoje;
  if (out.off || out.l?.some((p) => p.i === id) || JSON.stringify(cfg).length > 15000) return out;
  const areas = AREAS.slice(0, 3).filter((a) => duracao(cfg, a, hoje) > 0 && cfg.banco?.taxa?.[a] !== 0);
  if (!areas.length) return out;
  const n = Math.min(FENDA_MAX, diasDevendo(out, hoje));
  const a = areas[dias("2026-01-05", hoje) % areas.length];
  return { ...out, l: [...(out.l || []), { i: id, a, d: hoje, m: n * FENDA_MIN, s: 1, dv: n }] };
}

const media = (r) => Math.round(Object.values(r).reduce((a, b) => a + b, 0) / 4);
const reinoNovo = () => Object.fromEntries(Object.values(INDICADORES).map((k) => [k, 50]));
export const pausado = (e, d) => (e?.pausas || []).some(([de, ate]) => d >= de && (!ate || d <= ate));

// Início da janela do nível: 8 semanas sem contar os dias de pausa.
export function inicioJanela(e, hoje) {
  let d = hoje;
  for (let n = 0, voltas = 0; n < 56 && voltas < 800; voltas++) { d = somaDias(d, -1); if (!pausado(e, d)) n++; }
  return d;
}
export const clima = (v) => (v >= 80 ? "Era próspera" : v >= 60 ? "Aventura" : v >= 35 ? "Sombras" : "Crise");

// mp = { data: { categoria: minutos } }. Só dias encerrados (ou fugas) mexem no banco, no XP e no reino.
export function avaliar(e, mp, hoje, desde) {
  const arq = e?.arq && e.arq.ate >= desde ? e.arq : {};
  const usado = {}, perdas = {}, semanas = {}, itens = [];
  const reino = { ...reinoNovo(), ...arq.reino };
  let min = arq.min || 0, inicioSemana = null, semanaAtual = null;
  // semanas de abandono (−10 ao fim de cada) e refundação do reino (volta a 50), em ordem
  const vazias = new Set(e?.imp?.vazias || []);
  const eventos = [...vazias, ...(e?.imp?.zera ? [e.imp.zera + "z"] : [])].filter((x) => x.slice(0, 10) > (arq.ate || "")).sort();
  const aplicar = (lim) => { // abandono: semanas anteriores a lim; refundação: até lim
    while (eventos.length && eventos[0] < lim + "~") {
      if (eventos[0].endsWith("z")) Object.assign(reino, reinoNovo());
      else if (eventos[0] < lim) for (const k in reino) reino[k] = Math.max(0, reino[k] - 10);
      else break;
      eventos.shift();
    }
  };
  const mexe = (area, delta) => { const k = INDICADORES[area]; reino[k] = Math.min(100, Math.max(0, reino[k] + delta)); };
  const fechaSemana = () => { // semana encerrada sem nenhuma vitória desgasta o reino
    const s = semanas[semanaAtual];
    if (s && !vazias.has(semanaAtual) && s.total && !s.vitorias && somaDias(semanaAtual, 6) < hoje && !pausado(e, semanaAtual)) for (const a in INDICADORES) mexe(a, -5);
  };
  const ordenados = [...(e?.l || [])].sort((a, b) => a.d.localeCompare(b.d) || (a.o || 0) - (b.o || 0));
  for (const p of ordenados) {
    if (p.d < desde) continue;
    const s = segunda(p.d);
    if (s !== semanaAtual) {
      if (semanaAtual) fechaSemana();
      semanaAtual = s;
      aplicar(s);
      if (s === segunda(hoje)) inicioSemana = { ...reino };
      semanas[s] = { xp: 0, vitorias: 0, total: 0 };
    }
    const v = valor(p), tela = p.a === "Tela";
    let feito = 0, falta, ganhaXp = 0;
    const parte = (a, m) => { // mesma área no mesmo dia: os tempos se somam
      const k = p.d + a, antes = usado[k] || 0;
      usado[k] = antes + m;
      return Math.min(m, Math.max(0, (mp[p.d]?.[a] || 0) - antes));
    };
    const total = p.m + (p.m2 || 0);
    if (p.f) falta = null;
    else if (tela) {
      const reg = mp[p.d]?.Tela;
      feito = reg || 0;
      falta = reg === undefined ? null : Math.min(1, Math.max(0, reg - p.m) / p.m);
    } else {
      feito = parte(p.a, p.m) + (p.a2 ? parte(p.a2, p.m2) : 0);
      falta = (total - feito) / total;
    }
    let efeito = p.f ? -Math.floor(v / 2) : falta === null ? 0 : falta === 0 ? v : -Math.floor(v * falta);
    if (p.o && efeito < 0) efeito = 0; // elite é opcional
    if (!p.f && falta !== null) ganhaXp = tela ? (falta === 0 ? v : 0) : feito;
    const fechado = p.f || p.d < hoje;
    if (fechado) {
      if (efeito < 0) {
        const ja = perdas[s] || 0;
        efeito = -Math.min(-efeito, TETO_SEMANA - ja);
        perdas[s] = ja - efeito;
      }
      min += efeito;
      const venceu = !p.f && falta === 0;
      // fendas pesam por quantidade: +2 por fenda vencida, até -3 por fenda perdida
      const ganha = p.dv ? 2 * p.dv : p.inv ? 12 : 6, perde = p.dv ? 3 * p.dv : 8;
      const delta = venceu ? ganha : p.o || (!p.f && falta === null) ? 0 : p.f ? -4 : -Math.round(perde * falta);
      mexe(p.a, delta); if (p.a2) mexe(p.a2, delta);
      semanas[s].xp += ganhaXp;
      if (venceu) semanas[s].vitorias++;
      if (!p.o) semanas[s].total++;
    }
    itens.push({ ...p, valor: v, feito, falta, efeito, xp: ganhaXp, fechado });
  }
  if (semanaAtual) fechaSemana();
  aplicar(hoje);
  const de = inicioJanela(e, hoje);
  const xpEm = (ini, fim) => itens.reduce((t, p) => t + (p.fechado && p.d >= ini && p.d <= fim ? p.xp : 0), 0);
  const xp = xpEm(de, hoje);
  let recorde = Math.max(arq.rec || 1, nivel(xp).n);
  for (const s in semanas) { const fim = somaDias(s, 6); recorde = Math.max(recorde, nivel(xpEm(inicioJanela(e, somaDias(fim, 1)), fim)).n); }
  const variacao = Object.fromEntries(Object.keys(reino).map((k) => [k, reino[k] - (inicioSemana || reino)[k]]));
  const historico = Object.entries(semanas).filter(([s]) => s >= somaDias(segunda(hoje), -49)).map(([s, x]) => ({ s, ...x }));
  return { min, xp, itens, reino, variacao, estabilidade: media(reino), recorde, historico };
}

// O que saiu da janela do nível vira um resumo (a configuração no Notion tem tamanho limitado).
export function paraArquivar(e, mp, hoje, desde) {
  const ate = somaDias(segunda(inicioJanela(e, hoje)), -1); // sempre um domingo
  if (!(e?.l || []).some((p) => p.d <= ate)) return null;
  const imp = e.imp && { ...e.imp, vazias: (e.imp.vazias || []).filter((s) => s <= ate), zera: e.imp.zera <= ate ? e.imp.zera : undefined };
  const r = avaliar({ ...e, imp, l: e.l.filter((p) => p.d <= ate) }, mp, hoje, desde);
  return { ate, min: r.min, rec: r.recorde, reino: r.reino };
}

const PADRAO = { "Estudo": 60, "Leitura": 15, "Atividade física": 45, "Tela": 120 };
function duracao(cfg, a, d) {
  const meta = cfg.metas?.[a] || PADRAO[a];
  if (cfg.freq?.[a] || cfg.semanas?.[a]) return meta; // metas semanais não têm folga fixa
  const x = cfg.dias?.[a]?.[new Date(d + "T00:00:00Z").getUTCDay()];
  return x == null ? meta : x; // 0 = folga
}

// Força dos portais conforme a estabilidade: [portais a mais, fator de duração]
const forca = (est) => (est >= 80 ? [0, 1.1] : est >= 60 ? [1, 1] : est >= 35 ? [2, 1.15] : [3, 0.8]);

// Abre os portais do Sistema da semana (só de hoje em diante, uma vez por semana).
export function gerar(e, cfg, hoje, est = 50) {
  const s = segunda(hoje);
  if (e.off || e.g === s) return e;
  const q = e.prox && e.prox[0] <= s ? e.prox[1] : e.q ?? 3;
  const [mais, fator] = forca(est);
  const livres = 7 - dias(s, hoje), total = q + mais + EXTRA, n = Math.min(total, Math.round((total * livres) / 7));
  const areas = AREAS.slice(0, 3), semana = dias("2026-01-05", s) / 7, l = [...(e.l || [])];
  const escala = (m, f) => Math.min(1440, Math.round((m * f) / 5) * 5);
  for (let i = 0; i < n; i++) {
    const d = somaDias(hoje, Math.floor((i * livres) / n));
    for (let t = 0; t < 3; t++) {
      const a = AREAS[(semana + i + t) % AREAS.length], m = duracao(cfg, a, d);
      // em Tela o tempo é um teto: portal mais forte = limite menor; vale 30 min
      if (m > 0) { l.push({ i: `s${d}-${i}`, a, d, ...(a === "Tela" ? { m: Math.max(5, escala(m, 1 / fator)), v: 30 } : { m: escala(m, fator) }), s: 1 }); break; }
    }
  }
  const d = somaDias(hoje, livres - 1); // fim de semana: elite ou invasão
  const abertas = areas.filter((a) => duracao(cfg, a, d) > 0);
  if (est >= 80 && abertas.length) {
    const a = abertas[semana % abertas.length];
    l.push({ i: `e${d}`, a, d, m: escala(duracao(cfg, a, d), 1.5), s: 1, o: 1 });
  } else if (est < 35 && abertas.length > 1) {
    const a = abertas[semana % abertas.length], a2 = abertas[(semana + 1) % abertas.length];
    l.push({ i: `v${d}`, a, a2, d, m: duracao(cfg, a, d), m2: duracao(cfg, a2, d), s: 1, inv: 1 });
  }
  const out = { ...e, q, g: s, l };
  delete out.prox;
  return out;
}

// Metas de mês e de ano (minutos): quanto cada área pede hoje. m = 0 significa meta já cumprida.
// Conta só o que foi feito até ontem, para o alvo do dia não encolher enquanto você trabalha nele.
export function alvosDeMeta(periodo, mp, hoje) {
  const out = {}, ano = hoje.slice(0, 4), mes = hoje.slice(0, 7);
  const fimMes = new Date(Date.UTC(Number(ano), Number(hoje.slice(5, 7)), 0)).toISOString().slice(0, 10);
  for (const a of AREAS.slice(0, 3)) {
    for (const [p, ini, fim] of [["mes", mes + "-01", fimMes], ["ano", ano + "-01-01", ano + "-12-31"]]) {
      const meta = periodo?.[a]?.[p];
      if (!meta) continue;
      const feito = Object.entries(mp).reduce((t, [d, r]) => t + (d >= ini && d < hoje ? r[a] || 0 : 0), 0);
      const m = Math.min(1440, planoDePeriodo({ ini, fim, meta, feito, hoje }).porDia);
      if (!out[a] || m > out[a].m) out[a] = { m, p };
    }
  }
  return out;
}

// Áreas com meta de mês/ano trocam o sorteio semanal por um portal diário (id "m<data>-<área>").
export function porMetas(e, cfg, hoje, alvos) {
  if (e.off || !alvos) return e;
  const areas = AREAS.slice(0, 3).filter((a) => alvos[a]);
  if (!areas.length) return e;
  // sai o que foi sorteado para essas áreas (de hoje em diante); fuga, fenda e portal seu ficam
  const l = (e.l || []).filter((p) => !(p.s && !p.mt && !p.dv && !p.f && p.d >= hoje && (areas.includes(p.a) || areas.includes(p.a2))));
  for (const a of areas) {
    const id = `m${hoje}-${AREAS.indexOf(a)}`, pedido = Math.round(Number(alvos[a].m)), folga = duracao(cfg, a, hoje);
    if (!(pedido > 0) || !folga || l.some((p) => p.i === id) || JSON.stringify(cfg).length > 15000) continue;
    const m = Math.min(1440, folga * 2, Math.max(5, Math.ceil(pedido / 5) * 5)); // teto: o dobro da meta do dia
    l.push({ i: id, a, d: hoje, m, s: 1, mt: alvos[a].p === "ano" ? "ano" : "mes" });
  }
  return { ...e, l };
}

// Tarefas pendentes: vencidas, vencendo hoje ou colocadas no "Meu dia" de hoje.
export const tarefasPendentes = (tarefas, hoje) => (tarefas || [])
  .filter((t) => t.status !== "Feito" && ((t.venc && t.venc <= hoje) || (t.meuDia === hoje && t.ultima !== hoje)))
  .sort((a, b) => (a.venc || hoje).localeCompare(b.venc || hoje));

// Ações do usuário. Lança Error com mensagem legível quando a regra não permite.
export function agir(e0, b, cfg, hoje) {
  const nao = (m) => { throw new Error(m); };
  const e = { q: 3, ...e0, l: [...(e0?.l || [])] };
  const dataOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && somaDias(d, 0) === d;
  const i = e.l.findIndex((p) => p.i === b.id), p = e.l[i];
  if (b.acao === "ler") return e;
  if (b.acao === "sync") return fendas(porMetas(gerar(e, cfg, hoje, Number.isFinite(b.est) ? b.est : 50), cfg, hoje, b.alvos), cfg, hoje, b.devendo);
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
    if (p.inv) nao("Invasões são obrigatórias.");
    if (p.dv) nao("Fendas da dívida são obrigatórias.");
    if (p.d === hoje && !p.o) e.l[i] = { ...p, f: 1 }; else e.l.splice(i, 1);
  } else if (b.acao === "remarcar") {
    if (!p || p.r || p.f || p.inv || p.o || p.d <= hoje) nao("Só dá para remarcar uma vez, até a véspera.");
    if (!dataOk(b.d) || b.d < hoje || b.d === p.d || segunda(b.d) !== segunda(p.d)) nao("Escolha outro dia da mesma semana.");
    e.l[i] = { ...p, d: b.d, r: 1 };
  } else if (b.acao === "ajustes") {
    const q = Number(b.q);
    if (!Number.isInteger(q) || q < 1 || q > 7) nao("Escolha de 1 a 7 portais.");
    e.prox = [somaDias(segunda(hoje), 7), q];
  } else if (b.acao === "pausa") {
    const era = !!e.off;
    e.off = !!b.off;
    if (e.off && !era) {
      e.l = e.l.filter((x) => !x.s || x.d <= hoje);
      e.pausas = [...(e.pausas || []), [somaDias(hoje, 1), null]].slice(-20);
    } else if (!e.off && era) e.pausas = (e.pausas || []).map(([de, ate]) => [de, ate || hoje]);
  } else if (b.acao === "arquivar") {
    if (!dataOk(b.ate) || b.ate >= somaDias(segunda(hoje), -21) || !Number.isFinite(b.min) || !Number.isFinite(b.rec) || !b.reino) nao("Arquivo inválido.");
    const reino = Object.fromEntries(Object.values(INDICADORES).map((k) => [k, Math.min(100, Math.max(0, Number(b.reino[k]) || 0))]));
    e.arq = { ate: b.ate, min: b.min, rec: b.rec, reino };
    e.l = e.l.filter((x) => x.d > b.ate);
  } else nao("Ação desconhecida.");
  return e;
}
