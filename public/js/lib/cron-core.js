// Núcleo matemático dos cronômetros (Tempo e Estudo) — contagem e pausa num só lugar.
// O estado é o objeto persistente de cada página ({ t0, acc, pausado, ... }): as funções
// são puras, recebem o estado e devolvem outro, sem tocar em DOM nem armazenamento.

/** Milissegundos já contabilizados (conta até "agora" se não estiver pausado). */
export function msDecorrido(c, agora = Date.now()) {
  return (c.acc || 0) + (c.pausado ? 0 : agora - c.t0);
}

/** Alterna pausa/retomada preservando o total contabilizado (mesma semântica das duas páginas). */
export function alternarPausa(c, agora = Date.now()) {
  if (!c) return c;
  return c.pausado ? { ...c, pausado: false, t0: agora }
    : { ...c, acc: msDecorrido(c, agora), pausado: true };
}
