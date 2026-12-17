// Fusão do registro por hora entre aparelhos — funções puras, usadas pelo navegador e pelo Worker.
// Formato compacto por dia: [primeira, última, total, "9:2,14:1"]
// (primeira/última = segundos desde a meia-noite de São Paulo; -1 = sem informação; "hora:contagem").
// A fusão nunca apaga: une dias e horas e fica com a menor "primeira" e os maiores totais,
// então repetir a mesma sincronização não soma nada de novo.

const meiaNoite = (data) => Date.parse(data + "T03:00:00Z"); // 00:00 em São Paulo (UTC−3 fixo)
const inteiro = (v, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 && n <= max ? n : null; };

function lerHoras(texto) {
  const h = {};
  for (const par of String(texto || "").split(",")) {
    const [a, b] = par.split(":");
    const hora = a === "" ? null : inteiro(a, 23), n = inteiro(b, 100000);
    if (hora !== null && n) h[hora] = Math.max(h[hora] || 0, n);
  }
  return h;
}

/** Diário local (uso_dias) → formato compacto. */
export function compactar(log) {
  const out = {};
  for (const [data, e] of Object.entries(log || {})) {
    if (!e || typeof e !== "object") continue;
    const seg = (iso) => {
      const s = Math.floor((Date.parse(iso) - meiaNoite(data)) / 1000);
      return s >= 0 && s < 86400 ? s : -1;
    };
    const horas = Object.entries(e.hr || {}).map(([h, n]) => h + ":" + n).join(",");
    out[data] = [seg(e.pri), seg(e.ult), Number(e.n) || 0, horas];
  }
  return out;
}

/** Um dia compacto → entrada do diário local. */
export function expandir(data, [pri, ult, n, horas]) {
  const iso = (s) => (s >= 0 ? new Date(meiaNoite(data) + s * 1000).toISOString() : null);
  return { pri: iso(pri), ult: iso(ult), n, hr: lerHoras(horas) };
}

/** Funde dois diários compactos (também valida e normaliza o que chega). */
export function fundir(a, b) {
  const dias = {};
  for (const fonte of [a, b]) {
    for (const [data, v] of Object.entries(fonte || {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !Array.isArray(v)) continue;
      const d = dias[data] || (dias[data] = { pri: null, ult: null, n: 0, h: {} });
      const pri = inteiro(v[0], 86399), ult = inteiro(v[1], 86399);
      if (pri !== null) d.pri = d.pri === null ? pri : Math.min(d.pri, pri);
      if (ult !== null) d.ult = d.ult === null ? ult : Math.max(d.ult, ult);
      d.n = Math.max(d.n, inteiro(v[2], 1000000) || 0);
      for (const [h, n] of Object.entries(lerHoras(v[3]))) d.h[h] = Math.max(d.h[h] || 0, n);
    }
  }
  const out = {};
  for (const data of Object.keys(dias).sort()) {
    const d = dias[data];
    const soma = Object.values(d.h).reduce((t, n) => t + n, 0);
    out[data] = [d.pri ?? -1, d.ult ?? -1, Math.max(d.n, soma), Object.entries(d.h).map(([h, n]) => h + ":" + n).join(",")];
  }
  return out;
}
