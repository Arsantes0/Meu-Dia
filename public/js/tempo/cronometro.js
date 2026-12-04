// Cronômetro (continua mesmo fechando a página; a barra do topo é desenhada pelo comum.js).
import { aviso } from "./aviso.js";
import { hojeStr } from "./datas.js";
import { S } from "./estado.js";
import { ls } from "./ls.js";
import { criarRegistro, somarTempo } from "./registros.js";
import { $, confirmar } from "../lib/dom.js";
import { fmtT } from "../lib/formato.js";

// cron = { cat, nome, data, t0 (início do trecho atual), acc (ms já acumulados), pausado }
const TITULO = document.title;
const decorrido = () => (S.cron.acc || 0) + (S.cron.pausado ? 0 : Date.now() - S.cron.t0);
const guardaCron = () => { ls.set("tempo_cron", S.cron); if (window.cronBarra) window.cronBarra(); };
export function cronUI() {
  const run = !!S.cron; $("c-cat").disabled = run;
  if (run) { $("c-cat").value = S.cron.cat; $("c-nome").value = S.cron.nome || ""; }
  const dis = S.cronSalvando ? " disabled" : "";
  $("c-btns").innerHTML = run
    ? `<div class="grid"><button data-ac="cronPausar"${dis}>${S.cron.pausado ? "Retomar" : "Pausar"}</button><button data-ac="cronParar"${dis}>${S.cronSalvando ? "Salvando…" : "Parar e salvar"}</button><button class="u-w100 sec full"  data-ac="cronDescartar"${dis}>Descartar</button></div>`
    : `<button data-ac="cronIniciar">Iniciar</button>`;
  cronTick();
}
function cronTick() {
  if (!S.cron) { $("c-tempo").textContent = "00:00"; document.title = TITULO; return; }
  const t = fmtT(decorrido());
  $("c-tempo").textContent = t;
  document.title = `${S.cron.pausado ? "⏸" : "⏱"} ${t} · ${S.cron.cat}`;
}
setInterval(cronTick, 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) cronTick(); });
export function cronIniciar() {
  S.cron = { cat: $("c-cat").value, nome: $("c-nome").value.trim(), t0: Date.now(), acc: 0, pausado: false, data: hojeStr() };
  ls.set("tempo_ultcat", S.cron.cat); guardaCron(); cronUI();
}
export function cronCat() { ls.set("tempo_ultcat", $("c-cat").value); }
export function cronNome() { if (S.cron) { S.cron.nome = $("c-nome").value; guardaCron(); } }
export function cronPausar() {
  if (!S.cron) return;
  if (S.cron.pausado) { S.cron.t0 = Date.now(); S.cron.pausado = false; }
  else { S.cron.acc = decorrido(); S.cron.pausado = true; }
  guardaCron(); cronUI();
}
const cronZera = () => { S.cron = null; guardaCron(); $("c-nome").value = ""; };
export function cronDescartar(btn) { confirmar(btn, () => { cronZera(); cronUI(); }, "confirmar?"); }
export async function cronParar() {
  if (!S.cron || S.cronSalvando) return;
  const c = S.cron, min = Math.max(1, Math.round(decorrido() / 60000));
  const estavaPausado = c.pausado;
  if (!estavaPausado) cronPausar(); // congela o tempo enquanto salva
  S.cronSalvando = true; cronUI();
  try {
    { const reg = { categoria: c.cat, minutos: min, data: c.data, nome: (c.nome || "").trim() }; await (reg.nome ? criarRegistro(reg) : somarTempo(reg)); }
    cronZera(); aviso(`${min} min salvos em ${c.cat} ✅`, true);
  } catch (e) {
    if (!estavaPausado) cronPausar(); // volta a contar como antes (o intervalo da tentativa não é somado)
    if (!e.login) aviso("Não salvou (o cronômetro continua): " + e.message, false);
  }
  S.cronSalvando = false; cronUI();
}
