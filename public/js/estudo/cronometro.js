// Cronômetro (fica guardado no aparelho: sobrevive a recarregar a página).
import { registrarSessao } from "./acoes.js";
import { CRON, TIPOS } from "./config.js";
import { assuntoPor, pendentesRev } from "./dados.js";
import { D, S, irAba, renderizar } from "./estado.js";
import { opcoesAssunto, painelNota } from "./ui.js";
import { hojeBR } from "../lib/datas.js";
import { $, confirmar, h } from "../lib/dom.js";
import { fmtT, hm } from "../lib/formato.js";

export const cronLer = () => { try { const c = JSON.parse(localStorage.getItem(CRON)); return c && c.assunto && c.t0 ? c : null; } catch { return null; } };
export const cronSalvar = (c) => { try { c ? localStorage.setItem(CRON, JSON.stringify(c)) : localStorage.removeItem(CRON); } catch {} };
export const cronMs = (c) => (c.acc || 0) + (c.pausado ? 0 : Date.now() - c.t0);
export function cronIniciar() { if (!S.selAssunto) return; cronSalvar({ assunto: S.selAssunto, tipo: S.tipoSel, t0: Date.now(), acc: 0, pausado: false }); renderizar(); }
export function cronPausa() { const c = cronLer(); if (!c) return; if (c.pausado) { c.pausado = false; c.t0 = Date.now(); } else { c.acc = cronMs(c); c.pausado = true; } cronSalvar(c); renderizar(); }
export async function cronConcluir() {
  const c = cronLer(); if (!c) return;
  if (c.tipo === "Revisão") { c.acc = cronMs(c); c.pausado = true; c.avaliar = true; cronSalvar(c); return renderizar(); } // pede a nota antes de registrar
  const min = Math.max(1, Math.round(cronMs(c) / 60000));
  if (await registrarSessao(c.assunto, min, hojeBR(), c.tipo)) { cronSalvar(null); renderizar(); }
}
setInterval(() => { const c = cronLer(), el = $("cron-tempo"); if (c && el) el.textContent = fmtT(cronMs(c)); }, 1000);

export function cronometro() {
  const c = cronLer();
  if (c) {
    const a = assuntoPor(c.assunto);
    if (c.avaliar && a) {
      const min = Math.max(1, Math.round(cronMs(c) / 60000));
      return h("div", { class: "painel cron pausado" },
        h("div", { class: "topo" }, h("span", { class: "tit" }, "✅ Revisão concluída"), h("span", { class: "pill none" }, hm(min))),
        h("div", { class: "cron-nome" }, a.titulo, a.materia ? h("small", {}, " · " + a.materia) : null),
        painelNota(a, async (nota) => { if (await registrarSessao(c.assunto, min, hojeBR(), "Revisão", nota)) { cronSalvar(null); renderizar(); } }, false),
        h("div", { class: "cron-bt" }, h("button", { class: "btn sec", onclick: () => { delete c.avaliar; c.pausado = true; cronSalvar(c); renderizar(); } }, "Voltar ao cronômetro")));
    }
    return h("div", { class: "painel cron" + (c.pausado ? " pausado" : "") },
      h("div", { class: "topo" }, h("span", { class: "tit" }, c.pausado ? "⏸ Pausado" : "⏱ Estudando"), h("span", { class: "pill none" }, c.tipo)),
      h("div", { class: "cron-nome" }, a ? a.titulo : "Assunto removido", a && a.materia ? h("small", {}, " · " + a.materia) : null),
      h("div", { class: "cron-tempo", id: "cron-tempo", role: "timer" }, fmtT(cronMs(c))),
      h("div", { class: "cron-bt" },
        h("button", { class: "btn sec", onclick: cronPausa }, c.pausado ? "Retomar" : "Pausar"),
        h("button", { class: "btn", onclick: cronConcluir }, "Concluir e registrar"),
        h("button", { class: "btn sec", onclick: (e) => confirmar(e.currentTarget, () => { cronSalvar(null); renderizar(); }) }, "Descartar")));
  }
  if (!D.assuntos.length) return h("div", { class: "painel" }, h("div", { class: "tit" }, "⏱ Cronômetro"), h("p", { class: "vazio" }, "Cadastre um assunto para começar a estudar."), h("button", { class: "btn", onclick: () => irAba("assuntos") }, "Adicionar assunto"));
  if (!assuntoPor(S.selAssunto)) S.selAssunto = (pendentesRev()[0] || D.assuntos.find((a) => a.status !== "Dominado") || D.assuntos[0]).id;
  const sel = h("select", { "aria-label": "Assunto", onchange: (e) => { S.selAssunto = e.target.value; } }, opcoesAssunto(S.selAssunto));
  return h("div", { class: "painel" },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "⏱ Cronômetro"), h("div", { class: "chips mini" }, TIPOS.map((t) => h("button", { type: "button", class: "chip", "aria-pressed": String(S.tipoSel === t), onclick: () => { S.tipoSel = t; renderizar(); } }, t)))),
    sel, h("button", { class: "btn cron-ini", onclick: cronIniciar }, "▶ Iniciar"));
}
