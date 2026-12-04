// Cartão "Desempenho nas revisões" (taxa de acerto, notas, evolução semanal e assuntos fracos).
import { assuntoPor, dia10 } from "../dados.js";
import { D } from "../estado.js";
import { NOTAS } from "../revisao.js";
import { regua, stat, sub, tag } from "../ui.js";
import { fmt, somaDias } from "../../lib/datas.js";
import { h } from "../../lib/dom.js";
import { n1, plural } from "../../lib/formato.js";

// Desempenho nas revisões (notas dadas em cada revisão)
export function cardDes(ctx) {
  const { ss, semIni } = ctx;
  const av = ss.filter((s) => s.nota), pAcerto = (l) => Math.round((l.filter((s) => s.nota >= 3).length / l.length) * 100);
  return h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Desempenho nas revisões"),
    av.length ? [
      h("div", { class: "e-grade" }, stat(String(av.length), "Avaliadas"), stat(pAcerto(av) + "%", "Taxa de acerto"), stat(n1(av.reduce((t, s) => t + s.nota, 0) / av.length) + "/4", "Nota média")),
      NOTAS.map(([n, ic, nome]) => { const q = av.filter((s) => s.nota === n).length;
        return h("div", { class: "e-lin" }, h("span", { class: "e-rot nota-rot" }, `${ic} ${nome}`), regua((q / av.length) * 100, n >= 3 ? "var(--ok)" : n === 2 ? "var(--warn)" : "var(--bad, #d9534f)"), h("span", { class: "e-val" }, `${q} · ${Math.round((q / av.length) * 100)}%`)); }),
      (() => { // taxa de acerto por semana (8 semanas)
        const sems = Array.from({ length: 8 }, (_, i) => { const a = somaDias(semIni, (i - 7) * 7), b = somaDias(a, 6), l = D.sessoes.filter((s) => s.nota && dia10(s) >= a && dia10(s) <= b); return { a, l }; }).filter((x) => x.l.length);
        return sems.length > 1 ? h("div", { class: "e-bloco" }, h("div", { class: "tit" }, "Taxa de acerto por semana"),
          sems.map((x) => h("div", { class: "e-lin" }, h("span", { class: "e-rot" }, fmt(x.a)), regua(pAcerto(x.l), pAcerto(x.l) >= 70 ? "var(--ok)" : "var(--warn)"), h("span", { class: "e-val" }, `${pAcerto(x.l)}% · ${x.l.length}`)))) : null; })(),
      (() => { // assuntos que mais pedem atenção: pior nota média (mín. 2 avaliações)
        const g = {}; for (const s of av) (g[s.assunto] ||= []).push(s.nota);
        const fracos = Object.entries(g).map(([id, l]) => ({ a: assuntoPor(id), m: l.reduce((t, x) => t + x, 0) / l.length, n: l.length, e: l.filter((x) => x === 1).length })).filter((x) => x.a && x.n >= 2 && x.m < 3).sort((x, y) => x.m - y.m).slice(0, 5);
        return fracos.length ? h("div", { class: "e-bloco" }, h("div", { class: "tit" }, "Assuntos que mais pedem atenção"),
          fracos.map((x) => h("div", { class: "e-parado" }, h("span", { class: "e-pn" }, x.a.titulo, x.a.materia ? h("small", {}, " · " + x.a.materia) : null), tag(x.m < 2 ? "bad" : "warn", `nota ${n1(x.m)} · ${x.e ? plural(x.e, "erro", "erros") : plural(x.n, "revisão", "revisões")}`)))) : null; })(),
      sub((av.length < 10 ? "Amostra pequena (" + av.length + " avaliações): leia as taxas com cautela. " : "") + "Taxa de acerto = revisões avaliadas como Bom ou Fácil. Assuntos com nota média abaixo de 3 (mín. 2 avaliações) voltam com revisões mais frequentes.")]
    : h("p", { class: "vazio" }, "Avalie suas revisões (Errei, Difícil, Bom ou Fácil) para ver o desempenho aqui."));
}
