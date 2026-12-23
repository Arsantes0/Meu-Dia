// Regras das metas: dias e semanas cumpridas, sequências, quebras, saldos e estado de cada dia.
import { PROD } from "./config.js";
import { addDias, dow, dsem, inicioSemana, maxD, minD } from "./datas.js";
import { S } from "./estado.js";

// freq[c] = N (1 a 6): meta SEMANAL, "N vezes por semana em qualquer dia"; vazio/0 = meta por dia.
// Nas contas por dia, uma categoria semanal conta como folga (meta 0): não quebra sequência diária nem entra em dias esperados.
export const ehSem = (c) => (S.freq[c] || 0) > 0;
// Semana livre (flexível): um total de minutos na semana, distribuído como quiser — sem exigência por dia.
export const ehLivre = (c) => (S.semanas?.[c] || 0) > 0;
export const ehSemanal = (c) => ehSem(c) || ehLivre(c);
export const minLivre = (c) => Number(S.semanas?.[c]) || 0;
// "Não cabe mais" na semana livre: só quando os minutos que faltam passam dos minutos que restam de hoje até domingo.
export const naoCabeNaSemana = (faltam, hoje) => faltam > (7 - dsem(hoje)) * 1440;
export const metaDia = (c, d) => { if (ehSemanal(c)) return 0; const v = S.diasMeta[c]?.[dow(d)]; return v == null ? (S.metas[c] || 1) : v; }; // 0 = folga

// Uma "vez" = um dia com pelo menos metas[c] minutos na categoria. Conta de s (segunda) até o domingo, ou até hoje.
export const vz = (n) => (n === 1 ? "vez" : "vezes");
export const vezesSem = (mp, c, s, hoje) => { let n = 0; for (let d = s; d <= minD(addDias(s, 6), hoje); d = addDias(d, 1)) if ((mp[d]?.[c] || 0) >= S.metas[c]) n++; return n; };
export const primeiroIni = (a) => addDias(a, (7 - dsem(a)) % 7); // primeira segunda-feira em/depois de a
// Vezes cumpridas / vezes na meta, nas semanas que COMEÇAM entre a e b. Semana em andamento sem a meta ainda não conta;
// semana que começou antes do 1º registro fica de fora.
function taxaSem(mp, c, a, b, d0, hoje) {
  const n = S.freq[c]; let ok = 0, tot = 0;
  for (let s = primeiroIni(a); s <= minD(b, hoje); s = addDias(s, 7)) {
    if (s < d0) continue;
    const v = Math.min(vezesSem(mp, c, s, hoje), n);
    if (addDias(s, 6) >= hoje && v < n) continue;
    ok += v; tot += n;
  }
  return { ok, n: tot, pct: tot ? Math.round((ok / tot) * 100) : null, sem: true };
}
// Sequência em SEMANAS cumpridas. A semana atual ainda não cumprida não quebra a sequência.
function seqSem(mp, c, d0, hoje) {
  const n = S.freq[c]; let run = 0, max = 0;
  for (let s = primeiroIni(d0); s <= hoje; s = addDias(s, 7)) {
    if (vezesSem(mp, c, s, hoje) >= n) { run++; if (run > max) max = run; }
    else if (addDias(s, 6) >= hoje) continue;
    else run = 0;
  }
  return { atual: run, max, un: "sem" };
}
function quebrasSem(mp, c, d0, hoje) {
  const n = S.freq[c], q = []; let run = 0;
  for (let s = primeiroIni(d0); s <= hoje; s = addDias(s, 7)) {
    const v = vezesSem(mp, c, s, hoje);
    if (v >= n) run++;
    else if (addDias(s, 6) >= hoje) continue;
    else { if (run > 0) q.push({ d: s, perdida: run, v, m: n, sem: true }); run = 0; }
  }
  return q;
}

// Dias com meta batida: ignora folgas, dias antes do 1º registro e o dia de hoje enquanto ainda não bateu
function taxaMeta(mp, c, a, b, d0, hoje) {
  let ok = 0, n = 0;
  for (let d = maxD(a, d0); d <= minD(b, hoje); d = addDias(d, 1)) {
    const m = metaDia(c, d);
    if (m === 0) continue;
    const bateu = (mp[d]?.[c] || 0) >= m;
    if (d === hoje && !bateu) continue;
    n++; if (bateu) ok++;
  }
  return { ok, n, pct: n ? Math.round((ok / n) * 100) : null };
}
export const taxa = (mp, c, a, b, d0, hoje) => (ehLivre(c) ? taxaLivre(mp, c, a, b, d0, hoje) : ehSem(c) ? taxaSem(mp, c, a, b, d0, hoje) : taxaMeta(mp, c, a, b, d0, hoje));

function taxaLivre(mp, c, a, b, d0, hoje) {
  const T = minLivre(c); let ok = 0, tot = 0, min = 0;
  for (let s = primeiroIni(a); s <= minD(b, hoje); s = addDias(s, 7)) {
    if (s < d0) continue;
    const fim = minD(addDias(s, 6), hoje);
    let feito = 0; for (let d = s; d <= fim; d = addDias(d, 1)) feito += mp[d]?.[c] || 0;
    if (addDias(s, 6) >= hoje && feito < T) continue; // semana corrente ainda dá tempo
    tot++; min += feito; if (feito >= T) ok++;
  }
  // livre: true e feito/alvo (minutos) deixam a tela mostrar o total da semana, não "vezes"
  // pct = % do alvo em minutos (limitado a 100): semana com progresso não vira 0% só por não ter fechado o alvo
  return { ok, n: tot, pct: tot ? Math.min(100, Math.round((min / (T * tot)) * 100)) : null, sem: true, livre: true, feito: min, alvo: T * tot };
}
// Progresso da semana livre EM ANDAMENTO (a semana que contém hoje, de a até hoje): minutos feitos até agora × alvo.
export function progressoLivre(mp, c, a, hoje) {
  const T = minLivre(c); let feito = 0;
  for (let d = a; d <= hoje; d = addDias(d, 1)) feito += mp[d]?.[c] || 0;
  return { ok: feito >= T ? 1 : 0, n: 1, pct: T ? Math.min(100, Math.round((feito / T) * 100)) : 0, sem: true, livre: true, andamento: feito < T, feito, alvo: T };
}

// Saldo de Tela: limite x dias REGISTRADOS - uso (positivo = sobrou). "Não registrei" é diferente de "usei zero":
// dia sem lançamento fica fora da conta e, se for anterior a hoje, é contado em `falta`.
export function saldoTela(mp, a, b, d0, hoje = b) {
  const lim = S.metas["Tela"] || 1;
  let uso = 0, dias = 0, acima = 0, falta = 0;
  for (let d = maxD(a, d0); d <= b; d = addDias(d, 1)) {
    const v = mp[d]?.["Tela"];
    if (v === undefined) { if (d < hoje) falta++; continue; }
    uso += v; dias++; if (v > lim) acima++;
  }
  return { uso, dias, acima, falta, saldo: lim * dias - uso };
}

// Saldo das categorias produtivas: feito - meta dos dias do período (folgas têm meta 0). Positivo = acima da meta.
// Meta semanal (N× por semana, mín. X min): a meta do período é N × X minutos por semana, proporcional aos dias
// do período (7 dias = 1 semana cheia), para que semana parcial/mês também tenham saldo comparável.
export function saldoCat(mp, c, a, b, d0) {
  if (ehSem(c) || ehLivre(c)) {
    let feito = 0, dias = 0;
    for (let d = maxD(a, d0); d <= b; d = addDias(d, 1)) { feito += mp[d]?.[c] || 0; dias++; }
    const porSemana = ehLivre(c) ? minLivre(c) : S.freq[c] * (S.metas[c] || 1);
    const meta = Math.round((porSemana * dias) / 7);
    return { feito, meta, dias, abaixo: 0, saldo: feito - meta, sem: true, livre: ehLivre(c) };
  }
  let feito = 0, meta = 0, dias = 0, abaixo = 0;
  for (let d = maxD(a, d0); d <= b; d = addDias(d, 1)) {
    const m = metaDia(c, d), v = mp[d]?.[c] || 0; feito += v; meta += m; dias++;
    if (m > 0 && v < m) abaixo++;
  }
  return { feito, meta, dias, abaixo, saldo: feito - meta };
}

// Minutos feitos na semana que começa em s (segunda), até o domingo ou até hoje
export const minSemana = (mp, c, s, hoje) => { let t = 0; for (let d = s; d <= minD(addDias(s, 6), hoje); d = addDias(d, 1)) t += mp[d]?.[c] || 0; return t; };
// Pausas na sequência de semanas livres cumpridas (a semana corrente ainda não cumprida não quebra)
function quebrasLivre(mp, c, d0, hoje) {
  const T = minLivre(c), q = []; let run = 0;
  for (let s = primeiroIni(d0); s <= hoje; s = addDias(s, 7)) {
    const v = minSemana(mp, c, s, hoje);
    if (v >= T) run++;
    else if (addDias(s, 6) >= hoje) continue;
    else { if (run > 0) q.push({ d: s, perdida: run, v, m: T, sem: true, livre: true }); run = 0; }
  }
  return q;
}
function seqLivre(mp, c, d0, hoje) {
  const T = minLivre(c); let run = 0, max = 0;
  for (let s = primeiroIni(d0); s <= hoje; s = addDias(s, 7)) {
    const fim = minD(addDias(s, 6), hoje);
    let feito = 0; for (let d = s; d <= fim; d = addDias(d, 1)) feito += mp[d]?.[c] || 0;
    if (feito >= T) { run++; if (run > max) max = run; }
    else if (addDias(s, 6) >= hoje) continue;
    else run = 0;
  }
  return { atual: run, max, un: "sem" };
}

export function seqInfo(mp, c, d0, hoje) {
  if (ehLivre(c)) return seqLivre(mp, c, d0, hoje);
  if (ehSem(c)) return seqSem(mp, c, d0, hoje);
  let run = 0, max = 0, faltas = 0;
  // Se a janela começa no meio da semana, a tolerância dessa 1ª semana parcial é proporcional aos dias restantes
  if (dsem(d0) !== 0) faltas = S.tol - Math.floor((S.tol * (7 - dsem(d0))) / 7);
  for (let d = d0; d <= hoje; d = addDias(d, 1)) {
    if (dsem(d) === 0) faltas = 0;
    const m = metaDia(c, d);
    if (m === 0) continue;                                   // folga: não conta nem quebra
    if ((mp[d]?.[c] || 0) >= m) { run++; if (run > max) max = run; }
    else if (d === hoje) continue;                           // hoje ainda pode bater a meta
    else if (faltas < S.tol) faltas++;                         // falta tolerada
    else run = 0;
  }
  return { atual: run, max };
}

// Mesma regra de seqInfo, mas devolve cada quebra com a causa
export function quebrasSeq(mp, c, d0, hoje) {
  if (ehLivre(c)) return quebrasLivre(mp, c, d0, hoje);
  if (ehSem(c)) return quebrasSem(mp, c, d0, hoje);
  let run = 0, faltas = 0; const q = [];
  if (dsem(d0) !== 0) faltas = S.tol - Math.floor((S.tol * (7 - dsem(d0))) / 7);
  for (let d = d0; d <= hoje; d = addDias(d, 1)) {
    if (dsem(d) === 0) faltas = 0;
    const m = metaDia(c, d); if (m === 0) continue;
    const v = mp[d]?.[c] || 0;
    if (v >= m) run++;
    else if (d === hoje) continue;
    else if (faltas < S.tol) faltas++;
    else { if (run > 0) q.push({ d, perdida: run, v, m }); run = 0; }
  }
  return q;
}
// meta de um dia: folga (meta 0) · em dia (bateu) · em andamento (hoje, ainda dá tempo) · atrasada
export const estadoDia = (v, ref, d, hoje) => (ref === 0 ? "folga" : v >= ref ? "ok" : d === hoje ? "andamento" : "atrasada");

// Estado SEMANAL de uma categoria "N× por semana": olha o progresso dentro da semana
// (mesma regra da aba Hoje): conta as vezes cumpridas até o dia e verifica se ainda cabe cumprir.
const estadoSemanaCat = (mp, c, d, hoje) => {
  const n = S.freq[c] || 1, mn = S.metas[c] || 1;
  const ini = inicioSemana(d), fim = addDias(ini, 6);   // segunda a domingo
  const fechado = fim < hoje;                          // semana já encerrou antes de hoje?
  // dia passado da semana corrente: vale o resultado da semana até hoje
  if (!fechado && d < hoje) return estadoSemanaCat(mp, c, hoje, hoje);
  const ate = fechado ? fim : d < hoje ? d : hoje;
  let cnt = 0;
  for (let x = ini; x <= ate; x = addDias(x, 1)) if ((mp[x]?.[c] || 0) >= mn) cnt++;
  if (fechado) return cnt >= n ? "ok" : "atrasada";    // semana fechada: vale o resultado final
  const faltam = Math.max(0, n - cnt);
  const restoDias = 6 - dsem(d) + ((mp[d]?.[c] || 0) >= mn ? 0 : 1);
  return faltam === 0 ? "ok" : faltam > restoDias ? "atrasada" : "andamento";
};

// Estado de uma categoria em SEMANA LIVRE (total de minutos na semana, em qualquer dia): vale o total da semana até hoje.
// Bateu o total = em dia; semana encerrada sem bater = atrasada; semana em curso sem bater = em andamento.
const estadoSemanaLivre = (mp, c, d, hoje) => {
  const ini = inicioSemana(d), fim = addDias(ini, 6), ate = fim < hoje ? fim : hoje;
  let tot = 0;
  for (let x = ini; x <= ate; x = addDias(x, 1)) tot += mp[x]?.[c] || 0;
  return tot >= minLivre(c) ? "ok" : fim < hoje ? "atrasada" : "andamento";
};

// Junta o estado da soma das metas por dia (sem mudança para quem usa meta diária) com o
// estado das categorias semanais (N×/semana): prevalece o mais grave (atrasada > andamento > ok > folga).
// "Em andamento" de meta semanal só aparece em dia sem meta diária (se há meta por dia, ela é que vale).
export const estadoDiaCombinado = (base, mp, d, hoje) => {
  const peso = { atrasada: 3, andamento: 2, ok: 1, folga: 0 };
  let k = base;
  for (const c of PROD) if (ehSemanal(c)) {
    const s = ehLivre(c) ? estadoSemanaLivre(mp, c, d, hoje) : estadoSemanaCat(mp, c, d, hoje);
    if (s === "andamento" && d !== hoje && base !== "folga") continue;
    if (peso[s] > peso[k]) k = s;
  }
  return k;
};
// Configuração enviada ao servidor (compacta: só guarda exceções por dia que existem).
// A meta diária de páginas e as metas de leitura não vão aqui: o servidor mantém o que já está salvo.
export function cfgPayload() {
  const dias = {};
  for (const c of PROD) { const a = S.diasMeta[c]; if (Array.isArray(a) && a.some((v) => v != null)) dias[c] = a; }
  const fr = {}; for (const c of PROD) if ((S.freq[c] || 0) > 0) fr[c] = S.freq[c];
  const fl = {}; for (const c of PROD) if ((S.semanas?.[c] || 0) > 0) fl[c] = S.semanas[c];
  const periodo = {};
  for (const c of PROD) { const o = S.periodo?.[c] || {}, r = {}; if (o.mes > 0) r.mes = o.mes; if (o.ano > 0) r.ano = o.ano; if (Object.keys(r).length) periodo[c] = r; }
  return { metas: S.metas, dias, tol: S.tol, freq: fr, periodo, semanas: fl };
}
