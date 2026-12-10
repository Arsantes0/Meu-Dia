// Repetição por dia da semana (módulo puro, usado pelo site e pelo Worker).
// Regra guardada como texto na coluna "Repetição" do Notion:  S<semanas>:<dias>
//   S1:4      toda quinta            S1:1,4    toda segunda e quinta
//   S2:1      a cada 2 semanas, na segunda     S1:0,1,2,3,4,5,6  todo dia
// Dias: 0 = domingo … 6 = sábado (semana de domingo a sábado, como no resto do app).
import { somaDias, DIAS_CURTO as CURTO_C, DIAS_LONGO as LONGO_C } from "./datas.js";

export const DIAS_CURTO = CURTO_C; // vocabulário canônico em lib/datas.js
export const DIAS_LONGO = LONGO_C; // vocabulário canônico em lib/datas.js
export const MAX_SEMANAS = 8;

export const dowDe = (data) => new Date(data + "T00:00:00Z").getUTCDay();

// "S2:1,4" -> { n: 2, dias: [1, 4] }; texto inválido -> null
export function lerRegra(s) {
  const m = /^S([1-9]\d?):([0-6](?:,[0-6])*)$/.exec(String(s || "").trim());
  if (!m) return null;
  const n = Number(m[1]);
  if (n > MAX_SEMANAS) return null;
  const dias = [...new Set(m[2].split(",").map(Number))].sort((a, b) => a - b);
  return { n, dias };
}
export const textoRegra = ({ n, dias }) => "S" + n + ":" + [...new Set(dias)].sort((a, b) => a - b).join(",");
// normaliza (ordena, tira repetidos); null se for inválido
export const normalizaRegra = (s) => { const r = lerRegra(s); return r ? textoRegra(r) : null; };

// Primeira data ESTRITAMENTE depois de `base` que cai na regra. A semana de `base` conta como semana ativa:
// com "a cada 2 semanas", concluir numa segunda leva à segunda daqui a 14 dias; depois de dias da mesma semana
// (ex.: seg e qui) vem primeiro a quinta, e só então a segunda duas semanas depois.
export function proximaData(regra, base) {
  const r = typeof regra === "string" ? lerRegra(regra) : regra;
  if (!r) return null;
  const dow = dowDe(base), domingo = somaDias(base, -dow);
  const depois = r.dias.find((d) => d > dow);
  return depois !== undefined ? somaDias(domingo, depois) : somaDias(domingo, 7 * r.n + r.dias[0]);
}
// Primeira data de hoje em diante que cai na regra (para a 1ª ocorrência de uma tarefa nova)
export const primeiraData = (regra, hoje) => proximaData(regra, somaDias(hoje, -1));

// Intervalo médio em dias (guardado em "Ciclo (dias)" para o resto do app tratar a tarefa como repetida)
export function cicloDeRegra(regra) {
  const r = typeof regra === "string" ? lerRegra(regra) : regra;
  return r ? Math.max(1, Math.round((7 * r.n) / r.dias.length)) : null;
}

const lista = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " e " + a[a.length - 1]);
export function rotuloRegra(regra) {
  const r = typeof regra === "string" ? lerRegra(regra) : regra;
  if (!r) return "";
  const nomes = r.dias.map((d) => DIAS_CURTO[d]);
  const mesmos = (a) => a.length === r.dias.length && a.every((d, i) => d === r.dias[i]);
  // atalhos curtos e, quando a maioria dos dias está marcada, a lista de exceções ("todo dia, exceto sáb")
  const falta = [0, 1, 2, 3, 4, 5, 6].filter((d) => !r.dias.includes(d)).map((d) => DIAS_CURTO[d]);
  const dias = mesmos([1, 2, 3, 4, 5]) ? "dias úteis" : mesmos([0, 6]) ? "fins de semana" : null;
  if (r.n === 1) {
    if (r.dias.length === 7) return "todo dia";
    if (dias) return dias;
    if (r.dias.length === 1) { const d = r.dias[0]; return (d === 0 || d === 6 ? "todo " : "toda ") + DIAS_LONGO[d]; }
    if (r.dias.length >= 4) return "todo dia, exceto " + lista(falta);
    return "toda " + lista(nomes);
  }
  if (r.dias.length === 7) return `a cada ${r.n} semanas`;
  return `a cada ${r.n} semanas · ` + (dias || (r.dias.length >= 4 ? "exceto " + lista(falta) : lista(nomes)));
}

// Próximo vencimento de uma tarefa que se repete, contado a partir de `base`
export const proximaDe = (t, base) => (t.repete && lerRegra(t.repete) ? proximaData(t.repete, base) : somaDias(base, t.ciclo));
// Texto curto do tipo de repetição de uma tarefa (a regra por dia da semana tem prioridade sobre o ciclo)
export const rotuloRepete = (t, nomeCiclo) => (t.repete && lerRegra(t.repete) ? rotuloRegra(t.repete) : nomeCiclo(t.ciclo));
