// Império: cada semana real é um mês do reino. Regras puras, usadas pelo Worker e pelo navegador.
import { somaDias } from "./datas.js";
import { INDICADORES, avaliar, pausado, segunda } from "./portais.js";

export const POP_INICIAL = 1000;
export const CONSTRUCOES = { Saber: "Escola", Cultura: "Biblioteca", Defesa: "Muralha", Ordem: "Torre do Relógio" };

export const crescer = (pop, est) =>
  Math.max(0, Math.round(est >= 80 ? pop * 1.04 : est >= 60 ? pop * 1.02 : est >= 35 ? pop * 1.005 : pop * 0.9 - 50));

// mes = meses encerrados; o mês em curso é o seguinte. 12 meses = 1 ano.
export const calendario = (mes) => ({ ano: Math.floor(mes / 12) + 1, mes: (mes % 12) + 1 });

const fundar = (inicio, antes = {}) => ({
  prox: inicio, mes: 0, pop: POP_INICIAL, tes: 0, obras: [], seq: {}, vazias: [],
  ruinas: antes.ruinas || [], rec: antes.rec || 0, quedas: antes.quedas || [], ...(antes.zera ? { zera: antes.zera } : {}),
});

// Fecha os meses (semanas seg–dom) já terminados. A semana pausada não conta.
export function avancar(e, mp, hoje, desde) {
  const atual = segunda(hoje);
  if (!e.imp) return fundar(atual);
  let imp = structuredClone(e.imp);
  for (let s = imp.prox, n = 0; s < atual && n < 104; s = somaDias(s, 7), n++) {
    const depois = somaDias(s, 7);
    imp.prox = depois;
    if (pausado(e, somaDias(s, 3))) continue;
    // semana sem nenhum registro em Estudo, Leitura, Atividade física ou Tela
    const ativa = [0, 1, 2, 3, 4, 5, 6].some((i) => Object.keys(mp[somaDias(s, i)] || {}).some((a) => a in INDICADORES));
    if (!ativa) imp.vazias = [...(imp.vazias || []), s].slice(-60);
    const r = avaliar({ ...e, imp, l: (e.l || []).filter((p) => p.d < depois) }, mp, depois, desde);
    const vitorias = r.itens.filter((p) => segunda(p.d) === s && !p.f && p.falta === 0).length;
    imp.mes++;
    imp.pop = crescer(imp.pop, r.estabilidade);
    imp.tes += Math.floor(imp.pop / 100) + 50 * vitorias;
    imp.rec = Math.max(imp.rec, imp.tes);
    for (const [ind, obra] of Object.entries(CONSTRUCOES)) {
      imp.seq[ind] = r.reino[ind] >= 70 ? (imp.seq[ind] || 0) + 1 : 0;
      if (imp.seq[ind] >= 4 && !imp.obras.includes(obra)) imp.obras.push(obra);
    }
    if (imp.pop === 0) { // o reino cai e outro é fundado, com os indicadores de volta a 50
      imp = fundar(depois, {
        rec: imp.rec, zera: depois,
        ruinas: [...new Set([...imp.ruinas, ...imp.obras])],
        quedas: [...imp.quedas, { meses: imp.mes, ate: somaDias(s, 6) }].slice(-5),
      });
    }
  }
  return imp;
}

// Confere o que veio do navegador antes de guardar.
export function limpaImperio(x) {
  const data = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && somaDias(d, 0) === d;
  const num = (v) => Math.min(1e9, Math.max(0, Math.round(Number(v)) || 0));
  const obras = (l) => Object.values(CONSTRUCOES).filter((o) => Array.isArray(l) && l.includes(o));
  if (!x || !data(x.prox) || segunda(x.prox) !== x.prox) return null;
  return {
    prox: x.prox, mes: num(x.mes), pop: num(x.pop), tes: num(x.tes), rec: num(x.rec), obras: obras(x.obras), ruinas: obras(x.ruinas),
    seq: Object.fromEntries(Object.values(INDICADORES).map((k) => [k, num(x.seq?.[k])])),
    vazias: (Array.isArray(x.vazias) ? x.vazias : []).filter(data).slice(-60),
    quedas: (Array.isArray(x.quedas) ? x.quedas : []).slice(-5).filter((q) => data(q?.ate)).map((q) => ({ meses: num(q.meses), ate: q.ate })),
    ...(data(x.zera) ? { zera: x.zera } : {}),
  };
}
