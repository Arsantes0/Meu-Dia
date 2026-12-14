// Aba Hoje do Pedal: resumo da semana + últimas saídas.
import { D, S, renderizar } from "../estado.js";
import { int, km1, quando, esforcoTexto } from "../formato.js";
import { apagarSaida, cancelarEdicaoSaida, editarSaida } from "../formulario.js";
import { esc, h } from "../../lib/dom.js";
import { hm } from "../../lib/formato.js";
import { campoBusca, normaliza } from "../../lib/busca-tarefa.js";
import { cardProgressoSemana, cardPeriodos } from "../semana-progresso.js";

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
  const termo = normaliza(S.buscarSaida);
  const todas = [...D.saidas].sort((a, b) => String(b.data).localeCompare(String(a.data)));
  const filtradas = termo
    ? todas.filter((s) => normaliza([s.titulo, s.bike, s.notas, s.data, esforcoTexto(s.percepcao)].filter(Boolean).join(" ")).includes(termo))
    : todas;
  const recentes = filtradas.slice(0, 50);
  const busca = campoBusca({
    valor: S.buscarSaida, placeholder: "Buscar por bicicleta, notas ou data…",
    onInput: (v) => { S.buscarSaida = v; renderizar(); },
  });

  const cab = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Últimas saídas"),
    h("p", { class: "mut u-fx100p" }, termo
      ? `${filtradas.length} ${filtradas.length === 1 ? "resultado" : "resultados"} para “${termo}”.`
      : "Toque em editar para corrigir valores; o registro novo aparece no topo."),
    busca,
  );

  const lista = recentes.length
    ? recentes.map(itemSaida)
    : [h("div", { class: "item" }, h("div", { class: "corpo" },
        h("div", { class: "nome" }, termo ? "Nenhum pedal corresponde à busca" : "Nenhuma saída registrada ainda"),
        h("div", { class: "meta mut" }, termo ? "Tente outro termo (bicicleta, notas, data)." : "Use o formulário acima para registrar o primeiro pedal.")))];

  return [cardProgressoSemana(), cardPeriodos(), cab, ...lista,
    filtradas.length > recentes.length ? h("div", { class: "mut" }, `Mostrando as ${recentes.length} mais recentes de ${filtradas.length}; use as Análises para o panorama completo.`) : null,
  ].filter(Boolean);
}
