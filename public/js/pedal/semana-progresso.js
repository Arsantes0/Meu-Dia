// Componente compartilhado "Progresso desta semana" (usado nas abas Hoje e Análises do Pedal).
import { D } from "./estado.js";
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
    pct !== null ? h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(pct), "data-bg": cor })) : null,
    h("div", { class: "linha-info mut" }, linha),
    h("div", { class: "linha-info mut" },
      `${int(wk.n)} saídas · ${km1(wk.km)} km · ${hm(wk.min)} pedaladas`,
      delta !== null ? (delta >= 0 ? ` · ${Math.round(delta)}% a mais que a semana passada` : ` · ${Math.abs(Math.round(delta))}% abaixo da semana passada`) : null,
    ),
  );
}
