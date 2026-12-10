// Componentes visuais pequenos compartilhados entre as páginas (base).
import { h } from "./dom.js";

// Anel de progresso circular (0–100%). Usado pelo Estudo e pela Casa (cômodos).
export const anel = (pct, ok, rotulo) => {
  const p = Math.min(100, Math.max(0, Math.round(pct)));
  return h("div", { class: "anel" + (ok ? " ok" : ""), style: `--p:${p}`, role: "img", "aria-label": rotulo || `${p}% da meta` }, h("span", {}, p + "%"));
};
