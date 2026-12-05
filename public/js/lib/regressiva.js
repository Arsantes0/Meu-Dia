// Contagem regressiva opcional do cronômetro. O padrão continua sendo contar para cima.
// Um cronômetro com meta guarda `alvo` (em milissegundos) no mesmo objeto de sempre.

export const OPCOES_ALVO = [0, 15, 25, 45, 60, 90]; // minutos; 0 = sem contagem regressiva
export const rotuloAlvo = (min) => (min ? `Contagem regressiva · ${min} min` : "Contar para cima (sem limite)");
export const alvoMs = (min) => (Number(min) > 0 ? Math.round(Number(min) * 60000) : 0);

const dois = (x) => String(x).padStart(2, "0");
export function mmss(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return (s >= 3600 ? dois(Math.floor(s / 3600)) + ":" : "") + dois(Math.floor((s % 3600) / 60)) + ":" + dois(s % 60);
}

// decorrido: ms já contados. Sem alvo: { regressivo: false }.
export function estadoRegressiva(alvo, decorrido) {
  if (!alvo || alvo <= 0) return { regressivo: false };
  const resta = alvo - decorrido;
  return {
    regressivo: true,
    acabou: resta <= 0,
    restaMs: Math.max(0, resta),
    extraMs: Math.max(0, -resta),
    pct: Math.max(0, Math.min(100, (resta / alvo) * 100)), // a faixa encolhe de 100 até 0
  };
}

// Texto grande do cronômetro: restante enquanto corre; "Tempo!" e o extra depois.
export function textoTempo(alvo, decorrido) {
  const e = estadoRegressiva(alvo, decorrido);
  if (!e.regressivo) return mmss(decorrido);
  return e.acabou ? "+" + mmss(e.extraMs) : mmss(e.restaMs);
}
export function legendaTempo(alvo, decorrido) {
  const e = estadoRegressiva(alvo, decorrido);
  if (!e.regressivo) return "";
  return e.acabou ? "O tempo combinado terminou. Você decide: continuar ou encerrar." : "restantes";
}
