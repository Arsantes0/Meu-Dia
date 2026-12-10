// Taxonomia canônica das tarefas — usada por Tarefas, Casa, análises e pelo motor de regras.
// Regras aprovadas: Uma vez só = sem ciclo; Rotina = repete de 1 a 6 dias; Manutenção = repete a cada 7 dias ou mais.
export const UMA_VEZ = "Uma vez só";
export const ROTINA = "Rotina";
export const MANUTENCAO = "Manutenção";
export const MAX_ROTINA = 6; // acima disso é manutenção
export const MIN_MANUT = 7;

export const GRUPOS = [
  [UMA_VEZ, "sem repetição", "ex.: trocar uma lâmpada, montar um móvel"],
  [ROTINA, "repete de 1 a 6 dias", "ex.: lavar roupa toda segunda, alimentar o peixe todo dia"],
  [MANUTENCAO, "repete a cada 7 dias ou mais", "ex.: revisar o carro a cada 90 dias, limpar a caixa d’água a cada 6 meses"],
];

export const grupoDe = (t) => (!t.ciclo ? UMA_VEZ : t.ciclo <= MAX_ROTINA ? ROTINA : MANUTENCAO);

export const temRepete = (t) => !!t.repete || t.ciclo > 0;

// Resumo por grupo para legendas e painéis (contagens puras, sem efeitos colaterais).
export const resumoGrupos = (lista) => {
  const r = { [UMA_VEZ]: 0, [ROTINA]: 0, [MANUTENCAO]: 0 };
  for (const t of lista || []) {
    if (t.status === "Feito") continue;
    r[grupoDe(t)]++;
  }
  return r;
};

// Legenda clicável sobre os grupos de tarefa (usada nos cabeçalhos de lista de Tarefas e Casa).
export const legendaTaxonomia = () => {
  const itens = GRUPOS.map(([nome, desc, ex]) => h("li", {}, h("b", {}, nome), ` — ${desc}`, h("em", { class: "mut" }, `, ${ex}`)));
  return h("details", { class: "legenda-taxonomia" },
    h("summary", {}, "Como funcionam os grupos?"),
    h("ul", {}, ...itens),
    h("p", { class: "mut" }, "Toque para abrir os exemplos — você pode trocar o grupo de uma tarefa em Editar."));
};

import { h } from "./dom.js";
