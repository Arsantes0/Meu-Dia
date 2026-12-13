// Referência semanal do Pedal espelhada da página Tempo (categoria Atividade física).
// Lê a configuração vigente via GET /api/config e a converte numa meta semanal equivalente.
import { D, S, renderizar } from "./estado.js";

const CAT = "Atividade física";
let carregando = false;

// Converte a config do Tempo para a referência semanal usada pelo Pedal.
// Modo "minutos": soma dos dias efetivos da semana (folgas/exceções nulas contam 0).
// Modo "vezes": meta por frequência ("N× de ≥X min"), quando o Tempo usa frequência semanal.
export function metaSemanaAtividade(cfg) {
  const base = Number(cfg?.metas?.[CAT]) || 0;
  if (!base) return null;
  const livre = Number(cfg?.semanas?.[CAT]) || 0; // "semana livre": total de minutos
  if (livre > 0) return { modo: "minutos", minSemana: livre, baseDia: base, diasPlan: 0 };
  const freq = Number(cfg?.freq?.[CAT]) || 0;
  if (freq > 0) return { modo: "vezes", vezes: freq, minPorVez: base };
  const dm = Array.isArray(cfg?.dias?.[CAT]) ? cfg.dias[CAT] : [];
  let total = 0, diasPlan = 0;
  for (let i = 0; i < 7; i++) {
    const v = dm[i];
    const m = v == null ? base : v;
    if (m > 0) { total += m; diasPlan++; }
  }
  return { modo: "minutos", minSemana: total, baseDia: base, diasPlan };
}

// Busca a configuração e grava a referência no estado; redesenha se já houver dados na tela.
export async function atualizarMetaRef() {
  if (carregando) return;
  carregando = true;
  try {
    const r = await fetch("/api/config", { credentials: "same-origin", headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const bruto = await r.json();
    // O endpoint devolve { config: {...} }; aceita também o objeto direto por segurança
    const cfg = bruto && typeof bruto === "object" && bruto.config ? bruto.config : bruto;
    D.metaRef = metaSemanaAtividade(cfg);
  } catch { D.metaRef = null; }
  finally {
    D.metaRefCarregado = true;
    carregando = false;
    if (S.temDados) renderizar();
  }
}
