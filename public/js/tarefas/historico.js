// Cartão "Histórico de eventos" (aba Análises): só busca quando é aberto.
import { R } from "./config.js";
import { ehRotina } from "./dados.js";
import { D, renderizar } from "./estado.js";
import { chamar } from "./sync.js";
import { h } from "../lib/dom.js";
import { compararSemanas } from "../lib/semana-tarefas.js";

const NOMES = { criada: "Criada", concluida: "Concluída", reaberta: "Reaberta", editada: "Editada", excluida: "Excluída" };
let eventos = null, aberto = false, semanaAberta = false, carregando = false, erro = "", visiveis = 30, buscadoEm = 0;

const quando = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

async function buscar() {
  if (carregando) return;
  carregando = true; erro = ""; renderizar();
  try { eventos = (await chamar(R + "/historico")).eventos || []; }
  catch (e) { erro = e.message; }
  buscadoEm = Date.now();
  carregando = false; renderizar();
}

function conteudo() {
  if (erro) return [h("p", { class: "vazio" }, erro), h("button", { type: "button", class: "btn sec peq", onclick: buscar }, "Tentar de novo")];
  if (!eventos) return [h("p", { class: "vazio" }, "Carregando…")];
  if (!eventos.length) return [h("p", { class: "vazio" }, "Nenhum evento ainda. O histórico começa a partir desta versão.")];
  return [
    ...eventos.slice(0, visiveis).map((e) => h("div", { class: "an-lista-item" }, h("div", { class: "corpo" },
      h("div", { class: "an-lista-nome" }, e.nome || "(sem nome)"),
      h("div", { class: "an-lista-meta" }, `${NOMES[e.a] || e.a} · ${quando(e.t)}${e.d ? " · " + e.d.join(", ") : ""}`)))),
    eventos.length > visiveis ? h("button", { type: "button", class: "btn sec peq", onclick: () => { visiveis += 30; renderizar(); } }, "Mostrar mais") : null,
    h("button", { type: "button", class: "btn sec peq", disabled: carregando ? "" : false, onclick: buscar }, carregando ? "Atualizando…" : "Atualizar"),
  ];
}

export function cardHistorico() {
  return h("div", { class: "card" },
    h("details", { open: aberto ? "" : false, ontoggle: (ev) => {
      if (ev.target.open === aberto) return; // redesenho: nada mudou
      aberto = ev.target.open;
      if (aberto && Date.now() - buscadoEm > 15000) buscar(); else renderizar();
    } }, h("summary", {}, "Histórico de eventos"), aberto ? conteudo() : null));
}

const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const sinal = (n) => (n > 0 ? "+" + n : String(n));
const pct = (n, topo) => Math.round((n / topo) * 100);

// par de barras deitadas: esta semana (forte) sobre a anterior (clara), na mesma escala
const par = (nome, x, topo) => h("div", { class: "sem-par", role: "img", "aria-label": `${nome}: ${x.atual} esta semana, ${x.anterior} na anterior` },
  h("div", { class: "sem-par-topo" }, h("span", {}, nome), h("b", {}, sinal(x.atual - x.anterior))),
  [["atual", x.atual], ["ant", x.anterior]].map(([cls, n]) => h("div", { class: "sem-linha" },
    h("div", { class: "sem-trilho" }, h("i", { class: "sem-" + cls, style: `width:${pct(n, topo)}%` })),
    h("small", {}, String(n)))));

// colunas lado a lado por dia: anterior (clara) e atual (forte)
function colunas(dias) {
  const topo = Math.max(1, ...dias.flatMap((d) => [d.atual, d.anterior]));
  const barra = (cls, n) => h("div", { class: "sem-col" }, h("small", {}, n ? String(n) : ""), h("i", { class: "sem-" + cls, style: `height:${pct(n, topo)}%` }));
  return h("div", { class: "sem-dias" }, dias.map((d, i) => h("div", { class: "sem-dia" + (d.futuro ? " futuro" : ""), role: "img",
    "aria-label": `${DIAS[i]}: ${d.futuro ? "ainda não chegou" : d.atual + " esta semana"}, ${d.anterior} na anterior` },
    h("div", { class: "sem-colunas" }, barra("ant", d.anterior), barra("atual", d.atual)),
    h("span", {}, DIAS[i].slice(0, 3)))));
}

// usa o cadastro atual: o histórico não guarda o tipo de repetição
function grupoDe(id) {
  const t = D.tarefas.find((x) => x.id === id);
  return !t ? "Excluídas ou não encontradas" : !t.ciclo ? "Uma vez só" : ehRotina(t) ? "Rotina (1–6d)" : "Manutenção (7d+)";
}

function comparacao() {
  if (erro || !eventos) return conteudo();
  const c = compararSemanas(eventos, D.hoje, grupoDe);
  const tom = !c.completa || !c.delta ? "igual" : c.delta > 0 ? "melhor" : "pior";
  const frase = !c.completa ? "O histórico carregado não cobre a semana anterior inteira, então ainda não dá para dizer qual foi melhor."
    : c.delta > 0 ? "▲ a mais que na semana anterior, até o mesmo dia"
    : c.delta < 0 ? "▼ a menos que na semana anterior, até o mesmo dia"
    : "Empate com a semana anterior, até o mesmo dia";
  const topo = Math.max(1, c.atual, c.anterior);
  return [
    h("div", { class: "sem-destaque sem-" + tom }, c.completa ? h("b", {}, sinal(c.delta)) : null, h("span", {}, frase)),
    par("Total até hoje", c, topo),
    h("p", { class: "an-sub" }, `Semana anterior inteira: ${c.anteriorTotal}`),
    h("h3", {}, "Por dia"),
    colunas(c.dias),
    h("div", { class: "leg" }, h("span", {}, h("i", { class: "dot sem-atual" }), "Esta semana"), h("span", {}, h("i", { class: "dot sem-ant" }), "Anterior")),
    c.grupos.length ? h("h3", {}, "Por tipo") : null,
    ...c.grupos.map((g) => par(g.nome, g, Math.max(1, ...c.grupos.flatMap((x) => [x.atual, x.anterior])))),
    h("div", { class: "an-aviso" }, "Conta conclusões registradas no histórico, descontando as reabertas. Não mede quanto do previsto foi cumprido."),
    h("button", { type: "button", class: "btn sec peq", disabled: carregando ? "" : false, onclick: buscar }, carregando ? "Atualizando…" : "Atualizar"),
  ];
}

export function cardSemana() {
  return h("div", { class: "card" },
    h("details", { open: semanaAberta ? "" : false, ontoggle: (ev) => {
      if (ev.target.open === semanaAberta) return;
      semanaAberta = ev.target.open;
      if (semanaAberta && Date.now() - buscadoEm > 15000) buscar(); else renderizar();
    } }, h("summary", {}, "Semana × semana anterior"), semanaAberta ? comparacao() : null));
}
