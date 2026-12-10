// Formatação de números, tempos e textos.
export const plural = (n, s, p) => `${n} ${Math.abs(n) === 1 ? s : p}`;
export const hm = (m) => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`; };
export const fmtT = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), p = (x) => String(x).padStart(2, "0"); return (s >= 3600 ? p(Math.floor(s / 3600)) + ":" : "") + p(Math.floor((s % 3600) / 60)) + ":" + p(s % 60); };
export const n1 = (x) => (Math.round(x * 10) / 10).toLocaleString("pt-BR");

// Quilômetros no formato brasileiro (até 1 decimal) — formato canônico de km do app.
export const km1 = (x) => (Number(x) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
