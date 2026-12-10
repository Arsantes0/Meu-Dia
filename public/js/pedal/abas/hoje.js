// Aba Hoje do Pedal: resumo da semana + últimas saídas.
import { D } from "../estado.js";
import { esc, int, km1, quando, esforcoTexto } from "../formato.js";
import { apagarSaida, cancelarEdicaoSaida, editarSaida } from "../formulario.js";
import { h } from "../../lib/dom.js";
import { hm } from "../../lib/formato.js";
import { cardProgressoSemana } from "../semana-progresso.js";

function itemSaida(s) {
  const feitoIcon = "";
  return h("div", { class: "item" },
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, s.titulo || `${km1(s.distancia)} km`),
      h("div", { class: "meta" },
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

  return [cardProgressoSemana(), cab, ...lista,
    recentes.length >= 12 ? h("div", { class: "mut" }, "Mostrando as 12 mais recentes; use as Análises para o panorama completo.") : null,
  ].filter(Boolean);
}
