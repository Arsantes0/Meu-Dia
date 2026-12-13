// Impulso do Tempo (aba Hoje): quais sequências ainda dependem de você hoje e como a semana está
// contra a semana passada no MESMO ponto da semana. Devolve HTML (como o resto desta aba); os
// textos fixos vêm daqui e as categorias vêm de config.js, então não há entrada digitada pelo usuário.
import { PROD } from "./config.js";
import { soma } from "./dados.js";
import { addDias, dsem } from "./datas.js";
import { fmt } from "./formato.js";
import { vz } from "./metas.js";

/** `cats`: as categorias calculadas em renderHoje (com k = estado, seq, sem/livre). */
export function blocoImpulso({ cats, mp, hoje, d0, iniAtual }) {
  const itens = [];
  for (const x of cats) {
    if (!PROD.includes(x.c) || x.k === "ok" || x.k === "folga" || !(x.seq && x.seq.atual > 0)) continue;
    const un = x.seq.un || "d", n = x.seq.atual;
    if (x.sem) {
      if (x.k === "atrasada" || x.sem.faltam <= 0) continue; // já não cabe na semana: a sequência é outra conversa
      itens.push({ c: x.c, n, un, txt: `faltam ${x.sem.faltam} ${vz(x.sem.faltam)} · restam ${x.sem.rest} ${x.sem.rest === 1 ? "dia" : "dias"}` });
    } else if (x.livre) {
      if (x.k === "atrasada" || x.livre.faltam <= 0) continue;
      itens.push({ c: x.c, n, un, txt: `faltam ${fmt(x.livre.faltam)} na semana` });
    } else if (x.m > 0) {
      itens.push({ c: x.c, n, un, txt: `faltam ${fmt(Math.max(0, x.m - x.v))} hoje` });
    }
  }

  // semana × semana passada no mesmo ponto (só quando há dados da semana passada na janela carregada)
  const pos = dsem(hoje), iniAnt = addDias(iniAtual, -7);
  let sem = "";
  if (iniAnt >= d0) {
    const tot = (a, b) => PROD.reduce((t, c) => t + soma(mp, a, b, c), 0);
    const atual = tot(iniAtual, hoje), ant = tot(iniAnt, addDias(iniAnt, pos)), d = atual - ant;
    if (ant > 0 || atual > 0) {
      const frase = ant === 0 ? "Primeira semana com registro: a partir da próxima você compete com você mesmo."
        : d > 0 ? "Você está à frente da semana passada. Mantenha o ritmo."
        : d < 0 ? "Atrás da semana passada, mas ainda dá para virar." : "Empatado com a semana passada neste ponto.";
      sem = `<div class="it-sem"><span>Produtivo na semana <b>${fmt(atual)}</b> · semana passada até aqui <b>${fmt(ant)}</b>`
        + (ant > 0 && d !== 0 ? ` <span class="it-delta ${d > 0 ? "sobe" : "desce"}">${d > 0 ? "+" : "−"}${fmt(Math.abs(d))}</span>` : "") + `</span><span class="mut">${frase}</span></div>`;
    }
  }
  if (!itens.length && !sem) return "";
  const risco = itens.length
    ? `<div class="it-risco"><b>Em jogo hoje</b><span class="mut">${itens.length === 1 ? "Esta sequência precisa de um passo hoje." : "Estas sequências precisam de um passo hoje. Comece pela mais fácil."}</span><ul>`
      + itens.map((i) => `<li>${i.c} <span class="it-n">${i.n} ${i.un}</span> <span class="mut">· ${i.txt}</span></li>`).join("") + "</ul></div>" : "";
  return `<div class="imp-tempo cnt numeros${itens.length ? " risco" : ""}">${risco}${sem}</div>`;
}
