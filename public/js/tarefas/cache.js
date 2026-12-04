// Cache local (só vale para o mesmo dia).
import { CACHE } from "./config.js";
import { D, S } from "./estado.js";
import { hojeBR } from "../lib/datas.js";

export function limpaCache() { try { localStorage.removeItem(CACHE); } catch {} }
export function lerCache() {
  try {
    if (localStorage.getItem("tempo_logado") === "false") return null;
    const c = JSON.parse(localStorage.getItem(CACHE));
    return c && c.hoje === hojeBR() && Array.isArray(c.tarefas) ? c : null;
  } catch { return null; }
}
export function salvaCache() {
  if (!S.logado || !S.temDados) return;
  // tarefa nova sem confirmação do Notion não é guardada
  const tarefas = D.tarefas.filter((t) => !String(t.id).startsWith("tmp:")).map(({ pend, ...t }) => t);
  try { localStorage.setItem(CACHE, JSON.stringify({ hoje: D.hoje, tarefas })); } catch {}
}
