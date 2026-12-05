// Resumo em palavras da aba Análises: o que os números querem dizer, sem cobrança.
import { PROD } from "./config.js";
import { soma, totalDia } from "./dados.js";
import { addDias, dow } from "./datas.js";
import { fmt } from "./formato.js";
import { NO_DIA } from "../lib/resumo.js";
import { $ } from "../lib/dom.js";

export function resumoHumano(mp, hoje) {
  const alvo = $("resumo-humano");
  if (!alvo) return;
  const total = (a, b) => PROD.reduce((s, c) => s + soma(mp, a, b, c), 0);
  const sem = total(addDias(hoje, -6), hoje), antes = total(addDias(hoje, -13), addDias(hoje, -7));
  const frases = [];
  if (sem > 0) {
    let txt = `Nos últimos 7 dias você registrou ${fmt(sem)} de tempo produtivo`;
    if (antes > 0) {
      const v = Math.round(((sem - antes) / antes) * 100);
      txt += Math.abs(v) < 10 ? ", quase o mesmo que nos 7 dias anteriores." : v > 0 ? `, ${v}% a mais que nos 7 dias anteriores.` : `, ${-v}% a menos que nos 7 dias anteriores.`;
    } else txt += ".";
    frases.push(txt);
  } else frases.push("Ainda não há tempo produtivo registrado nos últimos 7 dias. Um registro pequeno já conta.");
  // dia da semana mais forte nas últimas 4 semanas (dias sem registro contam como zero)
  const soma7 = Array(7).fill(0);
  for (let i = 0; i < 28; i++) { const d = addDias(hoje, -i); soma7[dow(d)] += totalDia(mp, d); }
  const melhor = soma7.indexOf(Math.max(...soma7));
  if (soma7[melhor] > 0 && soma7.filter((x) => x > 0).length >= 3) frases.push(`Nas últimas 4 semanas, você costuma render mais ${NO_DIA[melhor]}.`);
  alvo.replaceChildren(...frases.map((t) => Object.assign(document.createElement("p"), { textContent: t })));
}
