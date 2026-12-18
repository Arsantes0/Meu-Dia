// retrato.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { h } from "../lib/dom.js";
import { S, D } from "./estado.js";


// Laço com o orquestrador (main): redesenha após aplicar o retrato salvo.
let _rerender = () => {};
export function configurarRetrato(ctx) { _rerender = ctx.rerender || (() => {}); }
export function estaUsandoRetrato() { return usandoRetrato; }
export function encerrarRetrato() { usandoRetrato = false; }
// ------- Fase 8 · último retrato válido (offline/fast-start) -------
const K_RETRATO = "foco_retrato_v1";
let usandoRetrato = false;

function salvarRetrato() {
  try {
    const d = D.dados || {};
    const payload = { ts: Date.now(), fontes: { tempo: d.tempo || null, estudo: d.estudo || null, tarefas: d.tarefas || null, pedal: d.pedal || null } };
    localStorage.setItem(K_RETRATO, JSON.stringify(payload));
  } catch { /* cota cheia: sem retrato desta vez */ }
}

function lerRetratoPayload() {
  try {
    const v = JSON.parse(localStorage.getItem(K_RETRATO) || "null");
    return v && v.fontes ? v : null;
  } catch { return null; }
}

function iniciarComRetrato() {
  const p = lerRetratoPayload();
  if (!p) return;
  D.dados = Object.assign({}, D.dados || {}, p.fontes);
  usandoRetrato = true;
  S.logado = true;
  S.temDados = true;
  _rerender();                       // já mostra enquanto a rede responde
}

function bannerRetrato() {
  if (!usandoRetrato) return null;
  const p = lerRetratoPayload();
  const t = p && p.ts ? new Date(p.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "de antes";
  return h("div", { class: "card aviso-card" },
    h("h2", { class: "u-mt0" }, "Mostrando o último retrato"),
    h("p", { class: "mut" }, "Salvo às " + t + " · os dados podem estar desatualizados até a atualização terminar."));
}



export { salvarRetrato, lerRetratoPayload, iniciarComRetrato, bannerRetrato };
