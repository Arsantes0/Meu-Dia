// Cadência com folga (Fase 9 · Projeto Foco) — motor PURO das sequências "perdoáveis".
// Regra aprovada pelo dono (opção A): em QUALQUER janela de 7 dias corridos, até 1 dia sem
// registro é tolerado — a sequência continua (mas o dia livre NÃO soma pontos); a partir da
// 2ª falta dentro da mesma janela de 7 dias, a corrente se encerra naquele ponto e passa a
// contar uma nova corrida. Mesma proporção (1:7) vale para o Pedal, cuja unidade é a semana:
// até 1 semana sem saída tolerada a cada 7 semanas.
// Convenções: "corr" = corrida em curso terminando no último dia examinado; "best" = melhor
// corrida observada no mesmo histórico; datas em AAAA-MM-DD; nada toca DOM nem storage.
// Duas garantias de gentileza (decisões de implementação): faltas anteriores à PRIMEIRA
// atividade nunca penalizam (não existia corrida ainda); e depois de uma quebra a contagem
// recomeça limpa na próxima atividade (recuperação amigável, sem carregar dívidas antigas).

import { somaDias } from "../lib/datas.js";

export const FOLGA_PADRAO = { faltasMax: 1, janelaDias: 7 }; // decisão do dono · opção A

/** Núcleo compartilhado: recebe flags cronológicas (mais antigo → mais recente). */
function aplicada(flags, janela, faltasMax) {
  let cur = 0, best = 0;
  const fila = []; // posições das faltas DENTRO da corrida viva, crescentes; só as da janela atual
  for (let i = 0; i < flags.length; i++) {
    if (flags[i]) { cur++; if (cur > best) best = cur; }
    else if (cur > 0) { // fora de corrida viva (antes do início ou pós-quebra) a falta não conta
      fila.push(i);
      while (fila.length && fila[0] < i - janela + 1) fila.shift();
      if (fila.length > faltasMax) { cur = 0; fila.length = 0; } // 2ª falta na mesma janela: encerra a corrida
    }
  }
  return { cur, best };
}

/**
 * Corrida com folga para séries DIÁRIAS (Tempo, Leitura, Estudo).
 * @param {{ datas: string[], hoje: string, limiteDias?: number, faltasMax?: number, janelaDias?: number }} p
 * @returns {{ corr: number, best: number, ult: string|null }} corr=corrida atual, best=recorde, ult=última data ativa
 */
export function corridaComFolga(p = {}) {
  const datas = Array.isArray(p.datas) ? p.datas : [];
  const hoje = p.hoje;
  if (!hoje) return { corr: 0, best: 0, ult: null };
  const limiteDias = Number(p.limiteDias) || 366;       // horizonte de um ano (rotulado "recorde do ano")
  const faltasMax = Number(p.faltasMax ?? FOLGA_PADRAO.faltasMax);
  const janelaDias = Number(p.janelaDias ?? FOLGA_PADRAO.janelaDias);

  const set = new Set(datas.filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)));
  const base = new Date(hoje + "T00:00:00Z").getTime();
  const diaMs = 86400000;
  const flags = [];
  for (let off = -limiteDias; off <= 0; off++) {
    flags.push(set.has(new Date(base + off * diaMs).toISOString().slice(0, 10)));
  }
  const { cur, best } = aplicada(flags, janelaDias, faltasMax);
  const ult = [...set].reduce((mx, d) => (!mx || d > mx ? d : mx), null);
  return { corr: cur, best, ult };
}

/**
 * Corrida com folga para séries SEMANAIS (Pedal), na mesma proporção 1:7 (1 semana livre a cada 7).
 * Semana = seg–dom; conta a semana com PELO MENOS UMA saída. A semana corrente, mesmo vazia,
 * entra apenas como possível folga (não zera sozinha uma corrente viva).
 * @param {{ datas: string[], hoje: string, limiteSemanas?: number, faltasMax?: number, janelaSemanas?: number }} p
 * @returns {{ corr: number, best: number, ult: string|null }} corr/best em SEMANAS
 */
export function corridaSemanalComFolga(p = {}) {
  const datas = Array.isArray(p.datas) ? p.datas : [];
  const hoje = p.hoje;
  if (!hoje) return { corr: 0, best: 0, ult: null };
  const limiteSemanas = Number(p.limiteSemanas) || 52;
  const faltasMax = Number(p.faltasMax ?? FOLGA_PADRAO.faltasMax);
  const janelaSemanas = Number(p.janelaSemanas ?? 7);

  const set = new Set(datas.filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)));
  const dowHoje = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7; // segunda = 0
  const iniHoje = somaDias(hoje, -dowHoje); // segunda da semana corrente
  const flags = [];
  for (let k = limiteSemanas; k >= 0; k--) {
    const ini = somaDias(iniHoje, -7 * k);
    let tem = false;
    for (let j = 0; j < 7 && !tem; j++) tem = set.has(somaDias(ini, j));
    flags.push(tem);
  }
  const { cur, best } = aplicada(flags, janelaSemanas, faltasMax);
  const ult = [...set].reduce((mx, d) => (!mx || d > mx ? d : mx), null);
  return { corr: cur, best, ult };
}
