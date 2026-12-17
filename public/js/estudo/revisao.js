// Regra das revisões espaçadas. Módulo puro (sem DOM, sem fetch): o navegador usa para mostrar a previsão
// de cada intervalo nos botões e o Worker (src/rotas/estudo.js) usa para gravar. Uma regra só, nos dois lados.
import { dias, somaDias } from "../lib/datas.js";

export const INTERVALOS = [1, 3, 7, 14, 30, 60, 120]; // escada usada quando o assunto ainda não tem histórico de desempenho
export const NOTAS = [[1, "😵", "Errei"], [2, "😓", "Difícil"], [3, "🙂", "Bom"], [4, "😎", "Fácil"]];
export const NOTAS_VALIDAS = NOTAS.map((n) => n[0]);
export const nomeNota = (n) => (NOTAS.find((x) => x[0] === n) || [])[2] || "";

const FACIL_INI = 2.5, FACIL_MIN = 1.3, FACIL_MAX = 3.2, INTERVALO_MAX = 365;

// Próxima revisão pela escada fixa (sem nota): usada ao agendar a primeira revisão de um assunto
export const proxRevisao = (hoje, revs) => somaDias(hoje, INTERVALOS[Math.min(revs, INTERVALOS.length - 1)]);

// O intervalo até a próxima revisão depende da nota dada:
// 1 = Errei (volta para 1 dia), 2 = Difícil (cresce pouco), 3 = Bom (intervalo × facilidade), 4 = Fácil (cresce mais e a facilidade sobe).
// a = { prox, revs, intervalo, facil } do assunto; devolve { intervalo, facil, prox }.
export function agendaRevisao(a, hoje, nota) {
  const ant = a.intervalo > 0 ? a.intervalo : INTERVALOS[Math.min(a.revs, INTERVALOS.length - 1)]; // sem histórico: usa a escada
  const f0 = a.facil > 0 ? a.facil : FACIL_INI;
  const real = a.prox ? ant + dias(a.prox, hoje) : ant;      // dias desde a última vez (revisão atrasada conta a favor, até 2×)
  const base = Math.min(Math.max(ant, real), ant * 2);
  const bom = Math.max(Math.round(base * f0), ant + 1);
  let f = f0, d;
  if (nota === 1) { f = f0 - 0.2; d = 1; }
  else if (nota === 2) { f = f0 - 0.15; d = Math.max(Math.ceil(ant * 1.2), ant + 1); }
  else if (nota === 3) { d = bom; }
  else { f = f0 + 0.15; d = Math.max(Math.round(base * f * 1.3), bom + 1); }
  f = Math.round(Math.min(FACIL_MAX, Math.max(FACIL_MIN, f)) * 100) / 100;
  d = Math.min(INTERVALO_MAX, Math.max(1, d));
  return { intervalo: d, facil: f, prox: somaDias(hoje, d) };
}

// Refaz a agenda de um assunto a partir do histórico (usada ao editar ou apagar uma revisão).
// Várias revisões no mesmo dia contam como uma só (a última). Devolve null se não sobrar revisão.
export function refazAgenda(sessoes) {
  const ordem = [...sessoes].sort((a, b) => a.data.localeCompare(b.data));
  const porDia = new Map(ordem.filter((s) => s.tipo === "Revisão").map((s) => [s.data, s]));
  if (!porDia.size) return null;
  const primeira = porDia.keys().next().value;
  const estudo = ordem.find((s) => s.tipo !== "Revisão" && s.data < primeira);
  let a = { prox: estudo ? proxRevisao(estudo.data, 0) : null, revs: 0, intervalo: estudo ? 1 : null, facil: null };
  for (const [data, s] of porDia) a = { ...agendaRevisao(a, data, s.nota ?? 3), revs: a.revs + 1 };
  return a;
}
