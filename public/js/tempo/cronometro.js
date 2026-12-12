// Cronômetro (continua mesmo fechando a página; a barra do topo é desenhada pelo comum.js).
import { aviso } from "./aviso.js";
import { hojeStr } from "./datas.js";
import { S } from "./estado.js";
import { ls } from "./ls.js";
import { criarRegistro, somarTempo } from "./registros.js";
import { $, confirmar } from "../lib/dom.js";
import { fmtT } from "../lib/formato.js";
import { OPCOES_ALVO, alvoMs, estadoRegressiva, legendaTempo, rotuloAlvo, textoTempo } from "../lib/regressiva.js";
import { agendarFimCronometro, limparProdutor } from "../lib/agenda.js";
import { ligarWakeLock, soltarWakeLock } from "../lib/wake-lock.js";

// cron = { cat, nome, data, t0 (início do trecho atual), acc (ms já acumulados), pausado, alvo (ms da contagem regressiva; 0 = contar para cima) }
const TITULO = document.title;
const decorrido = () => (S.cron.acc || 0) + (S.cron.pausado ? 0 : Date.now() - S.cron.t0);
const guardaCron = () => { ls.set("tempo_cron", S.cron); if (window.cronBarra) window.cronBarra(); };
function restauraExtrasCron() {
  const sel = $("c-livro");
  if (sel && S.cron && S.cron.cat === "Leitura" && (S.cron.livroId || S.cron.livro)) {
    const porId = S.cron.livroId ? [...sel.options].find((o) => o.value === S.cron.livroId) : null;
    const opt = porId || [...sel.options].find((o) => o.textContent === S.cron.livro);
    if (opt) sel.value = opt.value;
  }
  const pg = $("c-pags");
  if (pg) pg.value = S.cron && S.cron.paginas ? S.cron.paginas : "";
  const on = !!S.cron && S.cron.cat === "Leitura";
  if ($("c-livro-box")) $("c-livro-box").hidden = !on;
  if ($("c-pags-box")) $("c-pags-box").hidden = !on;
}
export function cronUI() {
  const run = !!S.cron; $("c-cat").disabled = run;
  montaAlvo(run);
  if (run) { $("c-cat").value = S.cron.cat; $("c-nome").value = S.cron.nome || ""; restauraExtrasCron(); }
  const dis = S.cronSalvando ? " disabled" : "";
  $("c-btns").innerHTML = run
    ? `<div class="grid"><button data-ac="cronPausar"${dis}>${S.cron.pausado ? "Retomar" : "Pausar"}</button><button data-ac="cronParar"${dis}>${S.cronSalvando ? "Salvando…" : "Parar e salvar"}</button><button class="u-w100 sec full"  data-ac="cronDescartar"${dis}>Descartar</button></div>`
    : `<button data-ac="cronIniciar">Iniciar</button>`;
  cronTick();
  agendaFimDoCronometro(); // mantém a agenda alinhada em qualquer redesenho da tela
}
// opções de contagem: só dá para trocar antes de iniciar
function montaAlvo(run) {
  const sel = $("c-alvo");
  if (!sel.options.length) {
    sel.innerHTML = OPCOES_ALVO.map((m) => `<option value="${m}">${rotuloAlvo(m)}</option>`).join("");
    sel.value = String(ls.get("tempo_ultalvo", 0));
    if (sel.value === "") sel.value = "0";
  }
  if (run) { const m = Math.round((S.cron.alvo || 0) / 60000); if (![...sel.options].some((o) => +o.value === m)) sel.add(new Option(rotuloAlvo(m), String(m))); sel.value = String(m); }
  sel.disabled = run;
}
export function cronAlvo() { ls.set("tempo_ultalvo", Number($("c-alvo").value) || 0); }
function cronTick() {
  const reg = $("c-regress"), leg = $("c-legenda");
  if (!S.cron) { $("c-tempo").textContent = "00:00"; $("c-tempo").classList.remove("acabou"); reg.hidden = true; leg.hidden = true; document.title = TITULO; return; }
  const d = decorrido(), alvo = S.cron.alvo || 0, e = estadoRegressiva(alvo, d);
  const t = textoTempo(alvo, d);
  $("c-tempo").textContent = t;
  const acabouFlag = e.regressivo && e.acabou;
  $("c-tempo").classList.toggle("acabou", acabouFlag);
  if (acabouFlag && S.cron) {
    try { navigator.vibrate?.([60, 40, 120]); } catch {} // tato: sinaliza o fim mesmo sem som
    avancarFasePomo(); // se for um ciclo Pomodoro, troca foco ⇄ pausa
  }
  reg.hidden = !e.regressivo;
  if (e.regressivo) reg.firstElementChild.style.width = e.pct + "%"; // CSSOM: a CSP não deixa style="..."
  const txt = legendaTempo(alvo, d);
  if (leg.textContent !== txt) leg.textContent = txt;
  leg.hidden = !txt;
  document.title = `${S.cron.pausado ? "⏸" : e.regressivo ? "⏳" : "⏱"} ${t} · ${S.cron.cat}`;
}
setInterval(cronTick, 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) cronTick(); });

// ---------- integração com a agenda (Service Worker) e WakeLock ----------
// Com contagem regressiva ligada, o app pede para manter a tela acesa (quando o
// aparelho permite) e programa o aviso no Service Worker — ele toca mesmo com a
// página fechada ou escondida atrás de outro app. Sem contagem, nada é agendado.
function ligaWakeSePrecisa() {
  try {
    if (S.cron && S.cron.alvo) ligarWakeLock("registro").catch(() => {});
  } catch {}
}
function agendaFimDoCronometro() {
  try {
    if (!S.cron || S.cron.pausado || !S.cron.alvo) throw new Error("sem contagem ativa");
    const resta = S.cron.alvo - decorrido();
    if (resta <= 0) throw new Error("já venceu");
    agendarFimCronometro("tempo-cronometro", "Fim da contagem · " + S.cron.cat, S.cron.nome || "", resta, "/tempo").catch(() => {});
  } catch {
    limparProdutor("tempo-cronometro").catch(() => {});
  }
}
export function cronIniciar() {
  const lv = $("c-livro"), pg = $("c-pags");
  const liv = lv && lv.selectedOptions[0] ? lv.selectedOptions[0].textContent : "";
  const npg = pg && Number.isFinite(Number(pg.value)) && Number(pg.value) > 0 ? Number(pg.value) : 0;
  const livId = lv && lv.selectedOptions[0] ? lv.selectedOptions[0].value : "";
  S.cron = { id: Date.now(), cat: $("c-cat").value, nome: $("c-nome").value.trim(), t0: Date.now(), acc: 0, pausado: false, data: hojeStr(), alvo: alvoMs($("c-alvo").value), livro: liv, livroId: livId, paginas: npg };
  ls.set("tempo_ultcat", S.cron.cat); guardaCron(); cronUI();
  ligaWakeSePrecisa();
  agendaFimDoCronometro();
}
export function cronCat() { ls.set("tempo_ultcat", $("c-cat").value); }
export function cronNome() { if (S.cron) { S.cron.nome = $("c-nome").value; guardaCron(); } }
export function cronPausar() {
  if (!S.cron) return;
  if (S.cron.pausado) { S.cron.t0 = Date.now(); S.cron.pausado = false; }
  else { S.cron.acc = decorrido(); S.cron.pausado = true; }
  guardaCron(); cronUI();
  agendaFimDoCronometro(); // reprograma (ou cancela) o aviso conforme pausa/retomada
}
const cronZera = () => {
  S.cron = null; guardaCron(); $("c-nome").value = "";
  limparProdutor("tempo-cronometro").catch(() => {});
  soltarWakeLock().catch(() => {});
};
export function cronDescartar(btn) { confirmar(btn, () => { cronZera(); cronUI(); }, "confirmar?"); }
export async function cronParar() {
  if (!S.cron || S.cronSalvando) return;
  const c = S.cron, min = Math.max(1, Math.round(decorrido() / 60000));
  const estavaPausado = c.pausado;
  if (!estavaPausado) cronPausar(); // congela o tempo enquanto salva
  S.cronSalvando = true; cronUI();
  try {
    { const reg = { categoria: c.cat, minutos: min, data: c.data, nome: (c.nome || "").trim(), ...(c.cat === "Leitura" && S.cron && S.cron.livro ? { livro: S.cron.livro } : {}), ...(c.cat === "Leitura" && S.cron && S.cron.livroId ? { livroId: S.cron.livroId } : {}), ...(c.cat === "Leitura" && S.cron && Number.isFinite(S.cron.paginas) && S.cron.paginas > 0 ? { paginas: S.cron.paginas } : {}) };
  const extrasCron = c.cat === "Leitura" && S.cron && (S.cron.livro || (Number.isFinite(S.cron.paginas) && S.cron.paginas > 0));
  await (reg.nome || extrasCron ? criarRegistro(reg) : somarTempo(reg)); }
    cronZera(); aviso(`${min} min salvos em ${c.cat} ✅`, true);
  } catch (e) {
    if (!estavaPausado) cronPausar(); // volta a contar como antes (o intervalo da tentativa não é somado)
    if (!e.login) aviso("Não salvou (o cronômetro continua): " + e.message, false);
  }
  S.cronSalvando = false; cronUI();
}


// Ajustes manuais dos campos do cronometro (persistem junto da sessao em andamento)
export function cronSetLivro(titulo, id) {
  if (!S.cron) return;
  S.cron.livro = titulo || "";
  S.cron.livroId = id || "";
  ls.set("tempo_cron", S.cron);
}
export function cronSetPaginas(n) {
  if (!S.cron) return;
  S.cron.paginas = Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
  ls.set("tempo_cron", S.cron);
}

// ===== Modo Pomodoro: alterna foco/pausa sobre o motor do cronômetro =====
const POMO_CFG_KEY = "tempo_pomo_cfg";
export function pomoCfg() {
  try { return { foco: 25, pausa: 5, ...JSON.parse(localStorage.getItem(POMO_CFG_KEY) || "{}") }; } catch { return { foco: 25, pausa: 5 }; }
}
export function pomoEstado() { return S.pomo || { on: false, fase: "foco", ciclos: 0 }; }
function salvarPomoEst() { try { ls.set("tempo_pomo", S.pomo); } catch {} }
export function avancarFasePomo() {
  const est = S.pomo;
  if (!est || !est.on || !S.cron) return false;
  const cfg = pomoCfg();
  if (est.fase === "foco") {
    est.ciclos = (est.ciclos || 0) + 1;
    est.fase = "pausa"; salvarPomoEst();
    registrarBlocoPomo(cfg.foco);
    trocarFasePomo(cfg.pausa);
    aviso(`Bloco de foco concluído (${cfg.foco} min) — pausa de ${cfg.pausa} min`, true);
  } else {
    est.fase = "foco"; salvarPomoEst();
    trocarFasePomo(cfg.foco);
    aviso(`Pausa concluída — voltando ao foco (${cfg.foco} min)`, true);
  }
  atualizaPomoUI();
  return true;
}
function trocarFasePomo(min) {
  S.cron.alvo = min * 60000; S.cron.t0 = Date.now(); S.cron.acc = 0; S.cron.pausado = false;
  guardaCron(); cronUI(); agendaFimDoCronometro();
}
async function registrarBlocoPomo(min) {
  try { await somarTempo({ categoria: S.cron.cat, minutos: min, data: S.cron.data, nome: "" }); } catch {}
}
function cfgSalvarPomo(k, v) {
  const c = pomoCfg();
  c[k] = Math.max(1, Math.min(k === "foco" ? 120 : 60, Number(v) || (k === "foco" ? 25 : 5)));
  try { ls.set(POMO_CFG_KEY, c); } catch {}
}
export function atualizaPomoUI() {
  const info = $("pomo-info");
  if (!info) return;
  const est = S.pomo;
  const box = $("pomo-box");
  if (box) box.classList.toggle("pomo-on", !!(est && est.on));
  if (!est || !est.on) { info.textContent = ""; return; }
  const cfg = pomoCfg();
  info.textContent = `${est.fase === "pausa" ? "☕ pausa" : "🍅 foco"} de ${(est.fase === "pausa" ? cfg.pausa : cfg.foco)} min · blocos: ${est.ciclos || 0}`;
}
export function pomoLigar() {
  const chk = $("pomo-toggle"), f = $("pomo-foco"), p = $("pomo-pausa");
  if (!chk) return;
  const cfg = pomoCfg();
  if (f && !f.dataset.ligado) { f.value = cfg.foco; f.addEventListener("change", () => { cfgSalvarPomo("foco", f.value); atualizaPomoUI(); }); f.dataset.ligado = "1"; }
  if (p && !p.dataset.ligado) { p.value = cfg.pausa; p.addEventListener("change", () => { cfgSalvarPomo("pausa", p.value); atualizaPomoUI(); }); p.dataset.ligado = "1"; }
  chk.checked = !!(S.pomo && S.pomo.on);
  if (!chk.dataset.ligado) {
    chk.addEventListener("change", () => {
      S.pomo = { ...(S.pomo || { fase: "foco", ciclos: 0 }), on: chk.checked };
      salvarPomoEst();
      if (chk.checked && S.cron && !S.cron.pausado) { const cf = pomoCfg(); trocarFasePomo(S.pomo.fase === "pausa" ? cf.pausa : cf.foco); }
      atualizaPomoUI();
    });
    chk.dataset.ligado = "1";
  }
  atualizaPomoUI();
}

