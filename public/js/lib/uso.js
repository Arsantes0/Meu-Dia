// Medição LOCAL de uso do app (instrumentação da Fase 1 · Projeto Foco).
// Registra, no aparelho (e sincroniza pelo lib/uso-sync.js), dois números por dia:
//   1. dias ativos — houve pelo menos uma ação até as 22h (critério north-star);
//   2. tempo até a primeira ação — minutos decorridos desde a meia-noite local.
// Sem telemetria externa: a única cópia fora do aparelho vai para a base do próprio dono no Notion.
// Funções de cálculo são puras (recebem dados, devolvem números); só a leitura/gravação toca o localStorage.
import { ls } from "./ls.js";
import { somaDias } from "./datas.js";

const K_DIAS = "uso_dias";        // { "AAAA-MM-DD": { pri: ISO|null, ult: ISO|null, n: number } }
const MANTER_DIAS = 120;          // retenção do histórico local (~4 meses)
export const LIMITE_ATIVO_HORA = 22;   // dia ativo = primeira ação até as 22h (inclusive)

// Fuso fixo de São Paulo, igual ao resto do app (hojeBR, janelas de análise).
// O Brasil não tem horário de verão desde 2019, então o deslocamento é constante: −3h.
const OFFSET_SP_MS = -3 * 3600 * 1000;

const fmtDataSP = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD

/** Data (AAAA-MM-DD) de um instante, no fuso de São Paulo. */
export function dataDe(tsMs) {
  return fmtDataSP.format(new Date(tsMs));
}

/** Dia corrente em São Paulo — mesma referência de "hoje" usada pelas páginas. */
export function hojeSP() {
  return dataDe(Date.now());
}

/** Milissegundos do instante até a meia-noite (00:00) do dia civil correspondente em SP. */
function meiaNoiteSpMs(tsMs) {
  const d = new Date(tsMs + OFFSET_SP_MS); // campos UTC deste objeto == relógio de SP
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - OFFSET_SP_MS;
}

// ---------- armazenamento local ----------

/** Lê o diário de uso (sempre um objeto válido). */
export function lerLog() {
  const v = ls.get(K_DIAS, {});
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}

export function gravarLog(log) {
  const corte = somaDias(hojeSP(), -MANTER_DIAS);
  for (const d of Object.keys(log)) if (d < corte) delete log[d];
  ls.set(K_DIAS, log);
}

/**
 * Marca uma ação do usuário (uma gravação bem-sucedida, por exemplo).
 * Idempotente por dia: mantém a PRIMEIRA ação (hora da abertura efetiva do dia),
 * atualiza a última e incrementa o contador de eventos. Devolve a entrada do dia.
 * O bucket horário (`hr`) alimenta a Faixa do Dia (Fase 5) — presença hora a hora.
 */
export function registrarAcao(tsMs) {
  const ts = Number.isFinite(Number(tsMs)) ? Number(tsMs) : Date.now();
  const log = lerLog();
  const data = dataDe(ts);
  const dia = { ...(log[data] || {}) };
  const iso = new Date(ts).toISOString();
  if (!dia.pri) dia.pri = iso;                 // primeira ação do dia — o marcador que interessa
  dia.ult = iso;
  dia.n = (Number(dia.n) || 0) + 1;
  const hr = Math.max(0, Math.min(23, new Date(ts + OFFSET_SP_MS).getUTCHours())); // hora em SP
  dia.hr = Object.assign({}, dia.hr || {});
  dia.hr[String(hr)] = (Number(dia.hr[String(hr)]) || 0) + 1;
  log[data] = dia;
  gravarLog(log);                              // inclui a poda automática do histórico antigo
  return log[data];
}

// ---------- cálculos puros ----------

/** O dia conta como ATIVO? (primeira ação registrada até as 22h — fronteira inclusiva) */
export function ehDiaAtivo(entry, limiteHora = LIMITE_ATIVO_HORA) {
  if (!entry || !entry.pri) return false;
  const t = new Date(entry.pri).getTime();
  if (!Number.isFinite(t)) return false;
  return t - meiaNoiteSpMs(t) <= limiteHora * 3600 * 1000;
}

/** Minutos entre a meia-noite local (SP) e a primeira ação do dia; null se não há registro. */
export function minutosAtePrimeiraAcao(entry) {
  if (!entry || !entry.pri) return null;
  const t = new Date(entry.pri).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.round((t - meiaNoiteSpMs(t)) / 60000);
}

/** Sequência atual de dias ativos: conta de hoje para trás.
 *  Se hoje ainda está em aberto (sem marcação válida), mede até ontem — dia em curso não quebra série. */
export function sequenciaAtiva(log = {}, hoje = hojeSP()) {
  const ativaEm = (d) => ehDiaAtivo(log[d]);
  const ancoragem = ativaEm(hoje) ? hoje : somaDias(hoje, -1);
  let qtd = 0;
  for (let i = 0; i < 366; i++) {
    if (ativaEm(somaDias(ancoragem, -i))) qtd++;
    else break;
  }
  return qtd;
}

/** Resumo dos últimos `janela` dias (usado pelas próximas fases — Pulso/Faixa do Dia). */
export function resumoUso({ log = {}, hoje = hojeSP(), janela = 14 } = {}) {
  let registrados = 0, ativos = 0;
  const tempos = [];
  for (let i = 0; i < janela; i++) {
    const d = somaDias(hoje, -i);
    const e = log[d];
    if (!e) continue;
    registrados++;
    if (ehDiaAtivo(e)) {
      ativos++;
      const m = minutosAtePrimeiraAcao(e);
      if (m !== null) tempos.push(m); // mediana sempre refere-se aos dias ATIVOS
    }
  }
  return {
    janela,
    registrados,
    ativos,
    pctAtivos: janela > 0 ? Math.round((ativos / janela) * 100) : 0,
    sequenciaAtual: sequenciaAtiva(log, hoje),
    medianaMinutosAtePrimeira: tempos.length
      ? (() => { const s = [...tempos].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); })()
      : null,
  };
}

/** Contagem de ações POR HORA (relógio de SP) de um dia — vetor de 24 posições, índice = hora.
 *  Alimentava a Faixa do Dia; tolerante a entradas antigas sem `hr` (devolve zeros). */
export function horasDoDia({ log = {}, hoje = hojeSP() } = {}) {
  const e = log[hoje];
  const out = Array(24).fill(0);
  if (e && e.hr && typeof e.hr === "object") {
    for (const [h, c] of Object.entries(e.hr)) {
      const hi = Number(h);
      if (Number.isInteger(hi) && hi >= 0 && hi < 24 && Number.isFinite(c)) out[hi] = Number(c);
    }
  }
  return out;
}
