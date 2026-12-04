// Estatística simples para as Análises (média, desvio, correlação de Pearson).
export const media = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
export const desvio = (a) => { if (a.length < 2) return 0; const m = media(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); }; // populacional
export const perfilCV = (cv) => (cv == null ? "—" : cv < 0.5 ? "Constante" : cv <= 1 ? "Irregular" : "Picos concentrados");
export function pearson(xs, ys) {
  const n = xs.length; if (n < 3) return null;
  const mx = media(xs), my = media(ys); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const a = xs[i] - mx, b = ys[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}
export const forcaR = (r) => { const a = Math.abs(r); return a < 0.2 ? "praticamente nenhuma relação" : `${a < 0.4 ? "fraca" : a < 0.6 ? "moderada" : "forte"}, ${r < 0 ? "negativa (mais Tela, menos tempo produtivo)" : "positiva (mais Tela, mais tempo produtivo)"}`; };
