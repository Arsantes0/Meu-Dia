// Componente compartilhado "Progresso desta semana" (usado nas abas Hoje e Análises do Pedal).
import { D, S, renderizar, anunciar } from "./estado.js";
import { int, km1 } from "./formato.js";
import { segundaDe, semanaCorrente, totalPeriodo } from "./dados.js";
import { somaDias } from "../lib/datas.js";
import { h } from "../lib/dom.js";
import { hm } from "../lib/formato.js";

export function cardProgressoSemana() {
  const cor = "var(--c-pedal)";
  const wk = semanaCorrente(D.saidas, D.hoje);
  const ref = D.metaRef, carregado = D.metaRefCarregado;
  const meta = Number(D.meta?.semanaKm) || 0;
  const antIni = somaDias(segundaDe(D.hoje), -7), antFim = somaDias(antIni, 6);
  const ant = totalPeriodo(D.saidas, antIni, antFim);
  const delta = ant.km > 0 ? ((wk.km - ant.km) / ant.km) * 100 : null;

  // Barra: quilometragem contra a meta exclusiva; senão minutos contra a referência espelhada do Tempo.
  let pct = null, linha = "";
  if (meta > 0) {
    pct = Math.min(100, Math.round((wk.km / meta) * 100));
    linha = `Meta exclusiva: ${km1(meta)} km/semana — você fez ${km1(wk.km)} km (${pct}%).`;
  } else if (!carregado) linha = "Buscando a sua referência semanal…";
  else if (!ref) linha = "Sem meta de Atividade física definida no Tempo — defina por lá para acompanhar aqui.";
  else if (ref.modo === "minutos") {
    pct = ref.minSemana > 0 ? Math.min(100, Math.round((wk.min / ref.minSemana) * 100)) : 0;
    linha = `Meta semanal (espelhada do Tempo): ${hm(ref.minSemana)} de atividade — você fez ${hm(wk.min)} (${pct}%).`;
  } else {
    linha = `Meta semanal (espelhada do Tempo): ${ref.vezes}× de pelo menos ${hm(ref.minPorVez)} — você tem ${int(wk.n)} saída(s) nesta semana.`;
  }

  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Progresso desta semana"),
    S.celebrarSemana ? h("div", {
      class: "banner-celebr",
      style: "display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--warn-bg,#fdf0d5);color:var(--warn-ink,#7a4f01);border-radius:10px;padding:8px 12px;margin-bottom:8px;font-size:.95rem",
    },
      h("b", {}, S.celebrarSemana.titulo),
      h("span", { style: "flex:1 1 auto" }, S.celebrarSemana.detalhe),
      h("button", { type: "button", class: "btn sec peq", onclick: () => { S.celebrarSemana = null; renderizar(); } }, "Fechar"),
    ) : null,
    pct !== null ? h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(pct), "data-bg": cor })) : null,
    h("div", { class: "linha-info mut" }, linha),
    h("div", { class: "linha-info mut" },
      `${int(wk.n)} saídas · ${km1(wk.km)} km · ${hm(wk.min)} pedaladas`,
      delta !== null ? (delta >= 0 ? ` · ${Math.round(delta)}% a mais que a semana passada` : ` · ${Math.abs(Math.round(delta))}% abaixo da semana passada`) : null,
    ),
  );
}

// Semana ISO-8601 (ano + número) para guardar a celebração uma vez por semana.
function isoSemana(d) {
  const dt = new Date(d + "T12:00:00Z");
  const dia = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dia);
  const ano = dt.getUTCFullYear();
  const inicio = new Date(Date.UTC(ano, 0, 1));
  const num = Math.ceil(((dt - inicio) / 86400000 + 1) / 7);
  return `${ano}-W${String(num).padStart(2, "0")}`;
}

// Detecta (uma vez por semana ISO) quando a meta da semana foi batida e monta a faixa comemorativa.
export function checarCelebracao() {
  if (!S.logado || !S.temDados) return;
  const wk = semanaCorrente(D.saidas, D.hoje);
  const metaKm = Number(D.meta?.semanaKm) || 0;
  const ref = D.metaRef;
  let bateu = false, texto = "";
  if (metaKm > 0) {
    bateu = wk.km >= metaKm;
    texto = `Meta exclusiva da semana batida: ${km1(wk.km)} km de ${km1(metaKm)} km.`;
  } else if (D.metaRefCarregado && ref) {
    if (ref.modo === "minutos") {
      bateu = wk.min >= ref.minSemana;
      texto = `Meta semanal batida: ${hm(wk.min)} de ${hm(ref.minSemana)} de atividade.`;
    } else {
      bateu = wk.n >= ref.vezes;
      texto = `Meta semanal batida: ${int(wk.n)} saídas de pelo menos ${hm(ref.minPorVez)}.`;
    }
  }
  if (!bateu) return;
  const chave = "pedal_celeb_" + isoSemana(D.hoje);
  try { if (localStorage.getItem(chave)) return; localStorage.setItem(chave, D.hoje); } catch {}
  S.celebrarSemana = { titulo: "🎉 Meta desta semana batida!", detalhe: texto };
  try { navigator.vibrate?.([35, 25, 45]); } catch {}
  anunciar("🎉 " + texto);
  renderizar();
}
