// Formato e pequenas regras de apresentação do Pedal.
import { fmt } from "../lib/datas.js";
import { km1 as kmBase } from "../lib/formato.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const km1 = kmBase; // formato canônico de km (base compartilhada)
export const km2 = (x) => (Number(x) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const int = (x) => (Number(x) || 0).toLocaleString("pt-BR");
export const rot = (d) => fmt(d); // dd/mm

// Rótulo relativo amigável para datas de saída
export function quando(d, hoje) {
  if (!d) return "";
  if (d === hoje) return "Hoje";
  const y = new Date(d + "T00:00:00Z"); y.setUTCDate(y.getUTCDate() + 1);
  if (y.toISOString().slice(0, 10) === hoje) return "Ontem";
  return fmt(d);
}

// Duração flexível: aceita "90", "90min", "1h30", "1h30min", "1:30" → minutos inteiros (ou null).
export function parseDuracao(txt) {
  const s = String(txt ?? "").trim().toLowerCase().replace(/\s+/g, "");
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  let m = /^(\d{1,2})h(\d{1,2})(?:min|m)?$/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (m && Number(m[1]) < 24) return Number(m[1]) * 60 + Number(m[2]);
  m = /^(\d+(?:\.\d+)?)min$/.exec(s);
  if (m) return Math.round(Number(m[1]));
  return null;
}

// Esforço percebido: escala 1–10 (tolera valores legados de texto, exibidos como vieram).
export function esforcoTexto(v) {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  if (Number.isFinite(n) && n >= 1 && n <= 10) return `${Math.round(n)}/10`;
  return String(v);
}
