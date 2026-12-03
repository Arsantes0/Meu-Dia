// Peças visuais reutilizadas pelas abas.
import { D, S, renderizar } from "./estado.js";
import { NOTAS, agendaRevisao } from "./revisao.js";
import { h } from "../lib/dom.js";
import { n1 } from "../lib/formato.js";

// intervalo em dias → "8 d", "2,5 m" (meses) ou "1 ano"
export const fmtIv = (d) => (d < 30 ? `${d} d` : d < 365 ? `${n1(d / 30)} m` : "1 ano");
export const anel = (pct, ok) => h("div", { class: "anel" + (ok ? " ok" : ""), style: `--p:${Math.min(100, pct)}`, role: "img", "aria-label": `${pct}% da meta` }, h("span", {}, pct + "%"));
export const regua = (pct, cor) => h("div", { class: "regua", "aria-hidden": "true" }, h("i", { style: `width:${Math.max(0, Math.min(100, pct))}%;background:${cor || "var(--primary)"}` }));
export const tag = (cls, txt, titulo) => h("span", { class: "pill " + (cls === "neu" ? "none" : cls), title: titulo || null }, txt);
export const opcoesAssunto = (sel) => {
  const grupos = {};
  for (const a of D.assuntos) (grupos[a.materia || "Sem matéria"] ||= []).push(a);
  return Object.keys(grupos).sort((x, y) => x.localeCompare(y, "pt-BR")).map((m) => h("optgroup", { label: m }, grupos[m].sort((x, y) => x.titulo.localeCompare(y.titulo, "pt-BR")).map((a) => h("option", { value: a.id, selected: a.id === sel ? "" : false }, a.titulo + (a.status === "Dominado" ? " ✓" : "")))));
};

export const campo = (rot, el) => h("label", { class: "campo" }, rot, el);
export const stat = (valor, rotulo) => h("div", { class: "e-st" }, h("b", {}, valor), h("span", {}, rotulo));
export const sub = (txt) => h("div", { class: "e-sub" }, txt);
export function painelNota(a, aoEscolher, pedeMin) {
  const min = pedeMin ? h("input", { type: "number", min: 0, max: 1440, inputmode: "numeric", placeholder: "minutos (opcional)", "aria-label": "Minutos da revisão", class: "nota-min" }) : null;
  return h("div", { class: "nota-box" },
    h("div", { class: "meta" }, "Como foi essa revisão? A próxima será agendada conforme a sua resposta:"),
    h("div", { class: "notas" }, NOTAS.map(([n, ic, nome]) => h("button", { type: "button", class: "btn sec nota n" + n, onclick: () => aoEscolher(n, min ? Number(min.value) : 0) },
      h("span", {}, `${ic} ${nome}`), h("small", {}, "em " + fmtIv(agendaRevisao(a, D.hoje, n).intervalo))))),
    min);
}
export const alternaAval = (id) => { S.avalId = S.avalId === id ? null : id; renderizar(); };
