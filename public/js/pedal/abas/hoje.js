// Aba Hoje do Pedal: resumo da semana + últimas saídas.
import { TIPOS } from "../config.js";
import { D, S } from "../estado.js";
import { esc, int, km1, quando, esforcoTexto } from "../formato.js";
import { apagarSaida, cancelarEdicaoSaida, editarSaida } from "../formulario.js";
import { $, h } from "../../lib/dom.js";
import { hm } from "../../lib/formato.js";
import { segundaDe, semanaCorrente, totalPeriodo } from "../dados.js";
import { somaDias } from "../../lib/datas.js";

function cardSemana() {
  const cor = "var(--c-atividade)";
  const wk = semanaCorrente(D.saidas, D.hoje);
  const ref = D.metaRef, carregado = D.metaRefCarregado;
  const antIni = somaDias(segundaDe(D.hoje), -7), antFim = somaDias(antIni, 6);
  const ant = totalPeriodo(D.saidas, antIni, antFim);
  const delta = ant.km > 0 ? ((wk.km - ant.km) / ant.km) * 100 : null;

  // Referência semanal espelhada da página Tempo (categoria Atividade física)
  let linha = "";
  let pct = null;
  if (!carregado) linha = "Buscando a sua referência semanal…";
  else if (!ref) linha = "Sem meta de Atividade física definida no Tempo — defina por lá para acompanhar aqui.";
  else if (ref.modo === "minutos") {
    pct = ref.minSemana > 0 ? Math.min(100, Math.round((wk.min / ref.minSemana) * 100)) : 0;
    linha = `Meta semanal (espelhada do Tempo): ${hm(ref.minSemana)} de atividade — você fez ${hm(wk.min)} (${pct}%).`;
  } else {
    linha = `Meta semanal (espelhada do Tempo): ${ref.vezes}× de pelo menos ${hm(ref.minPorVez)} — você tem ${int(wk.n)} saída(s) nesta semana.`;
  }

  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Esta semana"),
    h("div", { class: "mut" }, linha),
    pct !== null ? h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(pct), "data-bg": cor })) : null,
    h("div", { class: "linha-info mut" },
      `${int(wk.n)} saídas · ${hm(wk.min)} pedaladas`,
      delta !== null ? (delta >= 0 ? ` · ${Math.round(delta)}% a mais que a semana passada` : ` · ${Math.abs(Math.round(delta))}% abaixo da semana passada`) : null,
    ),
  );
}

function itemSaida(s) {
  const feitoIcon = "";
  return h("div", { class: "item" },
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, s.titulo || `${s.tipo || "Pedal"} · ${km1(s.distancia)} km`),
      h("div", { class: "meta" },
        h("span", { class: "pill tipo" }, s.tipo || ""),
        " ",
        `${km1(s.distancia)} km · ${hm(Number(s.duracao) || 0)}${s.percepcao ? ` · esforço: ${esc(esforcoTexto(s.percepcao))}` : ""}${s.fc ? ` · FC ${int(s.fc)}` : ""}${s.cadencia ? ` · cad ${int(s.cadencia)}` : ""}${s.bike ? ` · ${esc(s.bike)}` : ""}`,
      ),
      h("div", { class: "meta mut" }, quando(s.data, D.hoje) + (s.notas ? ` · ${esc(s.notas)}` : "")),
    ),
    h("div", { class: "acoes" },
      h("button", { class: "sec", onclick: () => editarSaida(s) }, "editar"),
      " ",
      h("button", { class: "sec", onclick: () => apagarSaida(s.id) }, "apagar"),
    ),
  );
}

export function telaHoje() {
  const recentes = [...D.saidas]
    .sort((a, b) => String(b.data).localeCompare(String(a.data)))
    .slice(0, 12);

  const cab = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Últimas saídas"),
    h("p", { class: "mut u-fx100p" }, "Toque em editar para corrigir valores; o registro novo aparece no topo."),
  );

  const lista = recentes.length
    ? recentes.map(itemSaida)
    : [h("div", { class: "item" }, h("div", { class: "corpo" },
        h("div", { class: "nome" }, "Nenhuma saída registrada ainda"),
        h("div", { class: "meta mut" }, "Use o formulário acima para registrar o primeiro pedal.")))];

  return [cardSemana(), cab, ...lista,
    recentes.length >= 12 ? h("div", { class: "mut" }, "Mostrando as 12 mais recentes; use as Análises para o panorama completo.") : null,
  ].filter(Boolean);
}
