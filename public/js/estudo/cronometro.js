// Cronômetro com contagem regressiva opcional (fica guardado no aparelho: sobrevive a recarregar a página).
import { registrarSessao } from "./acoes.js";
import { ALVO_TIPO, CRON, DICA_ALVO, OPCOES_ALVO_ESTUDO, TIPOS } from "./config.js";
import { assuntoPor, pendentesRev } from "./dados.js";
import { D, S, irAba, renderizar } from "./estado.js";
import { opcoesAssunto, painelNota } from "./ui.js";
import { hojeBR } from "../lib/datas.js";
import { $, confirmar, h } from "../lib/dom.js";
import { fmtT, hm } from "../lib/formato.js";
import { alvoMs, estadoRegressiva, legendaTempo, rotuloAlvo, textoTempo } from "../lib/regressiva.js";
import { agendarFimCronometro, limparProdutor } from "../lib/agenda.js";
import { ligarWakeLock, soltarWakeLock } from "../lib/wake-lock.js";

export const cronLer = () => { try { const c = JSON.parse(localStorage.getItem(CRON)); return c && c.assunto && c.t0 ? c : null; } catch { return null; } };
export const cronSalvar = (c) => {
  try { c ? localStorage.setItem(CRON, JSON.stringify(c)) : localStorage.removeItem(CRON); } catch {}
  sincronizaAgendaEstudo(); // toda mudança de estado refaz (ou apaga) a programação do aviso
};
export const cronMs = (c) => (c.acc || 0) + (c.pausado ? 0 : Date.now() - c.t0);
const ALVO_K = "estudo_ultalvo";
const alvoPref = () => { try { return Number(localStorage.getItem(ALVO_K)) || 0; } catch { return 0; } };
// contagem escolhida agora; sem escolha, vale a sugerida para o tipo (Prática oral = 10 min, Simulado = 3 h) ou a última usada
const alvoDe = (tipo) => S.alvoSel ?? ALVO_TIPO[tipo] ?? alvoPref();
// Revisa a agenda do Service Worker conforme o cronômetro deste aparelho: quando há
// contagem correndo, programa o aviso do fim; quando não há mais, apaga a programação.
function sincronizaAgendaEstudo() {
  try {
    const c = cronLer();
    if (!c || c.pausado) { limparProdutor("estudo-cronometro").catch(() => {}); return; }
    const resta = (c.alvo || 0) - cronMs(c);
    if (!c.alvo || resta <= 0) { limparProdutor("estudo-cronometro").catch(() => {}); return; }
    const a = assuntoPor(c.assunto);
    agendarFimCronometro("estudo-cronometro", "Fim do cronômetro de estudo", (a && a.titulo) || "", resta, "/estudo").catch(() => {});
  } catch {
    limparProdutor("estudo-cronometro").catch(() => {});
  }
}
export function cronIniciar() {
  if (!S.selAssunto) return;
  const alvo = alvoMs(alvoDe(S.tipoSel));
  cronSalvar({ id: Date.now(), assunto: S.selAssunto, tipo: S.tipoSel, t0: Date.now(), acc: 0, pausado: false, alvo });
  S.alvoSel = undefined;
  if (alvo) ligarWakeLock("estudo").catch(() => {});
  renderizar();
}
export function cronPausa() { const c = cronLer(); if (!c) return; if (c.pausado) { c.pausado = false; c.t0 = Date.now(); } else { c.acc = cronMs(c); c.pausado = true; } cronSalvar(c); renderizar(); }
export async function cronConcluir() {
  const c = cronLer(); if (!c) return;
  if (c.tipo === "Revisão") { c.acc = cronMs(c); c.pausado = true; c.avaliar = true; cronSalvar(c); return renderizar(); } // pede a nota antes de registrar
  const min = Math.max(1, Math.round(cronMs(c) / 60000));
  if (await registrarSessao(c.assunto, min, hojeBR(), c.tipo)) { cronSalvar(null); soltarWakeLock().catch(() => {}); renderizar(); }
}
// atualiza o tempo (restante, se houver contagem regressiva), a faixa que encolhe e a legenda
function pintaTempo() {
  const c = cronLer(), el = $("cron-tempo"); if (!c || !el) return;
  const ms = cronMs(c), e = estadoRegressiva(c.alvo || 0, ms);
  el.textContent = textoTempo(c.alvo || 0, ms);
  el.classList.toggle("acabou", e.regressivo && e.acabou);
  const reg = $("cron-regress"); if (reg && e.regressivo) reg.firstElementChild.style.width = e.pct + "%";
  const leg = $("cron-legenda"); if (leg) { const t = legendaTempo(c.alvo || 0, ms); if (leg.textContent !== t) leg.textContent = t; }
}
setInterval(pintaTempo, 1000);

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
    setTimeout(pintaTempo, 0); // a faixa não volta a 100% a cada redesenho
    return h("div", { class: "painel cron" + (c.pausado ? " pausado" : "") },
      h("div", { class: "topo" }, h("span", { class: "tit" }, c.pausado ? "⏸ Pausado" : "⏱ Estudando"), h("span", { class: "pill none" }, c.tipo)),
      h("div", { class: "cron-nome" }, a ? a.titulo : "Assunto removido", a && a.materia ? h("small", {}, " · " + a.materia) : null),
      h("div", { class: "cron-tempo", id: "cron-tempo", role: "timer" }, textoTempo(c.alvo || 0, cronMs(c))),
      c.alvo ? h("div", { class: "regress", id: "cron-regress", "aria-hidden": "true" }, h("i", {})) : null,
      c.alvo ? h("p", { class: "cron-legenda", id: "cron-legenda" }, legendaTempo(c.alvo, cronMs(c))) : null,
      h("div", { class: "cron-bt" },
        h("button", { class: "btn sec", onclick: cronPausa }, c.pausado ? "Retomar" : "Pausar"),
        h("button", { class: "btn", onclick: cronConcluir }, "Concluir e registrar"),
        h("button", { class: "btn sec", onclick: (e) => confirmar(e.currentTarget, () => { cronSalvar(null); renderizar(); }) }, "Descartar")));
  }
  if (!D.assuntos.length) return h("div", { class: "painel" }, h("div", { class: "tit" }, "⏱ Cronômetro"), h("p", { class: "vazio" }, "Cadastre um assunto para começar a estudar."), h("button", { class: "btn", onclick: () => irAba("assuntos") }, "Adicionar assunto"));
  if (!assuntoPor(S.selAssunto)) S.selAssunto = (pendentesRev()[0] || D.assuntos.find((a) => a.status !== "Dominado") || D.assuntos[0]).id;
  const sel = h("select", { "aria-label": "Assunto", onchange: (e) => { S.selAssunto = e.target.value; } }, opcoesAssunto(S.selAssunto));
  return h("div", { class: "painel" },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "⏱ Cronômetro")),
    h("div", { class: "chips mini", style: "margin-bottom:10px", role: "group", "aria-label": "Tipo de sessão" }, TIPOS.map((t) => h("button", { type: "button", class: "chip", "aria-pressed": String(S.tipoSel === t), onclick: () => { S.tipoSel = t; S.alvoSel = undefined; renderizar(); } }, t))),
    sel,
    h("select", { "aria-label": "Tipo de contagem", class: "u-mt8", onchange: (e) => { S.alvoSel = Number(e.target.value); try { localStorage.setItem(ALVO_K, e.target.value); } catch {} } },
      OPCOES_ALVO_ESTUDO.map((m) => h("option", { value: String(m), selected: m === alvoDe(S.tipoSel) }, rotuloAlvo(m) + (DICA_ALVO[m] || "")))),
    h("button", { class: "btn cron-ini", onclick: cronIniciar }, "▶ Iniciar"));
}
