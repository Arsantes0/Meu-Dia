// Aba Progresso: metas no topo (painel de impulso) e o resto recolhido em "Ver detalhes".
// Reaproveita a tela de Análises inteira — nada foi perdido, só mudou o lugar.
import { painelImpulso } from "./impulso.js";
import { telaAnalises } from "./analises.js";
import { S } from "../estado.js";
import { $, h } from "../../lib/dom.js";

// O mesmo elemento é reaproveitado entre redesenhos para o bloco não fechar sozinho.
const analisesDet = h("details", { id: "tarefas-detalhes" }, h("summary", {}, "Ver detalhes"));
{ // link antigo (#analises) chega com o bloco já aberto
  const [h0] = String(location.hash || "").replace(/^#/, "").split("?");
  if (h0 === "analises") analisesDet.open = true;
}

export function telaProgresso() {
  return [painelImpulso(), analisesDet];
}

// As análises só são montadas com o bloco aberto. Elas escrevem no resumo do topo,
// que continua sendo o da página — por isso o texto é restaurado depois.
export function desenhaProgresso() {
  if (!S.logado || !S.temDados) return;
  const resumo = $("resumo").textContent;
  analisesDet.replaceChildren(analisesDet.firstElementChild, ...(analisesDet.open ? telaAnalises() : []));
  $("resumo").textContent = resumo;
}
analisesDet.addEventListener("toggle", () => { if (S.logado && S.temDados) desenhaProgresso(); });
