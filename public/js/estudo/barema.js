// Autoavaliação do anteprojeto pelo barema: nota de 0 a 5 em cada critério, com histórico para ver a evolução entre versões.
// Para seguir o barema oficial do edital (critérios e pesos), edite CRITERIOS: [chave de 2 a 12 letras minúsculas, nome, o que olhar].
import { salvarCfg } from "./acoes.js";
import { oferecerDesfazer } from "../lib/desfazer.js";
import { D } from "./estado.js";
import { campo, regua, tag } from "./ui.js";
import { confirmar, detalhes, h } from "../lib/dom.js";

export const CRITERIOS = [
  ["obj", "Objeto delimitado", "tema, recorte, sujeitos e contexto bem definidos"],
  ["perg", "Pergunta e objetivos articulados", "a pergunta de pesquisa e os objetivos se respondem"],
  ["fund", "Fundamentação consistente", "referencial coerente com o objeto e bem dialogado"],
  ["cron", "Cronograma", "etapas viáveis dentro do prazo do curso"],
  ["etic", "Ética", "cuidados éticos e, se couber, submissão ao comitê"],
];
const MAX = 5, NIVEIS = ["0 · ausente", "1 · muito fraco", "2 · fraco", "3 · razoável", "4 · bom", "5 · excelente"];
const historico = () => (D.cfg && D.cfg.barema) || [];
const total = (e) => CRITERIOS.reduce((t, [k]) => t + (e.n[k] || 0), 0);
const pct = (e) => Math.round((total(e) / (CRITERIOS.length * MAX)) * 100);
const dataBR = (d) => d.split("-").reverse().join("/");
const corNota = (v) => (v >= 4 ? "var(--ok)" : v === 3 ? "var(--warn)" : "var(--bad, #d9534f)");

export function painelBarema() {
  const hist = historico(), ult = hist[hist.length - 1], ant = hist[hist.length - 2];
  const fraco = ult ? CRITERIOS.reduce((m, c) => ((ult.n[c[0]] || 0) < (ult.n[m[0]] || 0) ? c : m), CRITERIOS[0]) : null;
  return h("div", { class: "painel" },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "📝 Autoavaliação do anteprojeto"), ult ? tag(pct(ult) >= 70 ? "ok" : "warn", `${pct(ult)}%`) : tag("neu", "sem avaliação")),
    ult ? [h("div", { class: "meta" }, `Última: ${dataBR(ult.d)}${ult.o ? " · " + ult.o : ""}${ant ? ` · ${pct(ult) - pct(ant) >= 0 ? "+" : ""}${pct(ult) - pct(ant)} pontos vs. a anterior` : ""}`),
      CRITERIOS.map(([k, nome]) => { const v = ult.n[k] || 0, d = ant ? v - (ant.n[k] || 0) : 0;
        return h("div", { class: "prazo-lin" }, h("div", { class: "topo" }, h("div", { class: "nome" }, nome), tag(v >= 4 ? "ok" : v === 3 ? "warn" : "pend", `${v}/${MAX}${d ? (d > 0 ? ` ▲${d}` : ` ▼${-d}`) : ""}`)), regua((v / MAX) * 100, corNota(v))); }),
      (ult.n[fraco[0]] || 0) < MAX ? h("p", { class: "meta" }, h("b", {}, "Ponto mais fraco: "), `${fraco[1]} (${ult.n[fraco[0]] || 0}/${MAX}). Comece a próxima versão por aí.`) : null]
      : h("p", { class: "vazio" }, "Use os critérios do barema como rubrica: avalie o esqueleto agora e compare com cada nova versão."),
    detalhes("novaAval", "Nova autoavaliação", [formAval(ult)]),
    hist.length ? detalhes("histAval", `Histórico (${hist.length})`, [...hist].reverse().map((e) => h("div", { class: "item" },
      h("div", { class: "corpo" }, h("div", { class: "nome" }, `${dataBR(e.d)} · ${pct(e)}%`), e.o ? h("div", { class: "meta" }, e.o) : null),
      h("button", { class: "btn sec peq", "aria-label": "Apagar autoavaliação", onclick: (ev) => confirmar(ev.currentTarget, async () => { const idx = hist.indexOf(e), antes = e; if (await salvarCfg({ barema: hist.filter((x) => x !== e) })) oferecerDesfazer("Autoavaliação apagada.", async () => { const r = [...hist]; r.splice(idx, 0, antes); await salvarCfg({ barema: r.slice(-30) }); }); }) }, "Apagar")))) : null);
}

function formAval(ult) {
  return h("form", { class: "novo form-a", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target, n = {};
    for (const [k] of CRITERIOS) n[k] = Number(f[k].value);
    const item = { d: D.hoje, n }, o = f.obs.value.trim(); if (o) item.o = o;
    const bt = f.querySelector("button"); bt.disabled = true;
    if (!(await salvarCfg({ barema: [...historico(), item].slice(-30) }))) bt.disabled = false;
  } },
    CRITERIOS.map(([k, nome, dica]) => [campo(nome, h("select", { name: k, required: true }, h("option", { value: "" }, "Escolha a nota"),
      NIVEIS.map((t, i) => h("option", { value: String(i), selected: ult && (ult.n[k] ?? -1) === i ? "" : false }, t)))), h("div", { class: "meta" }, dica)]),
    campo("Versão ou observação (opcional)", h("input", { name: "obs", maxlength: 120, placeholder: "ex.: esqueleto em tópicos" })),
    h("button", { class: "btn" }, "Salvar autoavaliação"));
}
