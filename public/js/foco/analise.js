// Motor de análise unificada (funções puras — recebe os dados já baixados pelas páginas).
// Produz: sinais (forças/pontos de atenção) e sugestões de foco para dia, semana e mês.
// Regras conservadoras: só afirma o que os números suportam e sempre diz a base usada.

import { dias, fmt, somaDias, DIAS_CURTO } from "../lib/datas.js";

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
  // comparação semana × semana anterior (dias fechados)
  const pag7 = ses.filter((s) => s.data >= somaDias(fimDia, -6) && s.data <= fimDia).reduce((t, s) => t + num(s.paginas), 0);
  const pagAnt = ses.filter((s) => s.data >= somaDias(fimDia, -13) && s.data <= somaDias(fimDia, -7)).reduce((t, s) => t + num(s.paginas), 0);
  const deltaPag = pagAnt > 0 ? Math.round(((pag7 - pagAnt) / pagAnt) * 100) : null;
  return { pag30, ativas, taxa, seq, lendo, metaDia, pag7, pagAnt, deltaPag };
}

function metricasEstudo(dados, hoje) {
  const es = dados.estudo || {};
  const sess = es.sessoes || [];
  const fimDia = somaDias(hoje, -1); // referência de "dia fechado" (minutos e projeções usam este corte)
  // V120: a contagem das últimas 7 sessões inclui o dia corrente — antes, quem estudou apenas hoje via "0 sessões".
  const ult7 = somaDias(hoje, -6);
  const fez7 = sess.filter((s) => s.data >= ult7 && s.data <= hoje).length;
  const pend = (es.assuntos || []).filter((a) => a.prox && a.prox <= hoje).length; // prazos seguem comparados ao dia real
  const ini30 = somaDias(fimDia, -29);
  const totalMin30 = sess.filter((s) => s.data >= ini30 && s.data <= fimDia).reduce((t, s) => t + num(s.minutos), 0);
  // a sessão só traz o id do assunto: a matéria vem do cadastro
  const materiaDe = Object.fromEntries((es.assuntos || []).map((a) => [a.id, a.materia]));
  const porMateria = {};
  for (const s of sess) {
    if (s.data >= ini30 && s.data <= fimDia) {
      const k = s.materia || materiaDe[s.assunto] || "Sem matéria";
      porMateria[k] = (porMateria[k] || 0) + num(s.minutos);
    }
  }
  const matOrdenada = Object.entries(porMateria).sort((a, b) => b[1] - a[1]);
  // semana × semana anterior + meta semanal espelhada do Tempo (meta diária × 7)
  // Minutos de estudo por dia: vale o MAIOR entre as sessões do Estudo e o que foi registrado como "Estudo" no Tempo
  // (a integração já grava a sessão no Tempo; pegar o maior evita contar em dobro e não perde o que foi lançado só em um lado).
  const minPorDia = {};
  for (const s of sess) if (s.data) minPorDia[s.data] = { ses: (minPorDia[s.data]?.ses || 0) + num(s.minutos), tmp: minPorDia[s.data]?.tmp || 0 };
  for (const r of ((dados.tempo && dados.tempo.registros) || [])) if (r.data && r.categoria === "Estudo") minPorDia[r.data] = { ses: minPorDia[r.data]?.ses || 0, tmp: (minPorDia[r.data]?.tmp || 0) + num(r.minutos) };
  const minDia = (d) => { const x = minPorDia[d]; return x ? Math.max(x.ses, x.tmp) : 0; };
  const iniSemana = somaDias(hoje, -((new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7)); // segunda da semana corrente
  let minSemana = 0; for (let d = iniSemana; d <= hoje; d = somaDias(d, 1)) minSemana += minDia(d);
  const minHoje = minDia(hoje);
  const min7 = minSemana;
  const feAnt = sess.filter((s) => s.data >= somaDias(hoje, -13) && s.data <= somaDias(hoje, -7)).length;
  const deltaSess = feAnt > 0 ? Math.round(((fez7 - feAnt) / feAnt) * 100) : null;
  const refEst = metaSemana(dados.tempo && dados.tempo.config, "Estudo"); // respeita folgas, exceções e metas semanais
  const metaSemanaMin = !refEst ? null : (refEst.modo === "vezes" ? refEst.vezes * refEst.minPorVez : refEst.minSemana) || null;
  return {
    fe7: fez7, pend, totalMin30, min7, minSemana, minHoje, deltaSess, metaSemanaMin,
    topMat: matOrdenada.length && matOrdenada[0][0] !== "Sem matéria" ? matOrdenada[0][0] : null,
    dom: (es.assuntos || []).filter((a) => a.status === "Dominado").length,
    totalAss: (es.assuntos || []).length,
  };
}

// Atraso segue o vencimento (uma manutenção mensal feita há 10 dias está em dia); sem data, usa o ciclo
export const rotinaAtrasada = (t, hoje) => (t.venc ? t.venc < hoje : !t.ultima || dias(t.ultima, hoje) > (t.ciclo || 7));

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
  // Pendente no Meu dia = ainda não feita E ainda não executada hoje — rotinas/recorrentes concluídas
  // neste mesmo dia voltam para "A fazer" com novo vencimento, mas já foram cumpridas: saem da conta
  // (mesma definição de pendente usada na aba Hoje das Tarefas: status !== "Feito" && !feitaHoje).
  const meuDiaPend = ta.filter((t) => t.meuDia === dados.hoje && pendente(t) && t.ultima !== dados.hoje).length;
  const rotina = ta.filter((t) => recorrente(t) && pendente(t));
  const rotinaEmDia = rotina.filter((t) => !rotinaAtrasada(t, dados.hoje)).length;
  const concluidaJanela = (ini, fim) => ta.filter((t) => concluida(t) && t.ultima && t.ultima >= ini && t.ultima <= fim).length;
  const feitaAnt = concluidaJanela(somaDias(dados.hoje, -13), somaDias(dados.hoje, -7));
  const deltaConcl = feitaAnt > 0 ? Math.round(((feitaSem - feitaAnt) / feitaAnt) * 100) : null;
  return { feitaSem, atrasadas, meuDiaPend, rotinaTotal: rotina.length, rotinaEmDia, deltaConcl };
}

// Meta semanal de pedal espelhada da categoria "Atividade física" do Tempo (mesma regra da página Pedal).
// Modo "minutos": soma das metas dos 7 dias da semana · modo "vezes": N× de pelo menos X min por semana.
function metaSemana(cfg, cat) {
  const base = Number(cfg && cfg.metas && cfg.metas[cat]) || 0;
  if (!base) return null;
  const livre = Number(cfg.semanas && cfg.semanas[cat]) || 0;
  if (livre > 0) return { modo: "minutos", minSemana: livre };
  const freq = Number(cfg.freq && cfg.freq[cat]) || 0;
  if (freq > 0) return { modo: "vezes", vezes: freq, minPorVez: base };
  const dm = Array.isArray(cfg.dias && cfg.dias[cat]) ? cfg.dias[cat] : [];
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
  const dowH = new Date(hoje + "T00:00:00Z").getUTCDay();
  const seg = somaDias(hoje, -((dowH + 6) % 7));
  const daSemana = saidas.filter((s) => s.data >= seg && s.data <= hoje); // meta: semana atual, com hoje
  const kmCal = soma(seg, hoje);
  const minCal = daSemana.reduce((t, s) => t + num(s.duracao), 0);
  const ref = metaSemana(dados.tempo && dados.tempo.config, "Atividade física");
  let nCal = daSemana.length;
  if (ref && ref.modo === "vezes") { // uma "vez" = um dia com o tempo mínimo
    const porDia = {};
    for (const s of daSemana) porDia[s.data] = (porDia[s.data] || 0) + num(s.duracao);
    nCal = Object.values(porDia).filter((m) => m >= ref.minPorVez).length;
  }
  return {
    semana, kmCal, restam: 7 - ((dowH + 6) % 7), prev, meta, ref, minCal, nCal,
    bateu: meta > 0 && kmCal >= meta,
    delta: prev > 0 ? Math.round(((semana - prev) / prev) * 100) : null,
  };
}

// ------- v105 · pendências unificadas (itens concretos para agir agora) -------
function pendenciasUnificadas(dados, hoje) {
  const fimDia = somaDias(hoje, -1);
  // Tarefas e Casa: vencidas e vencendo hoje, pela ordem do vencimento
  const ta = (dados.tarefas && dados.tarefas.tarefas) || [];
  const tarefasOut = [];
  for (const t of ta) {
    if (t.status === "Feito" || !t.venc || t.venc > hoje) continue;
    tarefasOut.push({ nome: t.nome, det: t.venc === hoje ? "vence hoje" : "vencida desde " + fmt(t.venc), href: "/tarefas", ordem: t.venc });
  }
  tarefasOut.sort((a, b) => a.ordem.localeCompare(b.ordem));
  // Estudo: revisões aguardando (prazo vencido ou de hoje)
  const revisoesOut = ((dados.estudo && dados.estudo.assuntos) || [])
    .filter((a) => a.prox && a.prox <= hoje)
    .map((a) => ({ nome: (a.titulo || a.nome || a.nomeTema || "(revisão)"), det: a.prox === hoje ? "revisão vence hoje" : "atrasada desde " + fmt(a.prox), href: "/estudo", ordem: a.prox }))
    .sort((a, b) => a.ordem.localeCompare(b.ordem));
  // Rotinas fora do prazo: recorrentes não executadas nos últimos 7 dias
  const rotinasOut = ta
    .filter((t) => (t.ciclo > 0 || Boolean(t.repete)) && t.status !== "Feito")
    .filter((t) => rotinaAtrasada(t, hoje))
    .map((t) => ({ nome: t.nome, det: t.ultima ? "executada há " + dias(t.ultima, hoje) + " dias" : "sem execução registrada", href: "/casa", ordem: t.ultima || "0000-00-00" }));
  // Leitura: livros em andamento sem sessão recente (14+ dias)
  const mapaTitulos = {};
  (((dados.tempo && dados.tempo.livros) || [])).forEach((l) => { if (l.id) mapaTitulos[l.id] = l.titulo; });
  const ultPorLivro = {};
  (((dados.tempo && dados.tempo.sessoes) || [])).forEach((s) => {
    if (!s.livro || !mapaTitulos[s.livro]) return;
    if (!ultPorLivro[s.livro] || s.data > ultPorLivro[s.livro]) ultPorLivro[s.livro] = s.data;
  });
  const livrosParados = (((dados.tempo && dados.tempo.livros) || []))
    .filter((l) => l.status === "Lendo")
    .map((l) => {
      const ult = ultPorLivro[l.id];
      if (!ult) return { nome: l.titulo, det: "sem nenhuma sessão registrada", href: "/leitura", ordem: "0000-00-00" };
      if (dias(ult, fimDia) >= 14) return { nome: l.titulo, det: "sem registro há " + dias(ult, fimDia) + " dias", href: "/leitura", ordem: ult };
      return null;
    })
    .filter(Boolean);
  const todos = [...tarefasOut, ...revisoesOut, ...rotinasOut, ...livrosParados];
  return {
    tarefas: tarefasOut.slice(0, 8), revisoes: revisoesOut.slice(0, 8),
    rotinas: rotinasOut.slice(0, 8), livros: livrosParados.slice(0, 8),
    total: todos.length,
  };
}

// Série das últimas semanas seg–dom FECHADAS (exclui a semana corrente), até N semanas.
export function seriesSemanais(dados, hoje, n = 8) {
  const dowHoje = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7; // segunda = 0
  const iniAtual = somaDias(hoje, -dowHoje); // segunda da semana corrente
  const regs = ((dados.tempo && dados.tempo.registros) || []).filter((r) => r.data && r.categoria !== "Tela");
  const sesLei = (dados.tempo && dados.tempo.sessoes) || [];
  const sess = (dados.estudo && dados.estudo.sessoes) || [];
  const saidas = (dados.pedal && dados.pedal.saidas) || [];
  const somaCampo = (list, campo, ini, fim) => list.filter((x) => x.data >= ini && x.data <= fim).reduce((t, x) => t + num(x[campo]), 0);
  const semanas = [];
  for (let k = 1; k <= n; k++) semanas.push(somaDias(iniAtual, -7 * k));
  semanas.reverse(); // da mais antiga para a mais recente
  return {
    rotulos: semanas.map((ini) => ini.slice(8, 10) + "/" + ini.slice(5, 7)),
    tempo: semanas.map((ini) => Math.round(somaCampo(regs, "minutos", ini, somaDias(ini, 6)))),
    leitura: semanas.map((ini) => Math.round(somaCampo(sesLei, "paginas", ini, somaDias(ini, 6)))),
    estudo: semanas.map((ini) => Math.round(somaCampo(sess, "minutos", ini, somaDias(ini, 6)))),
    pedal: semanas.map((ini) => Math.round(somaCampo(saidas, "distancia", ini, somaDias(ini, 6)) * 10) / 10),
  };
}

// O maior aperto do dia entre todas as áreas — alimenta a faixa única do topo da página Foco.
export function piorAtraso(dados, m) {
  m = m || {};
  const e = m.estudo || {}, r = m.tarefas || {}, p = m.pedal || {}, l = m.leitura || {}, t = m.tempo || {};
  const cands = [];
  if (r.atrasadas > 0) {
    const fora = (r.rotinaTotal || 0) - (r.rotinaEmDia || 0);
    cands.push({ peso: 100 + r.atrasadas * 8, area: "Tarefas e Casa",
      titulo: r.atrasadas + (r.atrasadas === 1 ? " pendência vencida" : " pendências vencidas") + " esperando ação",
      det: (fora > 0 ? fora + " rotina(s) também fora do prazo; " : "") + "comece pela mais rápida.",
      href: "/tarefas", cta: "Ver Tarefas" });
  }
  if (e.pend > 0) cands.push({ peso: 92 + e.pend * 6, area: "Estudo",
    titulo: e.pend + (e.pend === 1 ? " revisão" : " revisões") + " esperando você",
    det: "é a fila que cresce parada — liquidar hoje evita acúmulo.", href: "/estudo", cta: "Ir ao Estudo" });
  const kmSem = p.kmCal ?? p.semana;
  if (p.meta > 0 && !p.bateu && kmSem < p.meta * 0.5) cands.push({ peso: 70, area: "Pedal",
    titulo: "faltam " + Math.max(0, Math.round(p.meta - kmSem)) + " km para a meta da semana",
    det: "uma saída curta recoloca você na conta.", href: "/pedal", cta: "Ver Pedal" });
  if (l.metaDia > 0 && l.taxa > 0 && l.taxa < l.metaDia * 0.5) cands.push({ peso: 64, area: "Leitura",
    titulo: "leitura em " + Math.round((l.taxa / l.metaDia) * 100) + "% da meta diária",
    det: "um capítulo curto recoloca nos trilhos.", href: "/leitura", cta: "Continuar Leitura" });
  if ((t.prod7 || 0) < 60) cands.push({ peso: 50, area: "Tempo",
    titulo: "pouco tempo produtivo nesta semana", det: "proteja um bloco único de 25–45 min.", href: "/tempo", cta: "Ver Tempo" });
  if (!cands.length) return null;
  cands.sort((a, b) => b.peso - a.peso);
  return cands[0];
}

// Recomendação nº 1 do dia: o item mais grave ganha foco único (pesos na fila de prioridades).
export function prioridadeFoco(m) {
  m = m || {};
  const e = m.estudo || {}, r = m.tarefas || {}, p = m.pedal || {}, l = m.leitura || {}, t = m.tempo || {};
  const cands = [];
  if (e.pend > 0) cands.push({ peso: 100 + e.pend * 4, texto: "Liquide as " + e.pend + " revisão(ões) de estudo em espera — é a fila que cresce parada.", href: "/estudo", cta: "Ir ao Estudo" });
  if (r.atrasadas > 0) cands.push({ peso: 90 + r.atrasadas * 5, texto: "Resolva " + r.atrasadas + " tarefa(s) vencida(s) — comece pela mais curta.", href: "/tarefas", cta: "Ver Tarefas" });
  if (r.rotinaTotal > 0 && r.rotinaEmDia < r.rotinaTotal) cands.push({ peso: 80, texto: (r.rotinaTotal - r.rotinaEmDia) + " rotina(s) fora do prazo — reincorpore antes de assumir compromissos novos.", href: "/casa", cta: "Ver Casa" });
  const kmSem = p.kmCal ?? p.semana;
  if (p.meta > 0 && !p.bateu && kmSem < p.meta * 0.5) cands.push({ peso: 70, texto: "Faltam " + Math.max(0, Math.round(p.meta - kmSem)) + " km para sua meta semanal de pedal.", href: "/pedal", cta: "Ver Pedal" });
  if (l.metaDia > 0 && l.taxa > 0 && l.taxa < l.metaDia * 0.5) cands.push({ peso: 60, texto: "Leitura está em " + Math.round((l.taxa / l.metaDia) * 100) + "% da meta diária — um capítulo curto recoloca nos trilhos.", href: "/leitura", cta: "Continuar Leitura" });
  if (t.prod7 < 60) cands.push({ peso: 50, texto: "Pouco tempo produtivo nesta semana — proteja um bloco único de 25–45 min.", href: "/tempo", cta: "Ver Tempo" });
  if (!cands.length) return null;
  cands.sort((a, b) => b.peso - a.peso);
  return cands[0];
}

// Recorde (≈90 dias / 26 semanas) e última ocorrência por área.
export function sequenciasExtras(dados, hoje) {
  const fimDia = somaDias(hoje, -1);
  const runDays = (datasArr, ancoragem, limite = 90) => {
    const set = new Set(datasArr);
    let best = 0, cur = 0;
    for (let i = 0; i <= limite; i++) {
      const d = new Date(ancoragem + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      if (set.has(d.toISOString().slice(0, 10))) { cur++; if (cur > best) best = cur; } else cur = 0;
    }
    const ultimo = datasArr.length ? datasArr.reduce((mx, d) => (d > mx ? d : mx), "") : null;
    return { melhor: best, ultimo };
  };
  const tempos = ((dados.tempo && dados.tempo.registros) || []).filter((r) => r.data && r.categoria !== "Tela").map((r) => r.data);
  const est = ((dados.estudo && dados.estudo.sessoes) || []).map((s) => s.data);
  const lei = ((dados.tempo && dados.tempo.sessoes) || []).map((s) => s.data);
  const out = {
    tempo: runDays(tempos, tempos.includes(hoje) ? hoje : fimDia),
    leitura: runDays(lei, lei.includes(hoje) ? hoje : fimDia),
    estudo: runDays(est, est.includes(hoje) ? hoje : fimDia),
  };
  const saidas = (dados.pedal && dados.pedal.saidas) || [];
  const dowHoje = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7;
  const iniSeg = somaDias(hoje, -dowHoje);
  const temSem = (ini) => saidas.some((x) => x.data >= ini && x.data <= somaDias(ini, 6));
  let bestPed = 0, runPed = 0;
  for (let k = 26; k >= 0; k--) {
    const ini = somaDias(iniSeg, -7 * k);
    if (temSem(ini)) { runPed++; if (runPed > bestPed) bestPed = runPed; } else runPed = 0;
  }
  const ultimaSaida = saidas.reduce((mx, s) => (s.data && (!mx || s.data > mx) ? s.data : mx), null);
  out.pedal = { melhor: bestPed, ultimo: ultimaSaida };
  return out;
}

// ---------- montagem dos sinais e focos ----------
export function analisar(dadosRaw, hoje) {
  const dados = dadosRaw || {};
  const T = metricasTempo(dados, hoje);
  const L = metricasLeitura(dados, hoje);
  const E = metricasEstudo(dados, hoje);
  const R = metricasTarefas(Object.assign({}, dados, { hoje }));
  const P = metricasPedal(dados, hoje);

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
  if (E.minHoje > 0) parteDia.push(E.minHoje + " min de estudo");
  if (pedHoje > 0) parteDia.push(Math.round(pedHoje * 10) / 10 + " km pedalados");
  const resumoDia = parteDia.length ? parteDia.join(" · ") + "." : "Nenhum registro feito até agora.";

  const parteSem = [];
  parteSem.push(T.prod7 + " min produtivos em " + T.ativos7 + " dia(s)");
  parteSem.push(R.feitaSem + " tarefa(s) concluída(s)");
  if (pag7 > 0) parteSem.push(Math.round(pag7) + " páginas lidas");
  parteSem.push(E.minSemana + " min de estudo");
  parteSem.push(Math.round(P.semana * 10) / 10 + " km pedalados");
  const resumoSemana = parteSem.join(" · ") + ".";

  

  const PD = pendenciasUnificadas(dados, hoje);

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
  const regHoje = ((dados.tempo && dados.tempo.registros) || []).filter((r) => r.data === hoje && r.categoria !== "Tela");
  if (!regHoje.length) focoDia.push({ t: "Destrave o dia com um bloco único de 25–45 min — pouco pesa, mas muda o tom da semana.", href: "/tempo" });
  focoSemana.push(T.delta !== null && T.delta < 0
    ? { t: `Reverter a queda: iguale ou supere os ${T.prodPrev} min da semana passada (você está em ${T.prod7} min).`, href: "/tempo" }
    : { t: `Manter a cadência: some mais que os ${T.prod7} min registrados nos últimos 7 dias.`, href: "/tempo" });
  focoMes.push({ t: `Constância: busque registro produtivo em ao menos 5 dias por semana — nesta semana foram ${T.ativos7} dia(s).`, href: "/tempo" });

  // Leitura
  if (L.metaDia) {
    const pct = Math.round((L.taxa / L.metaDia) * 100);
    if (pct >= 100) forcas.push("Ritmo de leitura acima da meta: " + Math.round(L.taxa) + " pág/dia ativo contra meta de " + L.metaDia + ".");
    else if (pct < 50) atencao.push("Ritmo atual de " + Math.round(L.taxa) + " pág/dia ativo está em " + pct + "% da meta diária de " + L.metaDia + ".");
  }
  if (L.seq >= 3) forcas.push("Sequência de " + L.seq + " dias seguidos com leitura — mantenha viva.");
  const livroAtual = ((dados.tempo && dados.tempo.livros) || []).find((l) => l.status === "Lendo");
  if (L.lendo > 0 && pagHoje === 0 && livroAtual) {
    const falPag = L.metaDia ? Math.ceil(L.metaDia - pagHoje) : 10;
    focoDia.push({ t: `Retome “${livroAtual.titulo}”: ${falPag} página(s) hoje já recolocam você na média.`, href: "/leitura" });
  } else if (L.lendo > 3) focoDia.push({ t: "Priorizar terminar um dos livros em leitura antes de começar outro.", href: "/leitura" });
  else if (L.lendo > 0) focoDia.push({ t: "Avançar os livros em leitura (paginação rápida vale como progresso).", href: "/leitura" });
  if (L.pag30 === 0) atencao.push("Sem páginas registradas nos últimos 30 dias — retomar com 10 páginas por dia.");
  focoSemana.push(L.metaDia
    ? { t: `Semana de leitura: ${Math.round(L.pag7)} páginas nos últimos 7 dias contra meta de ~${Math.ceil(L.metaDia * 7)}.`, href: "/leitura" }
    : { t: "Definir uma meta diária de páginas para medir o ritmo da semana.", href: "/leitura" });
  focoMes.push(L.metaDia
    ? { t: `Fechar o mês perto de ${Math.ceil(L.metaDia * 30)} páginas (média diária × 30).`, href: "/leitura" }
    : { t: "Definir uma meta diária de páginas para permitir medir o ritmo.", href: "/leitura" });

  // Estudo
  if (E.pend > 0) {
    atencao.push(E.pend + " revisão(ões) aguardando hoje — a fila cresce enquanto estiver parada.");
    focoDia.push({ t: `Liquidar as ${E.pend} revisão(ões) em espera — comece pela menor e zere a fila hoje.`, href: "/estudo" });
  }
  if (E.fe7 >= 3) forcas.push(E.fe7 + " sessões de estudo/revisão nos últimos 7 dias — ritmo constante.");
  else if (E.fe7 === 0 && E.totalAss > 0) atencao.push("Sem sessões de estudo nos últimos 7 dias — recomece pela menor revisão.");
  if (E.topMat) forcas.push(E.topMat + " lidera os minutos estudados neste mês.");
  focoSemana.push(E.pend > 0 ? { t: "Deixar a fila de revisões zerada até domingo.", href: "/estudo" } : { t: "Adiantar uma revisão futura para ganhar folga na agenda.", href: "/estudo" });
  focoMes.push({ t: "Ampliar matérias em estado Dominado: cada uma libera espaço no ciclo de revisões.", href: "/estudo" });

  // Tarefas
  if (R.feitaSem >= 5) forcas.push(R.feitaSem + " tarefas concluídas nesta semana — ritmo forte.");
  else if (R.feitaSem <= 1) atencao.push("Quase nenhuma tarefa concluída nos últimos 7 dias — escolher 3 pequenas e destravar.");
  if (R.atrasadas > 0) {
    atencao.push(R.atrasadas + " tarefa(s) vencidas esperando ação.");
    const primeiraTarefa = PD.tarefas[0];
    focoDia.push(primeiraTarefa
      ? { t: `Comece por “${primeiraTarefa.nome}” (${primeiraTarefa.det}) — as vencidas vêm primeiro.`, href: primeiraTarefa.href }
      : { t: "Resolver as tarefas vencidas primeiro (começar pelas curtas).", href: "/tarefas" });
  }
  if (R.meuDiaPend > 3) atencao.push(R.meuDiaPend + " itens ainda pendentes no Meu dia — reduzir a lista alivia o planejamento.");
  if (R.rotinaTotal > 0 && R.rotinaEmDia < R.rotinaTotal) atencao.push((R.rotinaTotal - R.rotinaEmDia) + " rotina(s) fora do prazo — reincorporá-las antes de adicionar novas.");
  const rotinaFora = PD.rotinas[0];
  focoSemana.push(R.atrasadas > 0
    ? { t: "Fechar todas as vencidas e reavaliar prazos que ficaram apertados demais.", href: "/tarefas" }
    : { t: "Proteger as rotinas: cumpri-las todos os dias programados.", href: "/casa" });
  if (rotinaFora) focoSemana.push({ t: `Coloque “${rotinaFora.nome}” de volta no trilho — ${rotinaFora.det.toLowerCase()}.`, href: rotinaFora.href });
  focoMes.push({ t: "Terminar o mês com zero tarefas vencidas e as rotinas todas em dia.", href: "/tarefas" });

  // Pedal
  if (P.bateu) forcas.push("Meta semanal de pedal batida: " + Math.round(P.kmCal) + " km (alvo " + P.meta + ").");
  else if (P.meta > 0) {
    const falta = Math.max(0, P.meta - P.kmCal);
    if (falta > P.meta * 0.5 && P.restam <= 4) atencao.push("Esta semana está em " + Math.round(P.kmCal) + " km — falta mais da metade da meta (" + Math.round(falta) + " km).");
    else focoDia.push({ t: `Faltam ${Math.round(falta)} km para a meta semanal de pedal — cabe num trecho curto hoje.`, href: "/pedal" });
  }
  if (P.semana === 0) atencao.push("Sem saída registrada nos últimos 7 dias — um passeio leve de 30–40 min reabre a série.");
  focoSemana.push(P.bateu
    ? { t: "Manter a sequência: repetir o volume que funcionou nesta semana.", href: "/pedal" }
    : { t: P.meta > 0
        ? `Fechar a semana: faltam ${Math.max(0, Math.round(P.meta - P.kmCal))} km (leve, se for preciso).`
        : "Fechar a semana com alguns quilômetros (leve, se for preciso).", href: "/pedal" });
  focoMes.push(P.bateu ? { t: "Progressão: aumentar a meta semanal em 5–10% e sustentar por 4 semanas.", href: "/pedal" } : { t: "Construir regularidade: meta semanal cumprida em pelo menos 3 das últimas 4 semanas.", href: "/pedal" });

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
      estudo: { sesHoje: esHoje, minHoje: E.minHoje, minSemana: E.minSemana, fe7: E.fe7, pend: E.pend },
      tarefas: { feitasHoje: tarFeitasHoje, vencidas: R.atrasadas, rotinasOk: R.rotinaEmDia, rotinasTot: R.rotinaTotal },
      pedal: { kmHoje: pedHoje, kmSemana: P.kmCal, metaKm: Number(P.meta) || 0, ref: P.ref, minCal: P.minCal, nCal: P.nCal },
    },
    pendencias: PD,
    serieSemanal: seriesSemanais(dados, hoje, 8),
    prioridade: prioridadeFoco({ tempo: T, leitura: L, estudo: E, tarefas: R, pedal: P }),
    pior: piorAtraso(dados, { tempo: T, leitura: L, estudo: E, tarefas: R, pedal: P }),
    extras: sequenciasExtras(dados, hoje),
  };
}
