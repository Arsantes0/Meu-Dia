// Cartão "Histórico de eventos" (aba Análises): só busca quando é aberto.
import { R } from "./config.js";
import { renderizar } from "./estado.js";
import { chamar } from "./sync.js";
import { h } from "../lib/dom.js";

const NOMES = { criada: "Criada", concluida: "Concluída", reaberta: "Reaberta", editada: "Editada", excluida: "Excluída" };
let eventos = null, aberto = false, carregando = false, erro = "", visiveis = 30, buscadoEm = 0;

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
      if (aberto && Date.now() - buscadoEm > 15000) buscar();
    } }, h("summary", {}, "Histórico de eventos"), aberto ? conteudo() : null));
}
