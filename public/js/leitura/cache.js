// Cache local (só vale para o mesmo dia) e fila de mudanças de status que o servidor ainda não aceitou.
import { CACHE, PEND } from "./config.js";
import { D, S } from "./estado.js";
import { hojeBR } from "../lib/datas.js";

export function limpaCache() { try { localStorage.removeItem(CACHE); } catch {} }
export function lerCache() {
  try {
    if (localStorage.getItem("tempo_logado") === "false") return null;
    const c = JSON.parse(localStorage.getItem(CACHE));
    return c && c.hoje === hojeBR() && Array.isArray(c.livros) && Array.isArray(c.sessoes) && c.metas ? c : null;
  } catch { return null; }
}
export function salvaCache() {
  if (!S.logado || !S.temDados) return;
  const sessoes = D.sessoes.filter((s) => !String(s.id).startsWith("tmp:"));
  try { localStorage.setItem(CACHE, JSON.stringify({ ...D, sessoes })); } catch {}
}

// Mudanças de status de livro que o servidor não conseguiu fazer (ficam na fila até dar certo)
export const filaPend = () => { try { return JSON.parse(localStorage.getItem(PEND)) || {}; } catch { return {}; } };
const gravaFila = (f) => { try { localStorage.setItem(PEND, JSON.stringify(f)); } catch {} };
export const guardaPendente = (id, status) => gravaFila({ ...filaPend(), [id]: status });
export const tiraPendente = (id) => { const f = filaPend(); delete f[id]; gravaFila(f); };
