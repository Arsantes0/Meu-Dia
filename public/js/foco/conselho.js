// O Conselho — um grupo fictício em que cada membro é responsável por UMA página do app
// (Tempo, Leitura, Estudo, Tarefas e Casa, Pedal). Só opina quando há sinal claro nos dados.

export const CONSELHEIROS = [
  { nome: "Téo",    area: "Tempo" },
  { nome: "Marina", area: "Leitura" },
  { nome: "Jorge",  area: "Estudo" },
  { nome: "Cida",   area: "Tarefas e Casa" },
  { nome: "Bia",    area: "Pedal" },
];

export function aconselhar(r) {
  const m = r.metricas || {};
  const atencao = r.atencao || [];
  const forcas = r.forcas || [];
  const out = [];

  // ---------- Cida · Tarefas e Casa ----------
  if (atencao.length >= 3) {
    out.push({ nome: "Cida", area: "Tarefas e Casa", texto: "Há " + atencao.length + " pontos de atenção ao mesmo tempo — escolha apenas um deles hoje e comece pela tarefa vencida mais simples." });
  }
  if ((m.tarefas && m.tarefas.atrasadas ? m.tarefas.atrasadas : 0) >= 2) {
    out.push({ nome: "Cida", area: "Tarefas e Casa", texto: m.tarefas.atrasadas + " tarefas passaram do vencimento. Conclua uma hoje em Manutenção — regularidade vale mais que volume." });
  }
  if (m.tarefas && m.tarefas.rotinaTotal > 0 && m.tarefas.rotinaEmDia < m.tarefas.rotinaTotal) {
    out.push({ nome: "Cida", area: "Tarefas e Casa", texto: (m.tarefas.rotinaTotal - m.tarefas.rotinaEmDia) + " rotina(s) fora do prazo — reincorpore-as antes de assumir compromissos novos." });
  }

  // ---------- Jorge · Estudo ----------
  if ((m.estudo && m.estudo.pend ? m.estudo.pend : 0) >= 2) {
    out.push({ nome: "Jorge", area: "Estudo", texto: m.estudo.pend + " revisões esperadas estão paradas. Uma sessão curta hoje derruba a fila inteira." });
  }
  const fe7 = m.estudo && typeof m.estudo.fe7 === "number" ? m.estudo.fe7 : null;
  if (fe7 === 0 && (m.estudo.totalAss || 0) > 0) {
    out.push({ nome: "Jorge", area: "Estudo", texto: "Sem sessões de estudo nos últimos 7 dias — recomece pela menor revisão." });
  }

  // ---------- Téo · Tempo ----------
  const p7 = m.tempo && typeof m.tempo.prod7 === "number" ? m.tempo.prod7 : null;
  if (p7 !== null && p7 < 60) {
    out.push({ nome: "Téo", area: "Tempo", texto: "A semana tem poucos minutos registrados. Proteja um bloco único de 25–45 min para o que importa, sem interrupções." });
  }
  if (m.tempo && m.tempo.topCat === "Tela") {
    out.push({ nome: "Téo", area: "Tempo", texto: "A Tela concentrou seus minutos nesta semana — troque 30 min dela por outra atividade do seu dia." });
  }

  // ---------- Marina · Leitura ----------
  if (m.leitura && m.leitura.taxa > 0 && m.leitura.metaDia > 0 && m.leitura.taxa < m.leitura.metaDia * 0.6) {
    out.push({ nome: "Marina", area: "Leitura", texto: "Ritmo atual de " + Math.round(m.leitura.taxa) + " pág/dia contra meta de " + m.leitura.metaDia + ". Um capítulo curto por dia recoloca nos trilhos." });
  } else if (m.leitura && m.leitura.pag30 === 0 && (m.leitura.lendo || 0) > 0) {
    out.push({ nome: "Marina", area: "Leitura", texto: "Nenhuma página registrada nos últimos 30 dias — retome com uma leitura leve de 10 páginas por dia." });
  }

  // ---------- Bia · Pedal ----------
  const pedSem = m.pedal && typeof m.pedal.semana === "number" ? m.pedal.semana : null;
  if (pedSem === 0) {
    out.push({ nome: "Bia", area: "Pedal", texto: "Sem pedal nos últimos 7 dias — uma volta leve de 30–40 min já reinicia a sua sequência." });
  } else if (m.pedal && m.pedal.meta > 0 && !m.pedal.bateu && pedSem !== null && pedSem < m.pedal.meta * 0.5) {
    out.push({ nome: "Bia", area: "Pedal", texto: "Falta mais da metade da meta semanal de pedal (" + Math.round(Math.max(0, m.pedal.meta - m.pedal.semana)) + " km) — encaixe um trecho curto ainda esta semana." });
  }

  // ---------- Sem sinal urgente (calmaria ou bons indicadores) ----------
  if (!out.length && forcas.length >= 3) {
    out.push({ nome: "Cida", area: "Geral", texto: "Vários indicadores bons nesta semana: mantenha o plano atual, sem aumentar metas agora." });
  }
  if (!out.length) {
    out.push({ nome: "Cida", area: "Geral", texto: "Sem urgência clara nos seus números: conclua uma coisa pequena hoje e deixe o resto descansar até amanhã." });
  }
  return out.slice(0, 3);
}
