// Aba Progresso: metas no topo (painel de impulso), manutenção e análises recolhidas.
// Reaproveita as telas que já existiam — nada foi perdido, só mudou o lugar.
import { painelImpulso } from "./impulso.js";
import { telaAnalises } from "./analises.js";
import { caixaManut, telaManutencao } from "./manutencao.js";
import { atrasada } from "../dados.js";
import { D, S } from "../estado.js";
import { $, h } from "../../lib/dom.js";
import { plural } from "../../lib/formato.js";

// Os mesmos elementos são reaproveitados entre redesenhos para os blocos não fecharem sozinhos.
const manutDet = h("details", { id: "tarefas-manutencao" }, h("summary", {}, "Manutenção e recorrência"));
const analisesDet = h("details", { id: "tarefas-detalhes" }, h("summary", {}, "Ver detalhes"));
{ // links antigos (#analises) chegam com o bloco já aberto
  const [h0] = String(location.hash || "").replace(/^#/, "").split("?");
  if (h0 === "analises") analisesDet.open = true;
}

export function telaProgresso() {
  return [painelImpulso(), manutDet, analisesDet, caixaManut];
}

function resumoProgresso() {
  const abertas = D.tarefas.filter((t) => t.status !== "Feito");
  const atras = abertas.filter(atrasada).length;
  return `${abertas.length} tarefas em aberto · ${plural(atras, "pendente", "pendentes")}`;
}

// As telas recolhidas só são montadas com o bloco aberto. Elas escrevem no resumo do topo,
// que é único para a página — por isso o texto é definido depois de montar os dois blocos.
export function desenhaProgresso() {
  if (!S.logado || !S.temDados) return;
  manutDet.replaceChildren(manutDet.firstElementChild, ...(manutDet.open ? telaManutencao() : []));
  analisesDet.replaceChildren(analisesDet.firstElementChild, ...(analisesDet.open ? telaAnalises() : []));
  $("resumo").textContent = resumoProgresso();
}
manutDet.addEventListener("toggle", () => { if (S.logado && S.temDados) desenhaProgresso(); });
analisesDet.addEventListener("toggle", () => { if (S.logado && S.temDados) desenhaProgresso(); });
