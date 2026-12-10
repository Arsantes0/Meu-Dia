// Camada de dados puros do Pedal (funções determinísticas, testáveis fora do navegador).
import { somaDias } from "../lib/datas.js";

export const diaDe = (s) => String(s.data || "").slice(0, 10);
export const kmDo = (s) => Number(s.distancia) || 0;
export const minDo = (s) => Number(s.duracao) || 0;

const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay(); // 0 = domingo
// Segunda-feira da semana da data (semana seg–dom, igual ao resto do app)
export const segundaDe = (d) => {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() - ((dow(d) + 6) % 7));
  return x.toISOString().slice(0, 10);
};

// Mapa data → saídas daquele dia
export function porDia(saidas) {
  const m = {};
  for (const s of saidas) { const d = diaDe(s); if (!d) continue; (m[d] = m[d] || []).push(s); }
  return m;
}

// Totais de um intervalo inclusivo
export function totalPeriodo(saidas, ini, fim) {
  let km = 0, min = 0, n = 0;
  for (const s of saidas) { const d = diaDe(s); if (!d || d < ini || d > fim) continue; km += kmDo(s); min += minDo(s); n++; }
  return { km, min, n };
}

// Dias com pelo menos uma saída no intervalo
export function diasComSaida(saidas, ini, fim) {
  const set = new Set();
  for (const s of saidas) { const d = diaDe(s); if (d && d >= ini && d <= fim) set.add(d); }
  return set.size;
}

// Semanas seg–dom (da mais antiga para a mais recente), incluindo a atual
export function semanasLista(saidas, hoje, nSem = 12) {
  const out = [];
  for (let k = 0; k < nSem; k++) {
    const ini = somaDias(segundaDe(hoje), -7 * k);
    const fim = somaDias(ini, 6);
    let km = 0, min = 0, n = 0;
    for (const s of saidas) { const d = diaDe(s); if (d && d >= ini && d <= fim) { km += kmDo(s); min += minDo(s); n++; } }
    out.push({ ini, fim, km, min, n });
  }
  return out.reverse();
}

// Velocidade média (km/h) a partir dos totais
export function velMediaKmH(tot) { return tot.min > 0 ? tot.km / (tot.min / 60) : null; }

// Esforço percebido médio no intervalo (ponderado pela duração; nulo quando não há percepção registrada)
export function esforcoMedio(saidas, ini, fim) {
  let soma = 0, peso = 0, n = 0;
  for (const s of saidas) {
    const d = diaDe(s);
    if (!d || d < ini || d > fim) continue;
    const p = Number(s.percepcao);
    if (!Number.isFinite(p) || p < 1 || p > 10) continue;
    const w = minDo(s) || 1;
    soma += p * w; peso += w; n++;
  }
  return { avg: peso > 0 ? soma / peso : null, n };
}

// FC média ponderada pela duração
export function fcMedio(saidas, ini, fim) {
  let soma = 0, peso = 0;
  for (const s of saidas) {
    const d = diaDe(s);
    if (!d || d < ini || d > fim || !s.fc) continue;
    soma += s.fc * minDo(s); peso += minDo(s);
  }
  return peso > 0 ? Math.round(soma / peso) : null;
}

// Maior saída do período (por distância)
export function maiorSaida(saidas, ini, fim) {
  let melhor = null;
  for (const s of saidas) {
    const d = diaDe(s);
    if (!d || d < ini || d > fim) continue;
    if (!melhor || kmDo(s) > kmDo(melhor)) melhor = s;
  }
  return melhor;
}

// Semanas fechadas (sem a atual, que ainda está em curso)
export function semanasFechadas(saidas, hoje, nSem = 53) {
  const iniAtual = segundaDe(hoje);
  return semanasLista(saidas, hoje, nSem).filter((w) => w.fim < iniAtual);
}

// Sequência atual de semanas fechadas batendo a meta (de trás para frente)
export function streakSemanas(saidas, metaKm, hoje) {
  if (!metaKm) return 0;
  const fs = semanasFechadas(saidas, hoje);
  let c = 0;
  for (let i = fs.length - 1; i >= 0; i--) { if (fs[i].km >= metaKm) c++; else break; }
  return c;
}

// Quantas das últimas N semanas fechadas bateram a meta
export function semanasBatidas(saidas, metaKm, hoje, n = 12) {
  const fs = semanasFechadas(saidas, hoje, n + 1).slice(-n);
  const ok = fs.filter((w) => w.km >= metaKm).length;
  return { ok, n: fs.length };
}

// Data inicial de uma janela ("Tudo" começa no primeiro registro, nunca antes de ~400 dias)
export function iniJanela(hoje, jan) {
  return jan > 0 ? somaDias(hoje, -(jan - 1)) : "0000-01-01";
}

// Semana corrente (mesmo parcialmente)
export function semanaCorrente(saidas, hoje) {
  const l = semanasLista(saidas, hoje, 1);
  return l[l.length - 1];
}
