// Estatística básica compartilhada entre as páginas.
// mediana(): valor central de uma lista numérica (0 quando vazia).
export const mediana = (a) => {
  if (!a || !a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
