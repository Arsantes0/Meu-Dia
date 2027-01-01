// Império: cada semana real é um mês do reino. Regras puras, usadas pelo Worker e pelo navegador.
import { somaDias } from "./datas.js";
import { INDICADORES, avaliar, pausado, segunda } from "./portais.js";

export const POP_INICIAL = 1000;
export const CONSTRUCOES = { Saber: "Escola", Cultura: "Biblioteca", Defesa: "Muralha", Ordem: "Torre do Relógio" };

export const crescer = (pop, est) =>
  Math.max(0, Math.round(est >= 80 ? pop * 1.04 : est >= 60 ? pop * 1.02 : est >= 35 ? pop * 1.005 : pop * 0.9 - 50));

// Título do reino pela população e quanto falta para o próximo.
export const TITULOS = [[0, "Acampamento"], [500, "Aldeia"], [1200, "Vila"], [2000, "Cidade"], [3500, "Capital"], [6000, "Império"]];
export function tituloDe(pop) {
  const i = TITULOS.findLastIndex(([min]) => pop >= min), prox = TITULOS[i + 1];
  return { nome: TITULOS[i][1], proximo: prox?.[1] || null, falta: prox ? prox[0] - pop : 0 };
}

// mes = meses encerrados; o mês em curso é o seguinte. 12 meses = 1 ano.
export const calendario = (mes) => ({ ano: Math.floor(mes / 12) + 1, mes: (mes % 12) + 1 });

const fundar = (inicio, antes = {}) => ({
  prox: inicio, mes: 0, pop: POP_INICIAL, tes: 0, obras: [], seq: {}, vazias: [],
  ruinas: antes.ruinas || [], rec: antes.rec || 0, quedas: antes.quedas || [],
  ...(antes.zera ? { zera: antes.zera } : {}), ...(antes.vistos ? { vistos: antes.vistos } : {}), ...(antes.v ? { v: antes.v } : {}),
});

// Resultado de um portal: "v" vitória, "d" derrota, "f" fuga; null = ainda em aberto.
export function resultadoDe(p, hoje) {
  if (p.f) return "f";
  // Tela é um limite: só dá para vencer quando o dia acaba
  if (p.falta === 0 && (p.d < hoje || (p.d === hoje && p.a !== "Tela"))) return "v";
  return p.d < hoje && p.falta > 0 ? "d" : null;
}

// [habitantes, moedas] que o portal soma ou tira.
export function efeitoPortal(p, res) {
  if (res === "v") return p.inv ? [30, 100] : p.o ? [25, 75] : [10, 50];
  if (p.o) return [0, 0]; // elite é opcional
  if (res === "f") return [-15, 0];
  return [-Math.max(1, Math.round((p.inv ? 60 : 20) * p.falta)), 0];
}

// O reino cai e outro é fundado; os indicadores voltam a 50 na semana seguinte.
function cair(imp, dia) {
  const depois = somaDias(segunda(dia), 7);
  return fundar(depois, {
    ...imp, zera: depois,
    ruinas: [...new Set([...imp.ruinas, ...imp.obras])],
    quedas: [...imp.quedas, { meses: imp.mes, ate: dia }].slice(-5),
  });
}

// Aplica os portais anteriores a "limite" que ainda não contaram.
function contar(imp, itens, limite, hoje) {
  for (const p of [...itens].sort((a, b) => a.d.localeCompare(b.d))) {
    const res = resultadoDe(p, hoje), antes = imp.vistos[p.i];
    // uma derrota vira vitória se o registro atrasado for lançado depois
    if (p.d >= limite || !res || (antes && antes[0] !== "-" && !(antes[0] === "d" && res === "v"))) continue;
    if (imp.zera && p.d < imp.zera) { imp.vistos[p.i] = ["-", 0, 0]; continue; } // era do reino que caiu
    if (antes) { imp.pop = Math.max(0, imp.pop - antes[1]); imp.tes = Math.max(0, imp.tes - antes[2]); }
    const [hab, moedas] = efeitoPortal(p, res), pop = Math.max(0, imp.pop + hab);
    imp.vistos[p.i] = [res, pop - imp.pop, moedas];
    imp.pop = pop;
    imp.tes += moedas;
    imp.rec = Math.max(imp.rec, imp.tes);
    if (!imp.pop) imp = cair(imp, p.d);
  }
  return imp;
}

// Conta os portais e fecha os meses (semanas seg–dom) já terminados. A semana pausada não conta.
export function avancar(e, mp, hoje, desde) {
  const atual = segunda(hoje);
  let imp = e.imp ? structuredClone(e.imp) : fundar(atual);
  const itens = avaliar(e, mp, hoje, desde).itens;
  // portais antigos (marcados "-" até a V219) também entram na história, uma única vez
  imp.vistos ??= {};
  for (let s = imp.prox, n = 0; s < atual && n < 104; s = somaDias(s, 7), n++) {
    const depois = somaDias(s, 7);
    imp = contar(imp, itens, depois, hoje);
    if (imp.prox > s) continue; // o reino caiu nesta semana
    imp.prox = depois;
    if (pausado(e, somaDias(s, 3))) continue;
    // semana sem nenhum registro em Estudo, Leitura, Atividade física ou Tela
    const ativa = [0, 1, 2, 3, 4, 5, 6].some((i) => Object.keys(mp[somaDias(s, i)] || {}).some((a) => a in INDICADORES));
    if (!ativa) imp.vazias = [...(imp.vazias || []), s].slice(-60);
    const r = avaliar({ ...e, imp, l: (e.l || []).filter((p) => p.d < depois) }, mp, depois, desde);
    imp.mes++;
    imp.pop = crescer(imp.pop, r.estabilidade);
    imp.tes += Math.floor(imp.pop / 100);
    imp.rec = Math.max(imp.rec, imp.tes);
    for (const [ind, obra] of Object.entries(CONSTRUCOES)) {
      imp.seq[ind] = r.reino[ind] >= 70 ? (imp.seq[ind] || 0) + 1 : 0;
      if (imp.seq[ind] >= 4 && !imp.obras.includes(obra)) imp.obras.push(obra);
    }
    if (!imp.pop) imp = cair(imp, somaDias(s, 6));
  }
  imp = contar(imp, itens, somaDias(hoje, 1), hoje);
  const guardados = new Set((e.l || []).map((p) => p.i));
  imp.vistos = Object.fromEntries(Object.entries(imp.vistos).filter(([i]) => guardados.has(i)));
  if (JSON.stringify(imp) !== JSON.stringify(e.imp)) imp.v = (e.imp?.v || 0) + 1;
  return imp;
}

// Confere o que veio do navegador antes de guardar.
export function limpaImperio(x) {
  const data = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && somaDias(d, 0) === d;
  const num = (v) => Math.min(1e9, Math.max(0, Math.round(Number(v)) || 0));
  const sinal = (v) => Math.min(1e9, Math.max(-1e9, Math.round(Number(v)) || 0));
  const obras = (l) => Object.values(CONSTRUCOES).filter((o) => Array.isArray(l) && l.includes(o));
  if (!x || !data(x.prox) || segunda(x.prox) !== x.prox) return null;
  return {
    prox: x.prox, mes: num(x.mes), pop: num(x.pop), tes: num(x.tes), rec: num(x.rec), obras: obras(x.obras), ruinas: obras(x.ruinas),
    seq: Object.fromEntries(Object.values(INDICADORES).map((k) => [k, num(x.seq?.[k])])),
    vazias: (Array.isArray(x.vazias) ? x.vazias : []).filter(data).slice(-60),
    quedas: (Array.isArray(x.quedas) ? x.quedas : []).slice(-5).filter((q) => data(q?.ate)).map((q) => ({ meses: num(q.meses), ate: q.ate })),
    v: num(x.v),
    vistos: Object.fromEntries(Object.entries(x.vistos || {}).slice(-150)
      .filter(([i, a]) => /^[a-z0-9-]{1,40}$/i.test(i) && Array.isArray(a) && ["v", "d", "f", "-"].includes(a[0]))
      .map(([i, a]) => [i, [a[0], sinal(a[1]), sinal(a[2])]])),
    ...(data(x.zera) ? { zera: x.zera } : {}),
  };
}
