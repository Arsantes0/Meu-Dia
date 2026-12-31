// Aba Metas: visão consolidada das metas do estudo — meta diária, metas semanais por matéria
// e o acompanhamento do mestrado. Reaproveita os painéis que já existem nas outras abas.
import { S } from "../estado.js";
import { ajustarMetaDia } from "../acoes.js";
import { painelFrentes } from "../frentes.js";
import { painelMestrado } from "../mestrado.js";
import { hm } from "../../lib/formato.js";
import { h } from "../../lib/dom.js";

export function telaMetas() {
  const cardMetaDia = h("div", { class: "painel", style: "padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap" },
    h("span", { class: "mut" }, "Meta de hoje:"),
    h("b", { class: "grande" }, hm(S.metaDia)),
    h("span", { style: "display:flex;gap:6px" },
      h("button", { class: "btn sec peq", onclick: () => ajustarMetaDia(-15) }, "−15 min"),
      h("button", { class: "btn sec peq", onclick: () => ajustarMetaDia(15) }, "+15 min")),
    h("span", { class: "mut" }, "— mesma meta lida pela página Tempo."));
  // V122: integração Estudo → Tempo (espelhamento das sessões). Preferência guardada localmente.
  let espOn = true; try { espOn = localStorage.getItem("estudo_espelho") !== "off"; } catch {}
  const integraPainel = h("div", { class: "painel", style: "padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap" },
    h("label", { class: "chk-linha" },
      h("input", { type: "checkbox", checked: espOn ? "" : false, onchange: (e) => { try { localStorage.setItem("estudo_espelho", e.target.checked ? "on" : "off"); } catch {} } }),
      h("span", {}, "Integração com o Tempo: somar cada sessão no registro “Estudo” do dia")),
    h("span", { class: "mut" }, "O tempo aparece na página Tempo e no Foco."));
  return [
    cardMetaDia,
    integraPainel,
    painelFrentes(),
    painelMestrado(),
    h("p", { class: "mut" }, "Estas metas consideram todo o estudo (o filtro de área não se aplica aqui). As metas semanais acima também aparecem em Estudar › Plano."),
  ];
}
