// Monta os arquivos da exportação (tabelas, CSVs, JSON e o LEIAME para a IA).
// Módulo puro: sem DOM e sem fetch (roda também no Node, nos testes). Quem busca os dados é coletar.js.
import { nomeNota } from "../estudo/revisao.js";
import { dias, somaDias } from "../lib/datas.js";
import { CATS, METAS_PADRAO, NOMES3, PROD } from "../tempo/config.js";

const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay(); // 0 = domingo
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const r1 = (n) => Math.round(n * 10) / 10;

// ----- CSV (vírgula, UTF-8, campos com vírgula/aspas/quebra de linha entre aspas) -----
const celula = (v) => {
  if (v == null) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export const csv = (colunas, linhas) => [colunas, ...linhas].map((l) => l.map(celula).join(",")).join("\n") + "\n";

function tab(chave, titulo, desc, colunas, linhas, campos = {}) {
  return { chave, arquivo: chave + ".csv", titulo, desc, colunas, linhas, campos };
}

// Soma os dias de uma série diária em grupos (semana ou mês). Os dias chegam em ordem crescente.
function agrupar(serie, chaveDe) {
  const grupos = new Map();
  for (const x of serie) {
    const k = chaveDe(x.d);
    let g = grupos.get(k);
    if (!g) grupos.set(k, (g = { k, min: Object.fromEntries(CATS.map((c) => [c, 0])), vezes: Object.fromEntries(PROD.map((c) => [c, 0])), ativos: 0, n: 0 }));
    for (const c of CATS) g.min[c] += x.v[c] || 0;
    x.prod > 0 && g.ativos++;
    g.n++;
    for (const c of PROD) if ((x.v[c] || 0) >= x.limiar[c]) g.vezes[c]++;
  }
  return [...grupos.values()];
}

const linhaGrupo = (g, ini, fim) => {
  const prod = PROD.reduce((s, c) => s + g.min[c], 0);
  return [ini, fim, ...CATS.map((c) => g.min[c]), prod, g.ativos, ...PROD.map((c) => g.vezes[c]), g.n];
};
const colsGrupo = (ini, fim) => [ini, fim, ...CATS, "total_produtivo", "dias_ativos", ...PROD.map((c) => "vezes_" + c), "dias_na_janela"];

const CAMPOS_GRUPO = {
  total_produtivo: "Estudo + Leitura + Atividade física (a Tela fica de fora)",
  dias_ativos: "dias do período com total_produtivo > 0",
  vezes_: "dias em que a categoria atingiu a meta em minutos (metas_minutos_por_dia); é o que conta numa meta semanal de \"N vezes por semana\"",
  dias_na_janela: "quantos dias deste período entram na tabela (menos de 7 numa semana, ou menos do que o mês inteiro, quando o período começa no meio ou ainda está em andamento)",
};

/**
 * dados = { tudo, estudo, tarefas } — respostas de /api/tudo, /api/estudo e /api/tarefas/dados (null = não carregou)
 * opc   = { hoje, desde (AAAA-MM-DD ou null = tudo), areas: { tempo, leitura, estudo, tarefas }, geradoEm (ISO), metaEstudoLocal, avisos }
 */
export function montar(dados, opc) {
  const { tudo = null, estudo = null, tarefas = null, pedal = null } = dados || {};
  const { hoje, desde = null, areas, geradoEm, metaEstudoLocal = null } = opc;
  const avisos = [...(opc.avisos || [])];
  const tabelas = [];
  const noPeriodo = (d) => !!d && (!desde || d >= desde);
  const porData = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

  const cfg0 = (tudo && tudo.config) || {};
  const metas = { ...METAS_PADRAO, ...(cfg0.metas || {}) };
  const diasMeta = cfg0.dias || {}, freq = cfg0.freq || {}, tol = cfg0.tol || 0;
  const cfg = { fuso: "America/Sao_Paulo", hoje, periodo_dos_registros: { de: desde || "todo o histórico", ate: hoje } };

  // ================= TEMPO =================
  if (areas.tempo && tudo) {
    const regs = (tudo.registros || []).filter((r) => noPeriodo(r.data));
    const linhas = regs.map((r) => [r.data, NOMES3[dow(r.data)], r.categoria, r.minutos || 0, String(r.nome || "").replace(/^(📚|🚴)\s*/u, ""), r.origem === "pedal" ? "pedal" : r.externo ? "leitura_diario" : "tempo", r.estimado ? "sim" : "não"]).sort(porData);
    tabelas.push(tab("tempo_registros", "Registros de tempo", "Um registro por linha, exatamente como foram lançados.",
      ["data", "dia_semana", "categoria", "minutos", "nome", "origem", "estimado"], linhas, {
        origem: "\"tempo\" = lançado na página Tempo; \"leitura_diario\" = sessão do diário de leitura convertida em minutos de Leitura (o app soma os dois nos totais); \"pedal\" = minutos de uma saída da página Pedal contados como Atividade física",
        estimado: "\"sim\" quando a sessão de leitura só tinha páginas e os minutos foram estimados pelo ritmo médio (min/página)",
      }));

    // registros com data depois de hoje não entram nas séries (dias futuros não são "dias perdidos"); avisa em vez de sumir em silêncio
    const futuros = regs.filter((r) => r.data > hoje).length;
    if (futuros) avisos.push(`${futuros} registro${futuros === 1 ? "" : "s"} de tempo com data depois de hoje (${hoje}) ${futuros === 1 ? "aparece" : "aparecem"} em tempo_registros.csv, mas ${futuros === 1 ? "fica" : "ficam"} fora das tabelas diária, semanal e mensal.`);

    // série diária contínua: do primeiro registro até hoje, com zeros nos dias sem registro
    const mp = {};
    for (const r of regs) { const o = mp[r.data] || (mp[r.data] = {}); o[r.categoria] = (o[r.categoria] || 0) + (r.minutos || 0); }
    const datas = Object.keys(mp).sort();
    const serie = [];
    if (datas.length) {
      for (let d = datas[0]; d <= hoje; d = somaDias(d, 1)) {
        const v = mp[d] || {}, w = dow(d);
        const meta = Object.fromEntries(PROD.map((c) => [c, freq[c] > 0 || cfg0.semanas?.[c] > 0 ? 0 : (diasMeta[c]?.[w] ?? (metas[c] || 1))])); // 0 = folga (ou meta semanal)
        serie.push({ d, w, v, meta, prod: PROD.reduce((s, c) => s + (v[c] || 0), 0), limiar: Object.fromEntries(PROD.map((c) => [c, metas[c]])) });
      }
    }
    tabelas.push(tab("tempo_diario", "Série diária do Tempo", "Todos os dias do período (do 1º registro até hoje), com 0 nos dias sem registro (na Tela, vazio = não registrado). É a base do gráfico dos últimos 14 dias, do mapa de calor e da média por dia da semana.",
      ["data", "dia_semana", ...CATS, "total_produtivo", ...PROD.map((c) => "meta_" + c), "limite_Tela"],
      serie.map((x) => [x.d, NOMES3[x.w], ...CATS.map((c) => (c === "Tela" ? x.v[c] ?? null : x.v[c] || 0)), x.prod, ...PROD.map((c) => x.meta[c]), metas.Tela]), {
        total_produtivo: CAMPOS_GRUPO.total_produtivo,
        meta_: "meta em minutos válida naquele dia da semana, já com as exceções por dia. 0 = folga naquele dia ou categoria com meta semanal (então não há meta diária)",
        limite_Tela: "limite máximo de Tela por dia (a Tela não tem meta mínima)",
      }));

    const semanas = agrupar(serie, (d) => somaDias(d, -((dow(d) + 6) % 7)));
    tabelas.push(tab("tempo_semanal", "Resumo por semana (segunda a domingo)", "Soma de minutos por categoria em cada semana. A 1ª e a última semana podem estar incompletas (veja dias_na_janela).",
      colsGrupo("semana_inicio", "semana_fim"), semanas.map((g) => linhaGrupo(g, g.k, somaDias(g.k, 6))), CAMPOS_GRUPO));

    const meses = agrupar(serie, (d) => d.slice(0, 7));
    tabelas.push(tab("tempo_mensal", "Resumo por mês", "Soma de minutos por categoria em cada mês. O primeiro mês e o atual podem estar incompletos (veja dias_na_janela).",
      colsGrupo("mes", "ultimo_dia_no_periodo"), meses.map((g) => linhaGrupo(g, g.k, serie.filter((x) => x.d.startsWith(g.k)).at(-1).d)),
      { ...CAMPOS_GRUPO, ultimo_dia_no_periodo: "último dia deste mês que entra na tabela (antes do fim do mês quando ele ainda está em andamento)" }));

    cfg.tempo = {
      metas_minutos_por_dia: metas,
      observacao_metas: "Estudo, Leitura e Atividade física são metas mínimas por dia; Tela é um limite máximo por dia.",
      excecoes_por_dia_da_semana: { ordem: NOMES3, ...diasMeta },
      observacao_excecoes: "Listas de 7 valores (Dom a Sáb): número = meta própria daquele dia, null = usa a meta padrão, 0 = folga. Não valem para categorias com meta semanal.",
      meta_semanal_vezes_por_semana: freq,
      observacao_semanal: "Categoria em freq tem meta semanal: N dias por semana (em qualquer dia) com pelo menos metas_minutos_por_dia[categoria] minutos. Nas contas diárias ela não cria meta por dia.",
      meta_semana_livre_minutos: cfg0.semanas || {},
      observacao_semana_livre: "Categoria aqui tem meta de minutos TOTAIS na semana, em quaisquer dias; não há meta por dia.",
      metas_de_mes_e_ano_minutos: cfg0.periodo || {},
      faltas_toleradas_por_semana: tol,
      observacao_tolerancia: "Em metas por dia, quantos dias de falta por semana não quebram a sequência.",
      categorias_produtivas: PROD,
    };
  }

  // ================= LEITURA =================
  if (areas.leitura && tudo) {
    if (tudo.leitura?.erro) avisos.push("Leitura não carregou: " + tudo.leitura.erro);
    else {
      const livros = tudo.livros || [], sess = tudo.sessoes || [];
      const titulo = Object.fromEntries(livros.map((l) => [l.id, l.titulo]));
      const metasLivro = cfg0.leitura?.livros || {};
      const por = {};
      for (const s of sess) {
        const o = por[s.livro] || (por[s.livro] = { pag: 0, min: 0, n: 0, prim: null, ult: null });
        o.pag += s.paginas || 0; o.min += s.minutos || 0; o.n++;
        if (s.data) { if (!o.prim || s.data < o.prim) o.prim = s.data; if (!o.ult || s.data > o.ult) o.ult = s.data; }
      }
      tabelas.push(tab("leitura_livros", "Livros", "Estante com o progresso de cada livro (totais de TODAS as sessões, não só do período escolhido).",
        ["titulo", "autor", "paginas_total", "status", "nota", "meta_inicio", "meta_fim", "paginas_lidas", "minutos_lidos", "sessoes", "primeira_sessao", "ultima_sessao", "progresso_pct"],
        livros.map((l) => {
          const o = por[l.id] || { pag: 0, min: 0, n: 0, prim: null, ult: null };
          return [l.titulo, l.autor, l.paginas || null, l.status, l.nota, metasLivro[l.id]?.inicio || null, metasLivro[l.id]?.fim || null, o.pag, o.min, o.n, o.prim, o.ult, l.paginas > 0 ? r1((o.pag / l.paginas) * 100) : null];
        }), {
          status: "Quero ler, Lendo ou Lido",
          nota: "nota que dei ao livro (vazio = sem nota)",
          meta_inicio: "início do prazo que defini para terminar o livro (vazio = sem prazo)",
          meta_fim: "fim do prazo que defini para terminar o livro",
          progresso_pct: "paginas_lidas / paginas_total × 100",
        }));
      tabelas.push(tab("leitura_sessoes", "Sessões de leitura", "Uma sessão por linha. Pode ter só páginas, só minutos, ou os dois.",
        ["data", "dia_semana", "livro", "paginas", "minutos"],
        sess.filter((s) => noPeriodo(s.data)).map((s) => [s.data.slice(0, 10), NOMES3[dow(s.data.slice(0, 10))], titulo[s.livro] || "", s.paginas || 0, s.minutos || 0]).sort(porData), {
          paginas: "páginas lidas na sessão (0 = não informei)",
          minutos: "minutos da sessão (0 = não informei; nesse caso o app estima pelo ritmo médio)",
        }));
      cfg.leitura = {
        meta_paginas_por_dia: cfg0.leitura?.dia || cfg0.pag || 20,
        meta_paginas_por_mes: cfg0.leitura?.mes || null,
        meta_paginas_por_ano: cfg0.leitura?.ano || null,
        ritmo_padrao_min_por_pagina_quando_sem_historico: tudo.minPorPagina ?? 2,
        prazos_por_livro: Object.entries(metasLivro).map(([id, m]) => ({ livro: titulo[id] || id, inicio: m.inicio, fim: m.fim })),
      };
    }
  }

  // ================= ESTUDO =================
  if (areas.estudo && estudo) {
    const assuntos = estudo.assuntos || [], sess = estudo.sessoes || [];
    const porA = {};
    for (const s of sess) {
      const o = porA[s.assunto] || (porA[s.assunto] = { min: 0, n: 0, ult: null });
      o.min += s.minutos || 0; o.n++;
      if (s.data && (!o.ult || s.data > o.ult)) o.ult = s.data.slice(0, 10);
    }
    const info = Object.fromEntries(assuntos.map((a) => [a.id, a]));
    tabelas.push(tab("estudo_assuntos", "Assuntos de estudo", "Estado atual de cada assunto, com as revisões espaçadas. Os totais de minutos usam todas as sessões.",
      ["assunto", "materia", "status", "meta_min", "prazo", "proxima_revisao", "revisoes_feitas", "intervalo_dias", "facilidade", "minutos_total", "sessoes", "ultima_sessao", "dias_desde_ultima_sessao"],
      assuntos.map((a) => {
        const o = porA[a.id] || { min: 0, n: 0, ult: null };
        return [a.titulo, a.materia, a.status, a.meta, a.prazo, a.prox, a.revs, a.intervalo, a.facil, o.min, o.n, o.ult, o.ult ? dias(o.ult, hoje) : null];
      }), {
        status: "A estudar, Estudando, Revisando ou Dominado (Dominado encerra as revisões)",
        meta_min: "meta de minutos para o assunto (vazio = sem meta)",
        prazo: "data limite que defini para o assunto",
        proxima_revisao: "data agendada da próxima revisão; antes de hoje = revisão atrasada",
        intervalo_dias: "último intervalo agendado entre revisões",
        facilidade: "fator de facilidade do assunto (começa em 2,5; sobe com acertos e cai com erros; vai de 1,3 a 3,2)",
      }));
    tabelas.push(tab("estudo_sessoes", "Sessões de estudo", "Uma sessão (ou revisão) por linha.",
      ["data", "dia_semana", "assunto", "materia", "tipo", "minutos", "desempenho_nota", "desempenho"],
      sess.filter((s) => noPeriodo(s.data)).map((s) => [s.data.slice(0, 10), NOMES3[dow(s.data.slice(0, 10))], info[s.assunto]?.titulo || "", info[s.assunto]?.materia || "", s.tipo, s.minutos || 0, s.nota, s.nota ? nomeNota(s.nota) : ""]).sort(porData), {
        tipo: "Estudo ou Revisão",
        desempenho_nota: "só nas revisões: 1 = Errei, 2 = Difícil, 3 = Bom, 4 = Fácil (vazio = sem avaliação)",
      }));
    cfg.estudo = {
      meta_diaria_minutos: metaEstudoLocal || metas.Estudo,
      observacao: "Igual à meta de Estudo do Tempo, a menos que tenha sido alterada na aba Estudo deste aparelho.",
      notas_das_revisoes: { 1: "Errei (volta para 1 dia)", 2: "Difícil (+20%)", 3: "Bom (intervalo × facilidade)", 4: "Fácil (intervalo × facilidade × 1,3)" },
    };
  }

  // ================= TAREFAS e CASA =================
  if (areas.tarefas && tarefas) {
    const lista = tarefas.tarefas || [];
    tabelas.push(tab("tarefas", "Tarefas e tarefas domésticas", "Estado atual de todas as tarefas. Atenção: esta tabela mostra só a ÚLTIMA conclusão; para frequência use tarefas_historico.",
      ["tarefa", "area", "tipo", "comodos", "prioridade", "ciclo_dias", "repeticao", "ultima_conclusao", "vencimento", "status", "meu_dia", "situacao", "dias_de_atraso"],
      lista.map((t) => {
        const atraso = t.venc && t.venc < hoje && t.status !== "Feito" ? dias(t.venc, hoje) : null;
        const situacao = t.status === "Feito" ? "feita" : !t.venc ? "sem data" : t.venc < hoje ? "atrasada" : t.venc === hoje ? "vence hoje" : "futura";
        return [t.nome, norm(t.tipo) === "domestica" ? "Casa" : "Tarefas", t.tipo, (t.comodos || []).join(" | "), t.prioridade, t.ciclo, t.repete || null, t.ultima, t.venc, t.status, t.meuDia || null, situacao, atraso];
      }), {
        area: "\"Casa\" = tipo Doméstica (página Casa); \"Tarefas\" = o resto (página Tarefas)",
        ciclo_dias: "a tarefa se repete a cada N dias (vazio = tarefa pontual)",
        repeticao: "regra por dia da semana, quando existe: S<semanas>:<dias>, com dias 0=domingo…6=sábado (ex.: S1:1,4 = toda segunda e quinta; S2:1 = a cada 2 semanas na segunda). Vazio = usa só o ciclo em dias",
        meu_dia: "data em que a tarefa foi colocada no \"Meu dia\"",
        situacao: "CALCULADO na exportação: feita, sem data, atrasada, vence hoje ou futura (tarefas que se repetem voltam para \"A fazer\" com novo vencimento)",
        dias_de_atraso: "CALCULADO: dias entre o vencimento e hoje, só para tarefas não feitas e vencidas",
      }));
  }

  if (areas.tarefas && tarefas?.historico) {
    const brt = (t) => new Date(Date.parse(t) - 3 * 3600000).toISOString(); // horário de Brasília
    const linhas = tarefas.historico
      .map((e) => [brt(e.t).slice(0, 10), brt(e.t).slice(11, 16), e.a, e.id, e.nome, (e.d || []).join(" | ")])
      .filter((l) => !desde || l[0] >= desde)
      .sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
    // a coluna se chama "nome" (e não "tarefa") para a importação não confundir eventos com tarefas novas
    tabelas.push(tab("tarefas_historico", "Histórico de eventos das tarefas", "Um evento por linha, gravado pelo app a partir do momento em que o histórico passou a existir.",
      ["data", "hora", "evento", "tarefa_id", "nome", "campos"], linhas, {
        evento: "criada, concluida, reaberta (desfaz a conclusão anterior), editada ou excluida",
        campos: "o que mudou numa edição (\"pulada\" = vencimento adiado sem concluir)",
      }));
  }

  // ================= PEDAL =================
  if (areas.pedal && pedal) {
    const saidas = (pedal.saidas || []).filter((s) => noPeriodo(s.data));
    tabelas.push(tab("pedal_saidas", "Saídas de pedal", "Uma saída por linha (distância, duração e opcionais), dentro do período escolhido.",
      ["data", "dia_semana", "distancia_km", "duracao_min", "fc_media_bpm", "cadencia_rpm", "elevacao_m", "bicicleta", "percepcao_esforco", "notas"],
      saidas.map((s) => [s.data, NOMES3[dow(s.data)], Number(s.distancia) || 0, Number(s.duracao) || 0, s.fc ?? "", s.cadencia ?? "", s.elevacao ?? "", s.bike || "", s.percepcao || "", s.notas || ""]).sort(porData), {
        distancia_km: "distância da saída em quilômetros",
        duracao_min: "duração em minutos",
        percepcao_esforco: "esforço percebido de 1 a 10 (vazio = não informado)",
      }));
    cfg.pedal = {
      meta_semanal_km: pedal.meta && pedal.meta.semanaKm ? pedal.meta.semanaKm : null,
      observacao: "A referência principal usada pelo app é a meta de Atividade física da página Tempo; esta meta própria do Pedal é opcional.",
    };
  }

  // ================= arquivos =================
  const tabelasComDados = tabelas;
  const dadosJson = {
    gerado_em: geradoEm, fuso: "America/Sao_Paulo", hoje,
    periodo_dos_registros: cfg.periodo_dos_registros,
    configuracao: cfg,
    tabelas: Object.fromEntries(tabelasComDados.map((t) => [t.chave, t.linhas.map((l) => Object.fromEntries(t.colunas.map((c, i) => [c, l[i]])))])),
  };
  const cfgJson = JSON.stringify(cfg, null, 2);

  // Escopo desta exportação: quantidade e intervalo de datas por área (para a IA calibrar conclusões)
  const escopo = [];
  {
    const fmt = (d) => String(d || "").slice(0, 10);
    const datas = (arr) => (arr || []).map((x) => x.data).filter(Boolean).sort();
    if (areas.tempo && tudo) {
      const ds = datas(tudo.registros);
      escopo.push(`- **Tempo**: ${ds.length} lançamento(s)${ds.length ? `, de ${fmt(ds[0])} a ${fmt(ds[ds.length - 1])}` : ""}.`);
    }
    if (areas.leitura && tudo) {
      const ss = datas(tudo.sessoes);
      escopo.push(`- **Leitura**: ${(tudo.sessoes || []).length} sessão(ões)${ss.length ? `, de ${fmt(ss[0])} a ${fmt(ss[ss.length - 1])}` : ""}; estante com ${(tudo.livros || []).length} livro(s).`);
    }
    if (areas.estudo && estudo) {
      const ss = datas(estudo.sessoes);
      escopo.push(`- **Estudo**: ${(estudo.sessoes || []).length} sessão(ões)${ss.length ? `, de ${fmt(ss[0])} a ${fmt(ss[ss.length - 1])}` : ""}; ${(estudo.assuntos || []).length} assunto(s).`);
    }
    if (areas.tarefas && tarefas) {
      escopo.push(`- **Tarefas e Casa**: ${(tarefas.tarefas || []).length} tarefa(s) (estado atual) e o histórico de eventos.`);
    }
    if (areas.pedal && pedal) {
      const ps = datas(pedal.saidas);
      escopo.push(`- **Pedal**: ${(pedal.saidas || []).length} saída(s) de bike${ps.length ? `, de ${fmt(ps[0])} a ${fmt(ps[ps.length - 1])}` : ""}.`);
    }
    if (desde) escopo.push(`- **Recorte pedido**: registros a partir de ${desde}; itens permanentes (livros, assuntos, tarefas) aparecem por inteiro.`);
  }
  const leiame = textoLeiame({ tabelas: tabelasComDados, hoje, desde, geradoEm, avisos, escopo });

  const arquivos = [
    { nome: "LEIAME-para-IA.md", texto: leiame },
    // U+FEFF para abrir certo em Excel/Sheets/LibreOffice (a importação tolera o BOM)
    ...tabelasComDados.map((t) => ({ nome: t.arquivo, texto: "\uFEFF" + csv(t.colunas, t.linhas) })),
    { nome: "configuracao.json", texto: cfgJson },
    { nome: "dados-completos.json", texto: JSON.stringify(dadosJson, null, 1) },
  ];
  const tudoEmUm = leiame + "\n\n---\n\n# DADOS\n\n"
    + tabelasComDados.map((t) => `## ${t.arquivo} — ${t.titulo}\n\n\`\`\`csv\n${csv(t.colunas, t.linhas)}\`\`\``).join("\n\n")
    + "\n\n## configuracao.json — metas e configurações\n\n```json\n" + cfgJson + "\n```\n";

  return {
    arquivos, jsonCompleto: dadosJson, tudoEmUm, avisos, tabelas: tabelasComDados,
    resumo: tabelasComDados.map((t) => ({ arquivo: t.arquivo, titulo: t.titulo, linhas: t.linhas.length })),
  };
}

function textoLeiame({ tabelas, hoje, desde, geradoEm, avisos, escopo = [] }) {
  const quando = new Date(geradoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  const periodo = desde ? `de ${desde} até ${hoje}` : `todo o histórico, até ${hoje}`;
  const L = [];
  L.push("# Meus dados — Meu Dia (para análise)", "");
  L.push(`Exportado em ${quando} (horário de Brasília). Período dos registros de tempo, leitura, estudo e pedal: ${periodo}.`);
  L.push("São dados pessoais do meu app de organização (site próprio + Notion). Use estes arquivos como única fonte: faça as contas com os números daqui, mostre os valores que usou e diga claramente quando algo não puder ser respondido com estes dados.", "");
  if (escopo.length) L.push("## Escopo desta exportação", "", ...escopo, "");
  L.push("## Como ler os dados", "");
  L.push(
    "- **Datas** no formato AAAA-MM-DD, calendário de Brasília. **Tempo sempre em minutos.**",
    "- A **semana vai de segunda a domingo**.",
    "- **Tempo** tem 5 categorias: Estudo, Leitura e Atividade física são produtivas (somam em `total_produtivo`); **Tela é um limite máximo por dia** e fica fora do total; **Assistir** é o gasto do Banco de horas (minutos usados assistindo).",
    "- Em `tempo_registros.csv` só existem os dias com lançamento. Em `tempo_diario.csv` aparecem **todos os dias** do período, com 0 nos dias sem registro nas categorias produtivas; na Tela, vazio significa não registrado, e a média usa só os dias preenchidos (use esta para taxas de cumprimento, sequências e médias).",
    "- Os minutos de **Leitura** no Tempo somam o que lancei no Tempo (`origem = tempo`) com as sessões do diário de leitura (`origem = leitura_diario`). Sessões que só tinham páginas têm minutos estimados (`estimado = sim`).",
    "- **Metas**: veja `configuracao.json` (metas por dia, exceções por dia da semana, metas semanais \"N vezes por semana\" e tolerância de faltas). Em `tempo_diario.csv`, as colunas `meta_*` já trazem a meta efetiva de cada dia (0 = folga ou meta semanal).",
    "- **Revisões de estudo** usam repetição espaçada: nota 1 Errei, 2 Difícil, 3 Bom, 4 Fácil; a próxima revisão e a facilidade do assunto se ajustam a cada nota.",
    "- **Tarefas e Casa**: `tarefas.csv` é o estado atual. Para frequência, use `tarefas_historico.csv` (evento `concluida`, descontando as `reaberta`). Ele só cobre o que foi feito pelo app desde que o histórico existe: não presuma que antes do primeiro evento não houve conclusões.",
    "- Colunas vazias significam \"não informado\".", "",
  );
  if (avisos.length) { L.push("## Avisos desta exportação", "", ...avisos.map((a) => "- " + a), ""); }
  L.push("## Arquivos e colunas", "");
  for (const t of tabelas) {
    L.push(`### ${t.arquivo} — ${t.titulo} (${t.linhas.length} ${t.linhas.length === 1 ? "linha" : "linhas"})`, "", t.desc, "", "Colunas: " + t.colunas.map((c) => "`" + c + "`").join(", "), "");
    const ex = Object.entries(t.campos);
    if (ex.length) L.push(...ex.map(([c, d]) => `- \`${c}${/_$/.test(c) ? "*" : ""}\`: ${d}`), "");
  }
  L.push("### configuracao.json", "", "Metas e configurações em vigor (Tempo, Leitura e Estudo).", "");
  L.push("### dados-completos.json", "", "As mesmas tabelas acima em um único JSON (útil se você preferir JSON a CSV).", "");
  L.push("## Perguntas que quero responder", "",
    "- Faça um diagnóstico dos meus hábitos nos últimos 30 e 90 dias: onde vou bem, onde falho e o que mudou.",
    "- Em que dias da semana e em quais semanas fico abaixo da meta? Há padrões (dia da semana, mês, sequências de falhas)?",
    "- Compare as últimas 4 semanas com as 4 anteriores, por categoria.",
    "- Como está meu ritmo de leitura (páginas por dia, minutos por página) e quando termino cada livro em andamento nesse ritmo?",
    "- Quais assuntos de estudo estão parados ou com revisão atrasada? Como está meu desempenho nas revisões?",
    "- Quais tarefas estão mais atrasadas e quais cômodos concentram os atrasos?",
    "- Proponha ajustes realistas nas metas e um plano para a próxima semana.", "");
  return L.join("\n");
}
