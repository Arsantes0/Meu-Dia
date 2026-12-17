// Faixa do Dia (Fase 5 · Projeto Foco) — cálculo PURO da linha de presença do dia.
// Decisão aprovada pelo dono: "presença no dia" — a linha enche hora a hora conforme as
// ações registradas ao longo do dia útil, numa janela fixa de 07:00 às 22:00 (15 horas-alvo).
// A fonte são os buckets horários de lib/uso.js, sincronizados entre aparelhos (lib/uso-sync.js).
// Regra: uma hora conta como ativa quando há pelo menos UMA ação registrada nela.

export const JANELA_INI = 7;                 // 07h
export const JANELA_FIM = 22;                // 22h (limite exclusivo)
export const HORAS_ALVO = JANELA_FIM - JANELA_INI; // 15 horas que compõem 100%

/** Hora civil de São Paulo (0–23) de um instante — mesmo modelo de fuso do app (−3h fixo). */
export function horaSP(tsMs = Date.now()) {
  return new Date(Number(tsMs) - 3 * 3600 * 1000).getUTCHours();
}

/** Saudação temporal (usada pela faixa e por quem mais quiser o tom humano do app). */
export function saudacaoParaHora(hora) {
  if (hora >= 5 && hora < 12) return "Bom dia";
  if (hora >= 12 && hora < 18) return "Boa tarde";
  return "Boa noite";
}

/** Nível qualitativo do preenchimento — controla cor/mensagem sem inventar juízos. */
export function nivelFaixa(pct) {
  if (pct >= 100) return "cheio";
  if (pct >= 90) return "quase";
  if (pct >= 50) return "meio";
  if (pct > 0) return "comecando";
  return "vazio";
}

const TEXTOS = {
  vazio: "Nenhuma hora registrada ainda — o primeiro passo acende a faixa.",
  comeCandoMsg: (n, t) => `${n} de ${t} horas com registro até agora.`,
  meio: "Mais da metade do dia já está marcada — siga no mesmo ritmo.",
  quase: "Quase fechando o dia — falta pouco para acender tudo.",
  cheio: "Dia cheio: todas as horas do caminho registradas.",
};

/**
 * Calcula a Faixa do Dia.
 * @param {{ horas: number[], agora?: number }} p — `horas` é o vetor de 24 contagens (índice = hora de SP)
 *   do DIA CORRENTE (produzido por lib/uso.js → horasDoDia); `agora` é a hora atual para marcação.
 * @returns objeto com pct (0–100), contagem de horas ativas, nível e mensagem calibrada.
 */
export function faixaDoDia({ horas = [], agora = horaSP() } = {}) {
  const lista = Array.isArray(horas) ? horas : [];
  let ativas = 0;
  const ativaSet = new Set();
  for (let h = JANELA_INI; h < JANELA_FIM; h++) {
    const c = Number(lista[h]);
    if (Number.isFinite(c) && c > 0) { ativas++; ativaSet.add(h); }
  }
  const pct = Math.round((ativas / HORAS_ALVO) * 100);
  const nivel = nivelFaixa(pct);
  const texto = nivel === "comecando"
    ? TEXTOS.comeCandoMsg(ativas, HORAS_ALVO)
    : TEXTOS[nivel];
  return {
    pct,
    ativas,
    total: HORAS_ALVO,
    faltam: HORAS_ALVO - ativas,
    ativaSet,
    nivel,
    texto,
    agora,
    janela: [JANELA_INI, JANELA_FIM],
  };
}
