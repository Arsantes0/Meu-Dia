// Impulso: sequência de dias, comparação com a semana anterior e mensagens de incentivo.
// A parte de cálculo é pura (recebe dados, devolve números/textos); só o registro local usa localStorage.
//
// De onde vêm os números: cada tarefa guarda apenas a ÚLTIMA data em que foi feita. Por isso este
// aparelho também anota quantas tarefas você concluiu em cada dia (impulso_log). O painel usa, para
// cada dia, o maior valor entre as duas fontes — nunca fica abaixo do que o Notion já mostra.
import { somaDias } from "./datas.js";
import { ls } from "./ls.js";

const K_LOG = "impulso_log";
const K_REC = "impulso_recorde";
const MANTER_DIAS = 150;
export const MARCOS = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];

// ---------- registro local (concluídas por dia) ----------
export function lerLog() {
  const v = ls.get(K_LOG, {});
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}
function gravarLog(log, hoje) {
  const corte = somaDias(hoje, -MANTER_DIAS);
  for (const d of Object.keys(log)) if (d < corte) delete log[d];
  ls.set(K_LOG, log);
}
export function registrar(hoje) {
  const log = lerLog();
  log[hoje] = (log[hoje] || 0) + 1;
  gravarLog(log, hoje);
}
export function desregistrar(hoje) {
  const log = lerLog();
  const n = Math.max(0, (log[hoje] || 0) - 1);
  if (n) log[hoje] = n; else delete log[hoje];
  gravarLog(log, hoje);
}
export const lerRecorde = () => Number(ls.get(K_REC, 0)) || 0;
export const gravarRecorde = (n) => ls.set(K_REC, n);

// ---------- cálculos ----------
/** Concluídas por dia = maior valor entre o registro local e a contagem de "última vez feita" das tarefas. */
export function porDia(tarefas, log) {
  const m = {};
  for (const t of tarefas || []) if (t && t.ultima) m[t.ultima] = (m[t.ultima] || 0) + 1;
  for (const [d, n] of Object.entries(log || {})) m[d] = Math.max(m[d] || 0, Number(n) || 0);
  return m;
}

/** Dias seguidos com pelo menos 1 tarefa concluída. Se hoje ainda não teve, conta até ontem (a sequência segue viva até o fim do dia). */
export function sequencia(m, hoje) {
  const feitoHoje = (m[hoje] || 0) > 0;
  let d = feitoHoje ? hoje : somaDias(hoje, -1), n = 0;
  while ((m[d] || 0) > 0 && n < 1000) { n++; d = somaDias(d, -1); }
  return { n, feitoHoje, emRisco: !feitoHoje && n > 0 };
}

/** Maior sequência já registrada no mapa de dias. */
export function melhorSequencia(m) {
  const datas = Object.keys(m).filter((d) => m[d] > 0).sort();
  let melhor = 0, atual = 0, prev = null;
  for (const d of datas) {
    atual = prev && somaDias(prev, 1) === d ? atual + 1 : 1;
    if (atual > melhor) melhor = atual;
    prev = d;
  }
  return melhor;
}

/** Semana atual (segunda a domingo) × semana anterior, no mesmo ponto da semana. */
export function semana(m, hoje) {
  const dow = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7; // 0 = segunda
  const ini = somaDias(hoje, -dow), iniAnt = somaDias(ini, -7);
  const dias = [];
  let atual = 0, anteriorAteAqui = 0, anteriorTotal = 0;
  for (let i = 0; i < 7; i++) {
    const data = somaDias(ini, i);
    const futuro = data > hoje;
    const n = futuro ? 0 : m[data] || 0;
    const ant = m[somaDias(iniAnt, i)] || 0;
    atual += n; anteriorTotal += ant;
    if (i <= dow) anteriorAteAqui += ant;
    dias.push({ data, n, ant, futuro, hoje: data === hoje });
  }
  return { dias, atual, anteriorAteAqui, anteriorTotal, delta: atual - anteriorAteAqui };
}

/** Minutos que faltam para a meia-noite em São Paulo (a sequência "vira" à meia-noite). */
export function minutosAteFimDoDia(agora = new Date()) {
  const partes = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(agora);
  const get = (t) => Number((partes.find((p) => p.type === t) || {}).value) || 0;
  return Math.max(1, 24 * 60 - ((get("hour") % 24) * 60 + get("minute")));
}
export function rotuloRestante(min) {
  if (min >= 60) { const m = min % 60; return Math.floor(min / 60) + "h" + (m ? String(m).padStart(2, "0") : ""); }
  return min + " min";
}

// ---------- mensagens (tom de parceiro: direto, caloroso, sem cobrança) ----------
const dias_ = (n) => (n === 1 ? "1 dia seguido" : n + " dias seguidos");
const tarefas_ = (n) => (n === 1 ? "1 tarefa" : n + " tarefas");

/** Frase principal do painel: diz o que fazer agora. */
export function mensagemPainel({ seq, feitas, total, restante }) {
  if (seq.emRisco) {
    return `Sua sequência de ${dias_(seq.n)} segue de pé até a meia-noite (faltam ${restante}). Uma tarefa, a mais leve, e ela está garantida.`;
  }
  if (!seq.feitoHoje) {
    return total > 0 ? "Hoje é um bom dia para começar uma sequência. Escolha a tarefa mais leve e dê o primeiro passo." : "Dia livre por enquanto. Adicione uma tarefa pequena e comece sua sequência.";
  }
  if (total > 0 && feitas >= total) return `Dia fechado. Sequência de ${dias_(seq.n)} garantida. Aproveite o descanso.`;
  if (total > feitas) return `Sequência garantida hoje. Faltam ${tarefas_(total - feitas)} para fechar o dia.`;
  return `Sequência garantida hoje: ${dias_(seq.n)}. Cada tarefa a mais é lucro.`;
}

/** Frase curta da comparação com a semana passada (no mesmo ponto da semana). */
export function fraseComparacao(sem) {
  const d = sem.delta;
  if (sem.anteriorTotal === 0) return "Esta é sua primeira semana com registro. A partir da próxima, você compete com você mesmo.";
  if (d > 0) return `${tarefas_(d)} à frente da semana passada. Mantenha o ritmo.`;
  if (d < 0) return `${tarefas_(-d)} atrás da semana passada, mas ainda dá para virar.`;
  return "Empatado com a semana passada neste ponto da semana.";
}

const POOL = ["Mais uma.", "Boa, assim mesmo.", "Ritmo bom.", "Um passo de cada vez.", "Você está construindo algo.", "Isso aí."];

/** Mensagem de comemoração logo após concluir uma tarefa. */
export function mensagemConclusao({ seq, feitas, total, sem }) {
  if (total > 0 && feitas >= total) return "Dia fechado! Tudo o que você planejou para hoje está feito.";
  if (seq.feitoHoje && feitas === 1) {
    if (MARCOS.includes(seq.n)) return `${dias_(seq.n)}. Marco alcançado, parabéns!`;
    if (seq.n >= 2) return `Sequência garantida: ${dias_(seq.n)}. Boa!`;
    return "Primeira de hoje feita. Sua sequência começou!";
  }
  if (sem && sem.anteriorTotal > 0 && sem.atual > sem.anteriorTotal && sem.atual - 1 <= sem.anteriorTotal) {
    return "Você já superou a semana passada inteira. Orgulho disso!";
  }
  const base = POOL[(feitas + (sem ? sem.atual : 0)) % POOL.length];
  return total > feitas ? `${base} ${feitas} de ${total} hoje.` : base;
}
