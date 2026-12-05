// Resumo em linguagem simples das Análises e textos de pendência em tom neutro.
// Números crus cansam; duas frases curtas dizem o que eles significam, sem cobrança.
import { h } from "./dom.js";
import { plural } from "./formato.js";

// Cartão "Em poucas palavras": recebe frases já prontas (as vazias são ignoradas).
export function caixaResumo(frases, titulo = "Em poucas palavras") {
  const f = frases.filter(Boolean);
  if (!f.length) return null;
  return h("section", { class: "card resumo-humano", "aria-label": titulo }, h("h2", { class: "u-mt0" }, titulo), ...f.map((t) => h("p", {}, t)));
}
// Atraso como informação, não como culpa: "pendente há 3 dias".
export const pendenteHa = (n) => "pendente há " + plural(n, "dia", "dias");
// Dias da semana para frases ("você costuma render mais às terças"); índice 0 = domingo.
export const NO_DIA = ["aos domingos", "às segundas", "às terças", "às quartas", "às quintas", "às sextas", "aos sábados"];
