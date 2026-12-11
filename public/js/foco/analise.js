// Motor de análise unificada (funções puras — recebe os dados já baixados pelas páginas).
// Produz: sinais (forças/pontos de atenção) e sugestões de foco para dia, semana e mês.
// Regras conservadoras: só afirma o que os números suportam e sempre diz a base usada.

import { somaDias, DIAS_CURTO } from "../lib/datas.js";

const num = (x) => Number(x) || 0;

const diasAtivos = (lista, ini, fim) => {
  const s = new Set();
  for (const x of lista) {
    if (x && x.data && x.data >= ini && x.data <= fim) s.add(x.data);
  }
  return s.size;
};

// ---------- métricas por área ----------
function metricasTempo(dados, hoje) {
  // Só entram os DIAS FECHADOS (até ontem): de manhã o dia atual ainda está vazio e distorceria a análise.
  const fimDia = somaDias(hoje, -1);
  const reg = ((dados.tempo && dados.tempo.registros) || []).filter((r) => r.data && r.categoria !== "Tela");
  const ini7 = somaDias(fimDia, -6);
  const ini14 = somaDias(fimDia, -13);
  const iniFimAnt = somaDias(fimDia, -7);
  const somaEntre = (ini, ate) => reg.filter((r) => r.data >= ini && r.data <= ate).reduce((t, r) => t + num(r.minutos), 0);
  const prod7 = somaEntre(ini7, fimDia);
  const prodPrev = somaEntre(ini14, iniFimAnt);
  const delta = prodPrev > 0 ? Math.round(((prod7 - prodPrev) / prodPrev) * 100) : null;
  const ativos7 = diasAtivos(reg, ini7, fimDia);
  const porCat = {};
  for (const r of reg) {
    if (r.data >= ini7 && r.data <= fimDia) porCat[r.categoria] = (porCat[r.categoria] || 0) + num(r.minutos);
  }
  const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  return {
    prod7, prodPrev, delta, ativos7,
    topCat: cats.length ? cats[0][0] : null,
    topMin: cats.length ? cats[0][1] : 0,
    worstCat: cats.length ? cats[cats.length - 1][0] : null,
  };
}

function metricasLeitura(dados, hoje) {
  const tempo = dados.tempo || {};
  const ses = tempo.sessoes || []; // sessões de leitura vêm dentro do /api/tudo
  const fimDia = somaDias(hoje, -1); // só dias fechados (ver nota em metricasTempo)
  const ult30 = somaDias(fimDia, -29);
  const pag30 = ses.filter((s) => s.data >= ult30 && s.data <= fimDia).reduce((t, s) => t + num(s.paginas), 0);
  const ativas = diasAtivos(ses.map((s) => ({ data: s.data })), ult30, fimDia);
  const taxa = ativas > 0 ? pag30 / ativas : 0; // páginas por dia ativo
  // sequência de dias seguidos com leitura (contando de trás para frente)
  const datas = new Set(ses.map((s) => s.data));
  const ancLei = datas.has(hoje) ? hoje : fimDia; // continua até hoje se já houve leitura
  let seq = 0;
  for (let i = 0; i < 60; i++) {
    const d = new Date(ancLei + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - i);
    if (datas.has(d.toISOString().slice(0, 10))) seq++; else break;
  }
  const lendo = (tempo.livros || []).filter((l) => l.status === "Lendo").length;
  const metaDia = (tempo.config && tempo.config.leitura && tempo.config.leitura.dia) || null;
  return { pag30, ativas, taxa, seq, lendo, metaDia };
}

function metricasEstudo(dados, hoje) {
  const es = dados.estudo || {};
  const sess = es.sessoes || [];
  const fimDia = somaDias(hoje, -1); // só dias fechados (ver nota em metricasTempo)
  const ult7 = somaDias(fimDia, -6);
  const fez7 = sess.filter((s) => s.data >= ult7 && s.data <= fimDia).length;
  const pend = (es.assuntos || []).filter((a) => a.prox && a.prox <= hoje).length; // prazos seguem comparados ao dia real
  const ini30 = somaDias(fimDia, -29);
  const totalMin30 = sess.filter((s) => s.data >= ini30 && s.data <= fimDia).reduce((t, s) => t + num(s.minutos), 0);
  const porMateria = {};
  for (const s of sess) {
    if (s.data >= ini30 && s.data <= fimDia) {
      const k = s.materia || "Geral";
      porMateria[k] = (porMateria[k] || 0) + num(s.minutos);
    }
  }
  const matOrdenada = Object.entries(porMateria).sort((a, b) => b[1] - a[1]);
  return {
    fe7: fez7, pend, totalMin30,
    topMat: matOrdenada.length ? matOrdenada[0][0] : null,
    dom: (es.assuntos || []).filter((a) => a.status === "Dominado").length,
    totalAss: (es.assuntos || []).length,
  };
}

function metricasTarefas(dados) {
  const ta = (dados.tarefas && dados.tarefas.tarefas) || [];
  // A base não traz campo de pendência: pendente é tudo que ainda não está "Feito"
  const pendente = (t) => t.status !== "Feito";
  // Recorrente = ciclo (dias) ou regra por dia da semana — as duas registram "última execução" ao concluir
  const recorrente = (t) => t.ciclo > 0 || Boolean(t.repete);
  // Concluída = única finalizada ("Feito") ou recorrente com execução registrada
  const concluida = (t) => t.status === "Feito" || recorrente(t);
  const feitaSem = ta.filter((t) => concluida(t) && t.ultima && t.ultima >= somaDias(dados.hoje, -6)).length;
  const atrasadas = ta.filter((t) => pendente(t) && t.venc && t.venc < dados.hoje).length;
  const meuDiaPend = ta.filter((t) => t.meuDia && pendente(t)).length;
  const rotina = ta.filter((t) => recorrente(t) && pendente(t));
  const rotinaEmDia = rotina.filter((t) => !t.ultima || t.ultima >= somaDias(dados.hoje, -6)).length;
  return { feitaSem, atrasadas, meuDiaPend, rotinaTotal: rotina.length, rotinaEmDia };
}

// Meta semanal de pedal espelhada da categoria "Atividade física" do Tempo (mesma regra da página Pedal).
// Modo "minutos": soma das metas dos 7 dias da semana · modo "vezes": N× de pelo menos X min por semana.
function metaAtividade(cfg) {
  const base = Number(cfg && cfg.metas && cfg.metas["Atividade física"]) || 0;
  if (!base) return null;
  const freq = Number(cfg.freq && cfg.freq["Atividade física"]) || 0;
  if (freq > 0) return { modo: "vezes", vezes: freq, minPorVez: base };
  const dm = Array.isArray(cfg.dias && cfg.dias["Atividade física"]) ? cfg.dias["Atividade física"] : [];
  let total = 0;
  for (let i = 0; i < 7; i++) { const v = dm[i]; const m = v == null ? base : v; if (m > 0) total += m; }
  return { modo: "minutos", minSemana: total };
}

function metricasPedal(dados, hoje) {
  const pd = dados.pedal || {};
  const saidas = pd.saidas || [];
  const meta = Number((pd.meta && pd.meta.semanaKm)) || 0;
  const fimDia = somaDias(hoje, -1); // só dias fechados (ver nota em metricasTempo)
  const soma = (ini, fim) => saidas.filter((s) => s.data >= ini && s.data <= fim).reduce((t, s) => t + num(s.distancia), 0);
  const semana = soma(somaDias(fimDia, -6), fimDia);
  const prev = soma(somaDias(fimDia, -13), somaDias(fimDia, -7));
  // Semana de calendário (seg–dom), como na página Pedal: tempo pedalado e nº de saídas
  const dow = new Date(fimDia + "T00:00:00Z").getUTCDay();
  const seg = somaDias(fimDia, -((dow + 6) % 7));
  const daSemana = saidas.filter((s) => s.data >= seg && s.data <= fimDia);
  const minCal = daSemana.reduce((t, s) => t + num(s.duracao), 0);
  const ref = metaAtividade(dados.tempo && dados.tempo.config);
  return {
    semana, prev, meta, ref, minCal, nCal: daSemana.length,
    bateu: meta > 0 && semana >= meta,
    delta: prev > 0 ? Math.round(((semana - prev) / prev) * 100) : null,
  };
}

// ---------- montagem dos sinais e focos ----------
export function analisar(dadosRaw, hoje) {
  const dados = dadosRaw || {};
  const T = metricasTempo(dados, hoje);
  const L = metricasLeitura(dados, hoje);
  const E = metricasEstudo(dados, hoje);
  const R = metricasTarefas(Object.assign({}, dados, { hoje }));
  const P = metricasPedal(dados, hoje);

  const forcas = [];
  const atencao = [];
  const focoDia = [];
  const focoSemana = [];
  const focoMes = [];

  // Tempo
  if (T.prod7 >= 60 && (T.delta === null || T.delta >= 10)) {
    forcas.push("Tempo produtivo em alta: " + T.prod7 + " min nesta semana" + (T.delta === null ? " (primeira semana comparável)" : " (" + T.delta + "% acima da anterior)") + ".");
  } else if (T.prod7 < 60) {
    atencao.push("Pouco tempo produtivo registrado nesta semana (" + T.prod7 + " min). Um bloco único de 25–45 min já muda o quadro.");
  }
  if (T.ativos7 < 4) atencao.push("Só " + T.ativos7 + " dia(s) com registro na semana — o hábito pesa mais que a duração.");
  else if (T.ativos7 >= 5) forcas.push("Constância boa: " + T.ativos7 + " dias com registro nos últimos 7.");
  if (T.topCat) forcas.push(T.topCat + " concentra seus minutos registrados nesta semana (" + T.topMin + " min).");
  if (T.worstCat && T.worstCat !== T.topCat) atencao.push(T.worstCat + " é a categoria com menos minutos registrados — bom candidato a recuperar espaço.");
  if (!diasAtivos((dados.tempo && dados.tempo.registros) || [], hoje, hoje)) focoDia.push("Registrar ao menos um bloco de tempo hoje.");
  focoSemana.push(T.delta !== null && T.delta < 0 ? "Reverter a queda: igualar ou superar os minutos da semana passada." : "Manter a cadência e somar mais minutos que na semana anterior.");
  focoMes.push("Consolidar a frequência: buscar registro produtivo em pelo menos 5 dias por semana.");

  // Leitura
  if (L.metaDia) {
    const pct = Math.round((L.taxa / L.metaDia) * 100);
    if (pct >= 100) forcas.push("Ritmo de leitura acima da meta: " + Math.round(L.taxa) + " pág/dia ativo contra meta de " + L.metaDia + ".");
    else if (pct < 50) atencao.push("Ritmo atual de " + Math.round(L.taxa) + " pág/dia ativo está em " + pct + "% da meta diária de " + L.metaDia + ".");
  }
  if (L.seq >= 3) forcas.push("Sequência de " + L.seq + " dias seguidos com leitura — mantenha viva.");
  if (L.lendo > 0) focoDia.push(L.lendo > 3 ? "Priorizar terminar um dos livros em leitura antes de começar outro." : "Avançar os livros em leitura (paginação rápida vale como progresso).");
  if (L.pag30 === 0) atencao.push("Sem páginas registradas nos últimos 30 dias — retomar com 10 páginas por dia.");
  focoMes.push(L.metaDia ? "Fechar o mês perto de " + (L.metaDia * 30) + " páginas (média diária × 30)." : "Definir uma meta diária de páginas para permitir medir o ritmo.");

  // Estudo
  if (E.pend > 0) {
    atencao.push(E.pend + " revisão(ões) aguardando hoje — a fila cresce enquanto estiver parada.");
    focoDia.push("Liquidação das revisões pendentes (" + E.pend + ").");
  }
  if (E.fe7 >= 3) forcas.push(E.fe7 + " sessões de estudo/revisão nos últimos 7 dias — ritmo constante.");
  else if (E.fe7 === 0 && E.totalAss > 0) atencao.push("Sem sessões de estudo nos últimos 7 dias — recomece pela menor revisão.");
  if (E.topMat) forcas.push(E.topMat + " lidera os minutos estudados neste mês.");
  focoSemana.push(E.pend > 0 ? "Deixar a fila de revisões zerada até domingo." : "Adiantar uma revisão futura para ganhar folga na agenda.");
  focoMes.push("Ampliar matérias em estado Dominado: cada uma libera espaço no ciclo de revisões.");

  // Tarefas
  if (R.feitaSem >= 5) forcas.push(R.feitaSem + " tarefas concluídas nesta semana — ritmo forte.");
  else if (R.feitaSem <= 1) atencao.push("Quase nenhuma tarefa concluída nos últimos 7 dias — escolher 3 pequenas e destravar.");
  if (R.atrasadas > 0) {
    atencao.push(R.atrasadas + " tarefa(s) vencidas esperando ação.");
    focoDia.push("Resolver as tarefas vencidas primeiro (começar pelas curtas).");
  }
  if (R.meuDiaPend > 3) atencao.push(R.meuDiaPend + " itens ainda pendentes no Meu dia — reduzir a lista alivia o planejamento.");
  if (R.rotinaTotal > 0 && R.rotinaEmDia < R.rotinaTotal) atencao.push((R.rotinaTotal - R.rotinaEmDia) + " rotina(s) fora do prazo — reincorporá-las antes de adicionar novas.");
  focoSemana.push(R.atrasadas > 0 ? "Fechar todas as vencidas e reavaliar prazos que ficaram apertados demais." : "Proteger as rotinas: cumpri-las todos os dias programados.");
  focoMes.push("Terminar o mês com zero tarefas vencidas e as rotinas todas em dia.");

  // Pedal
  if (P.bateu) forcas.push("Meta semanal de pedal batida: " + Math.round(P.semana) + " km (alvo " + P.meta + ").");
  else if (P.meta > 0) {
    const falta = Math.max(0, P.meta - P.semana);
    if (falta > P.meta * 0.5) atencao.push("Esta semana está em " + Math.round(P.semana) + " km — falta mais da metade da meta (" + Math.round(falta) + " km).");
    else focoDia.push("Faltam " + Math.round(falta) + " km para bater a meta semanal de pedal — dá para fazer em um trecho curto.");
  }
  if (P.semana === 0) atencao.push("Sem saída registrada nos últimos 7 dias — um passeio leve de 30–40 min reabre a série.");
  focoSemana.push(P.bateu ? "Manter a sequência: repetir o volume que funcionou nesta semana." : "Fechar a semana com alguns quilômetros (leve, se for preciso).");
  focoMes.push(P.bateu ? "Progressão: aumentar a meta semanal em 5–10% e sustentar por 4 semanas." : "Construir regularidade: meta semanal cumprida em pelo menos 3 das últimas 4 semanas.");

  // ----- resumo rápido (dia/semana) para os cards da página Foco -----
  const regsProd = ((dados.tempo && dados.tempo.registros) || []).filter((r) => r.data && r.categoria !== "Tela");
  const fimDia = somaDias(hoje, -1); // janelas de análise: somente dias fechados (até ontem)
  const minHoje = regsProd.filter((r) => r.data === hoje).reduce((t, r) => t + num(r.minutos), 0);
  const sesLei = ((dados.tempo && dados.tempo.sessoes) || []);
  const pagHoje = sesLei.filter((s) => s.data === hoje).reduce((t, s) => t + num(s.paginas), 0);
  const pag7 = sesLei.filter((s) => s.data >= somaDias(fimDia, -6) && s.data <= fimDia).reduce((t, s) => t + num(s.paginas), 0);
  const esHoje = ((dados.estudo && dados.estudo.sessoes) || []).filter((s) => s.data === hoje).length;
  const pedSaidas = (dados.pedal && dados.pedal.saidas) || [];
  const pedHoje = pedSaidas.filter((s) => s.data === hoje).reduce((t, s) => t + num(s.distancia), 0);
  // Completa = única finalizada OU recorrente executada hoje — recorrente é tanto "ciclo (dias)" quanto
  // regra por dia da semana ("repete"); as duas formas gravam Última conclusão = hoje ao concluir.
  const tarFeitasHoje = ((dados.tarefas && dados.tarefas.tarefas) || []).filter((t) => (t.status === "Feito" || t.ciclo > 0 || Boolean(t.repete)) && t.ultima === hoje).length;

  const parteDia = [];
  if (minHoje > 0) parteDia.push(minHoje + " min de tempo registrado");
  if (tarFeitasHoje > 0) parteDia.push(tarFeitasHoje + " tarefa(s) concluída(s)");
  if (pagHoje > 0) parteDia.push(Math.round(pagHoje) + " páginas lidas");
  if (esHoje > 0) parteDia.push(esHoje + " sessão(ões) de estudo");
  if (pedHoje > 0) parteDia.push(Math.round(pedHoje * 10) / 10 + " km pedalados");
  const resumoDia = parteDia.length ? parteDia.join(" · ") + "." : "Nenhum registro feito até agora.";

  const parteSem = [];
  parteSem.push(T.prod7 + " min produtivos em " + T.ativos7 + " dia(s)");
  parteSem.push(R.feitaSem + " tarefa(s) concluída(s)");
  if (pag7 > 0) parteSem.push(Math.round(pag7) + " páginas lidas");
  parteSem.push(E.fe7 + " sessão(ões) de estudo");
  parteSem.push(Math.round(P.semana * 10) / 10 + " km pedalados");
  const resumoSemana = parteSem.join(" · ") + ".";

  // ----- sequências atuais (dias/semanas seguidas com registro) -----
  const datasTempo = new Set(regsProd.map((r) => r.data));
  const ancTempo = datasTempo.has(hoje) ? hoje : fimDia; // conta até ontem; se hoje já tem registro, segue até hoje
  let seqTempo = 0;
  for (let i = 0; i < 366; i++) {
    const d = new Date(ancTempo + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - i);
    if (datasTempo.has(d.toISOString().slice(0, 10))) seqTempo++; else break;
  }
  const datasEstudo = new Set(((dados.estudo && dados.estudo.sessoes) || []).map((s) => s.data));
  const ancEstudo = datasEstudo.has(hoje) ? hoje : fimDia; // idem para o estudo
  let seqEstudo = 0;
  for (let i = 0; i < 366; i++) {
    const d = new Date(ancEstudo + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - i);
    if (datasEstudo.has(d.toISOString().slice(0, 10))) seqEstudo++; else break;
  }
  // Semanas seg–dom com pelo menos uma saída de pedal. Se a semana atual ainda
  // não tem saída, mede-se a partir da última semana fechada (sem zerar a série).
  const dowHoje = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7;
  const iniSeg = somaDias(hoje, -dowHoje);
  const temNaSemana = (ini) => pedSaidas.some((x) => x.data >= ini && x.data <= somaDias(ini, 6));
  let basePedal = iniSeg;
  if (!temNaSemana(basePedal)) basePedal = somaDias(basePedal, -7); // semana corrente vazia: âncora na anterior
  let seqPedal = 0;
  for (let k = 0; k < 52; k++) {
    const ini = somaDias(basePedal, -7 * k);
    if (temNaSemana(ini)) seqPedal++; else break;
  }

  // ----- números para os blocos visuais da página (hero, gráfico, sequências) -----
  const DOW = DIAS_CURTO; // vocabulário canônico em lib/datas.js
  const ult7 = [];
  for (let k = 6; k >= 0; k--) {
    const d = somaDias(fimDia, -k);
    const mins = regsProd.filter((r) => r.data === d).reduce((t, r) => t + num(r.minutos), 0);
    ult7.push({ data: d, dia: DOW[new Date(d + "T00:00:00Z").getUTCDay()], min: mins });
  }

  return {
    hoje,
    forcas, atencao,
    focoDia, focoSemana, focoMes,
    resumo: { dia: resumoDia, semana: resumoSemana },
    sequencias: { leitura: L.seq, tempo: seqTempo, estudo: seqEstudo, pedal: seqPedal },
    metricas: { tempo: T, leitura: L, estudo: E, tarefas: R, pedal: P },
    visuais: {
      tempo: { minHoje, minSemana: T.prod7, ativos7: T.ativos7, ult7 },
      leitura: { pagHoje, taxa: L.taxa, metaDia: Number(L.metaDia) || 0 },
      estudo: { sesHoje: esHoje, fe7: E.fe7, pend: E.pend },
      tarefas: { feitasHoje: tarFeitasHoje, vencidas: R.atrasadas, rotinasOk: R.rotinaEmDia, rotinasTot: R.rotinaTotal },
      pedal: { kmHoje: pedHoje, kmSemana: P.semana, metaKm: Number(P.meta) || 0, ref: P.ref, minCal: P.minCal, nCal: P.nCal },
    },
  };
}
