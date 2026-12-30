// ui-passos.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { h } from "../lib/dom.js";


// ------- composição dos cards (foco primeiro, evidências depois) -------
// Próximos passos por horizonte (abas Hoje · Semana · Mês · Ano), um cartão compacto por item.
const AREAS_PASSO = [
  ["/tempo", "tempo", "⏱️", "Tempo", "Registrar"],
  ["/leitura", "leitura", "📚", "Leitura", "Registrar leitura"],
  ["/estudo", "estudo", "🧠", "Estudo", "Estudar"],
  ["/pedal", "pedal", "🚲", "Pedal", "Registrar saída"],
  ["/tarefas#hoje?casa=1", "casa", "🏠", "Casa", "Ver Casa"],
  ["/tarefas", "tarefas", "✅", "Tarefas", "Ver tarefas"],
];
const areaDoPasso = (href) => AREAS_PASSO.find((a) => String(href || "").startsWith(a[0])) || ["", "geral", "🎯", "Geral", "Abrir"];
let passosAba = null; // horizonte escolhido; null = o primeiro que tem itens

function cartaoPasso(it) {
  const txt = typeof it === "string" ? it : it.t, href = typeof it === "string" ? null : it.href;
  const [, cls, ico, nome, verbo] = areaDoPasso(href);
  const p = typeof it === "object" && Number.isFinite(it.p) ? it.p : null;
  return h("li", { class: "pa-card area-" + cls },
    h("div", { class: "pa-topo" }, h("span", { class: "pa-ico", "aria-hidden": "true" }, ico), h("span", { class: "pa-area" }, nome),
      p != null ? h("span", { class: "pa-pct" }, p + "%") : null),
    h("p", { class: "pa-txt" }, txt),
    p != null ? h("div", { class: "barra-fina", role: "img", "aria-label": p + "% cumprido" }, h("i", { "data-w": String(p) })) : null,
    href ? h("a", { class: "btn sec peq pa-acao", href }, verbo + " ›") : null);
}

function proxPassosCard(r) {
  const grupos = [
    { chave: "hoje", rotulo: "Hoje", vazio: "Nada pendente para hoje.", itens: r.focoDia },
    { chave: "semana", rotulo: "Semana", vazio: "Nada pendente para esta semana.", itens: r.focoSemana },
    { chave: "mes", rotulo: "Mês", vazio: "Nada pendente para este mês.", itens: r.focoMes },
    { chave: "ano", rotulo: "Ano", vazio: "Nada pendente para este ano.", itens: r.focoAno || [] },
  ];
  if (!grupos.some((g) => g.chave === passosAba)) passosAba = (grupos.find((g) => g.itens.length) || grupos[0]).chave;
  const painel = h("div", { class: "pa-painel", role: "tabpanel", id: "pa-painel" });
  const abas = h("div", { class: "pa-abas", role: "tablist", "aria-label": "Horizonte dos próximos passos" });
  const botoes = grupos.map((g) => h("button", {
    type: "button", role: "tab", class: "pa-aba", id: "pa-aba-" + g.chave, "aria-controls": "pa-painel",
    onclick: () => { passosAba = g.chave; pintar(); },
  }, g.rotulo, g.itens.length ? h("span", { class: "pa-n" }, String(g.itens.length)) : null));
  abas.append(...botoes);
  function pintar() {
    const g = grupos.find((x) => x.chave === passosAba);
    botoes.forEach((b, i) => { b.setAttribute("aria-selected", grupos[i].chave === passosAba ? "true" : "false"); });
    painel.setAttribute("aria-labelledby", "pa-aba-" + g.chave);
    painel.replaceChildren(g.itens.length ? h("ul", { class: "pa-lista" }, ...g.itens.map(cartaoPasso)) : h("p", { class: "mut" }, g.vazio));
  }
  pintar();
  const total = grupos.reduce((t, g) => t + g.itens.length, 0);
  return h("div", { class: "card foco-col" },
    h("h2", { class: "u-mt0" }, "Próximos passos"),
    total ? abas : h("p", { class: "mut" }, "Nada pendente por aqui — aproveite o dia."),
    total ? painel : null,
    h("div", { class: "card-links" },
      h("a", { href: "/tarefas" }, "Abrir Tarefas"),
      h("a", { href: "/tempo" }, "Ver Tempo"),
      h("a", { href: "/leitura" }, "Continuar Leitura"),
      h("a", { href: "/estudo" }, "Estudar"),
      h("a", { href: "/pedal" }, "Pedal hoje"))
  );
}



export { proxPassosCard };
