// Regras puras de ordenação das tarefas — sem DOM nem localStorage, para poderem ser testadas fora do navegador.
// As posições vêm sempre de uma função getPos(t) => número (valores altos jogam a tarefa para o fim).

// Mescla a nova ordem das tarefas visíveis dentro da trilha atual: as visíveis ocupam, na nova ordem,
// os lugares que já ocupavam; as demais mantêm o seu lugar; as tarefas novas vão para o fim.
export function mesclarOrdem(cur, visiveis) {
  const naTrilha = new Set(cur);
  const fila = visiveis.filter((id) => naTrilha.has(id)), vis = new Set(fila);
  const out = cur.map((id) => (vis.has(id) ? fila.shift() : id));
  return [...out, ...visiveis.filter((id) => !naTrilha.has(id))];
}

// Diferença entre a ordem pedida (ids na posição nova) e as posições conhecidas das tarefas:
// devolve [{id, pos}] apenas dos itens que realmente mudaram — sem valor gravado conta como mudança.
export function deltaOps(tarefas, ids, campo) {
  const antigas = new Map(tarefas.map((t) => [t.id, t[campo] ?? undefined]));
  const ops = [];
  ids.forEach((id, i) => { if (antigas.get(id) !== i) ops.push({ id, pos: i }); });
  return ops;
}

// ----- critérios de comparação (puros) -----
export const critPrioridade = (ordem) => (a, b) => (ordem[a.prioridade] ?? 3) - (ordem[b.prioridade] ?? 3);
export const critVencimento = () => (a, b) => (a.venc || "9999-99-99").localeCompare(b.venc || "9999-99-99"); // atrasadas primeiro; sem data por último
export const critNome = () => (a, b) => a.nome.localeCompare(b.nome, "pt-BR");
export const critTipo = () => (a, b) => (a.tipo ? 0 : 1) - (b.tipo ? 0 : 1) || a.tipo.localeCompare(b.tipo, "pt-BR"); // sem tipo por último
export const critPosicao = (getPos) => (a, b) => getPos(a) - getPos(b);

// Critérios de cada modo de ordenação (ctx: { ordem, posManual, posRotina })
export function criteriosPara(modo, ctx) {
  const { ordem, posManual, posRotina } = ctx || {};
  switch (modo) {
    case "venc": return [critVencimento(), critPrioridade(ordem), critNome()];
    case "tipo": return [critTipo(), critPrioridade(ordem), critVencimento(), critNome()];
    case "nome": return [critNome()];
    case "manual": return [critPosicao(posManual), critPrioridade(ordem), critVencimento(), critNome()];
    case "rotina": return [critPosicao(posRotina), critPrioridade(ordem), critVencimento(), critNome()];
    default: return [critPrioridade(ordem), critVencimento(), critNome()];
  }
}

// Concluídas sempre por último; depois os critérios em sequência, parando no primeiro que desempatar
export function montarComparador(feita, criterios) {
  return (a, b) => {
    const f = feita(a) - feita(b); if (f) return f;
    for (const c of criterios) { const r = c(a, b); if (r) return r; }
    return 0;
  };
}
