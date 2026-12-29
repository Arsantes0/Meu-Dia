// Semana × semana anterior a partir do histórico de eventos das tarefas — conta pura (sem DOM).
import { somaDias } from "./datas.js";

const diaBR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
const segunda = (d) => somaDias(d, -((new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7));

/** Conclusões que continuam valendo: cada "reaberta" anula a última "concluida" da mesma tarefa. */
export function conclusoes(eventos) {
  const porId = new Map();
  for (const e of [...eventos].sort((a, b) => a.t.localeCompare(b.t))) {
    if (e.a !== "concluida" && e.a !== "reaberta") continue;
    const pilha = porId.get(e.id) || [];
    if (e.a === "concluida") pilha.push({ id: e.id, data: diaBR.format(new Date(e.t)) });
    else pilha.pop();
    porId.set(e.id, pilha);
  }
  return [...porId.values()].flat();
}

/** Segunda até hoje × os mesmos dias da semana anterior. "completa" = o histórico cobre a semana anterior inteira. */
export function compararSemanas(eventos, hoje, grupoDe) {
  const ini = segunda(hoje), iniAnt = somaDias(ini, -7);
  const dias = [...Array(7)].map((_, i) => ({ atual: 0, anterior: 0, futuro: somaDias(ini, i) > hoje }));
  const grupos = new Map();
  let atual = 0, anterior = 0, anteriorTotal = 0;
  for (const c of conclusoes(eventos)) {
    if (c.data < iniAnt || c.data > hoje) continue;
    const eAtual = c.data >= ini;
    const i = (new Date(c.data + "T12:00:00Z").getUTCDay() + 6) % 7;
    dias[i][eAtual ? "atual" : "anterior"]++;
    if (!eAtual) anteriorTotal++;
    if (dias[i].futuro) continue; // dia que esta semana ainda não chegou: fica fora da comparação
    const nome = grupoDe(c.id);
    const g = grupos.get(nome) || { nome, atual: 0, anterior: 0 };
    g[eAtual ? "atual" : "anterior"]++;
    grupos.set(nome, g);
    if (eAtual) atual++; else anterior++;
  }
  // precisa haver algum evento antes da segunda anterior: senão o registro pode ter começado no meio dela
  const completa = eventos.some((e) => diaBR.format(new Date(e.t)) < iniAnt);
  return { atual, anterior, anteriorTotal, delta: atual - anterior, completa, dias, grupos: [...grupos.values()] };
}
