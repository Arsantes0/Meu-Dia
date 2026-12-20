// "Minha rotina" por dia da semana — regras puras (sem DOM nem localStorage); usadas pelo navegador e pelo Worker.
// Cada tarefa guarda, num único campo de texto, a posição que ocupa em cada dia da semana: {"1":0,"3":2}
// (0 = domingo … 6 = sábado). A ordem "geral" antiga (coluna numérica "Ordem da rotina") segue como reserva:
// um dia da semana que ainda não foi reordenado herda a ordem geral.

/** Dia da semana (0 = domingo … 6 = sábado) de uma data AAAA-MM-DD. */
export const diaDaSemana = (iso) => new Date(iso + "T12:00:00Z").getUTCDay();

/** Lê o texto gravado: devolve só {dia: posição} válidos (dia 0–6, posição inteira ≥ 0). Texto vazio/inválido → {}. */
export function lerDias(txt) {
  let o;
  try { o = JSON.parse(String(txt || "")); } catch { return {}; }
  if (!o || typeof o !== "object" || Array.isArray(o)) return {};
  const out = {};
  for (const [k, v] of Object.entries(o)) if (/^[0-6]$/.test(k) && Number.isInteger(v) && v >= 0 && v < 100000) out[k] = v;
  return out;
}

/** Texto a gravar (chaves em ordem; vazio quando não há nenhum dia). */
export const textoDias = (o) => {
  const d = lerDias(JSON.stringify(o || {})), ks = Object.keys(d).sort();
  return ks.length ? JSON.stringify(Object.fromEntries(ks.map((k) => [k, d[k]]))) : "";
};

/** Junta novas posições ({dia, pos}) às já gravadas, sem mexer nos outros dias. */
export function mesclarDias(atual, mudancas) {
  const out = { ...lerDias(JSON.stringify(atual || {})) };
  for (const m of mudancas) out[String(m.dia)] = m.pos;
  return out;
}

/** Ids das tarefas com posição gravada para o dia `dia`, em ordem. */
export const idsDoDia = (tarefas, dia) => tarefas
  .filter((t) => t.rotinaDias && t.rotinaDias[String(dia)] != null)
  .sort((a, b) => a.rotinaDias[String(dia)] - b.rotinaDias[String(dia)])
  .map((t) => t.id);

/** Ordem efetiva: primeiro o que o dia já tem gravado, depois o restante pela ordem geral. */
export function ordemEfetiva(doDia, geral) {
  const jaTem = new Set(doDia);
  return [...doDia, ...geral.filter((id) => !jaTem.has(id))];
}
