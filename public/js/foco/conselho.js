// O Conselho — um grupo fictício que lê os números do painel Foco e dá conselhos curtos.
// Regras conservadoras: só opina quando há sinal claro nos dados, sempre citando o motivo.

export function aconselhar(r) {
  const m = r.metricas || {};
  const atencao = r.atencao || [];
  const out = [];

  // Muitas atenções acumuladas: prioridade máxima
  if (atencao.length >= 3) {
    out.push({ nome: "Cida", texto: "Há " + atencao.length + " pontos de atenção ao mesmo tempo — escolha apenas um deles hoje e comece pela tarefa vencida mais simples." });
  }

  // Tarefas vencidas
  if ((m.tarefas && m.tarefas.atrasadas ? m.tarefas.atrasadas : 0) >= 2) {
    out.push({ nome: "Cida", texto: m.tarefas.atrasadas + " tarefas passaram do vencimento. Conclua uma hoje em Manutenção — regularidade vale mais que volume." });
  }

  // Pouco tempo produtivo na semana
  if ((m.tempo && m.tempo.prod7 ? m.tempo.prod7 : 0) < 60) {
    out.push({ nome: "Téo", texto: "A semana tem poucos minutos registrados. Proteja um bloco único de 25–45 min para o que importa, sem interrupções." });
  }

  // Tela como categoria dominante
  if (m.tempo && m.tempo.topCat === "Tela") {
    out.push({ nome: "Marina", texto: "A Tela concentrou seus minutos nesta semana. Troque 30 min dela por uma caminhada ou leitura antes de dormir." });
  }

  // Leitura abaixo de 60% do próprio alvo diário
  if (m.leitura && m.leitura.taxa > 0 && m.leitura.metaDia > 0 && m.leitura.taxa < m.leitura.metaDia * 0.6) {
    out.push({ nome: "Marina", texto: "Ritmo atual de " + Math.round(m.leitura.taxa) + " pág/dia contra meta de " + m.leitura.metaDia + ". Um capítulo curto por dia recoloca nos trilhos." });
  }

  // Revisões de estudo paradas
  if ((m.estudo && m.estudo.pend ? m.estudo.pend : 0) >= 2) {
    out.push({ nome: "Jorge", texto: m.estudo.pend + " revisões esperadas estão paradas. Uma sessão curta hoje derruba a fila inteira." });
  }

  // Sem pedal na semana
  if ((m.pedal && m.pedal.semana ? m.pedal.semana : 0) === 0) {
    out.push({ nome: "Jorge", texto: "Sem pedal nos últimos 7 dias. Uma volta leve de 30–40 min já reinicia a sua sequência." });
  }

  // Recompensa quando vai bem
  if (!out.length && (r.forcas || []).length >= 3) {
    out.push({ nome: "Cida", texto: "Vários indicadores bons nesta semana: mantenha o plano atual, sem aumentar metas agora." });
  }
  if (!out.length) {
    out.push({ nome: "Téo", texto: "Sem urgência clara nos seus números: conclua uma coisa pequena hoje e deixe o resto descansar até amanhã." });
  }
  return out.slice(0, 3);
}
