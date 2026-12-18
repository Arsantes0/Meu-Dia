// Trava gentil das sugestões de meta (Fase 4 · item 2b).
// "Cumprindo com esforço" = nas últimas 4 semanas, o realizado ficou entre 100% e 110% da meta atual.
// Acima de 110% é folga (a sugestão pode subir); abaixo de 100% a meta não está sendo cumprida (a trava não age).
export const FOLGA_MAX = 110; // % da meta (régua compartilhada)

/** Compara o realizado do período com a meta do mesmo período. Devolve null sem base de comparação. */
export function avaliarMeta(realizado, meta) {
  const r = Number(realizado), m = Number(meta);
  if (!(m > 0) || !(r >= 0)) return null;
  const pct = Math.round((r / m) * 1e6) / 1e4; // % com 2 casas, sem ruído de ponto flutuante
  return { pct, noLimite: pct >= 100 && pct <= FOLGA_MAX };
}

/** Atalho: devolve a avaliação só quando a trava deve agir. */
export const travaAtiva = (realizado, meta) => { const a = avaliarMeta(realizado, meta); return a && a.noLimite ? a : null; };

export const textoTrava = (pct, janela = "nas últimas 4 semanas") =>
  `Você está cumprindo no limite (${Math.round(pct)}% da meta ${janela}). Manter esta meta é uma boa escolha; a sugestão de aumento volta quando sobrar folga (acima de ${FOLGA_MAX}%).`;
