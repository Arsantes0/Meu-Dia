// Cache local (só vale para o mesmo dia).
import { CACHE } from "./config.js";
import { D, S } from "./estado.js";
import { hojeBR } from "../lib/datas.js";

export function lerCache() {
  try {
    if (localStorage.getItem("tempo_logado") === "false") return null;
    const c = JSON.parse(localStorage.getItem(CACHE));
    return c && c.hoje === hojeBR() && Array.isArray(c.assuntos) && Array.isArray(c.sessoes) ? c : null;
  } catch { return null; }
}
export function salvaCache() {
  if (!S.logado || !S.temDados) return;
  try { localStorage.setItem(CACHE, JSON.stringify({ ...D, sessoes: D.sessoes.filter((s) => !String(s.id).startsWith("tmp:")) })); } catch {}
}
export function limpaCache() { try { localStorage.removeItem(CACHE); } catch {} }
