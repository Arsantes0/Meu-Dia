// Importação / restauração para a página Dados. Reconstrói dados dos próprios arquivos
// exportados pelo app (dados-completos.json ou um CSV único), sempre pulando o que já
// existe — nunca altera nem apaga nada que já esteja no Notion. O fluxo é:
//   1) analisar(texto)        → plano { registramentos, contagens, avisos } (puro, sem rede)
//   2) executar(plano, api)   → compara com o estado atual do servidor e cria o que falta
// As chaves de idempotência das gravações são geradas por chamada (api.js); se algo
// falhar no meio, recarregue e rode de novo: o que chegou será detectado e pulado.
// O plano cobre também o Pedal (saídas) e para cedo se a sessão expirar ou os erros se acumularem.

const MAX_POR_IMPORTACAO = 400; // teto gentil com o limite de operações do Notion

// ------------------------- análise do arquivo enviado -------------------------
export function analisar(texto) {
  const avisoSet = [];
  texto = String(texto || "");
  if (texto.charCodeAt(0) === 0xfeff) texto = texto.slice(1); // tolera o BOM dos CSVs baixados pelo app
  let linhasObj = null;
  // tentativa 1: JSON completo
  try {
    const j = JSON.parse(texto);
    if (j && j.tabelas && typeof j.tabelas === "object") {
      linhasObj = {};
      for (const [chave, lista] of Object.entries(j.tabelas)) {
        if (!Array.isArray(lista)) continue;
        linhasObj[chave] = lista.map((o) => o && typeof o === "object" ? o : null).filter(Boolean);
      }
    }
  } catch { /* não era JSON; tenta CSV */ }

  // tentativa 2: CSV
  let csvTempo = false, csvTarefas = false, csvLivros = false, csvSessoesL = false, csvAssuntos = false, csvSessoesE = false, csvPedal = false;
  if (!linhasObj) {
    const mat = parseCSV(texto);
    if (mat.length < 2) throw new Error("Arquivo vazio ou sem linhas suficientes.");
    const cab = mat[0].map((c) => String(c || "").trim().toLowerCase());
    const tem = (nome) => cab.includes(nome.toLowerCase());
    const headers = mat[0].map((c) => String(c || "").trim());
    const objLinhas = mat.slice(1).map((l) => {
      const o = {};
      headers.forEach((h, i) => { o[h] = l[i]; });
      return o;
    });
    if (tem("categoria") && tem("minutos")) { csvTempo = true; linhasObj = { tempo_registros: objLinhas }; }
    else if (tem("tarefa")) { csvTarefas = true; linhasObj = { tarefas: objLinhas }; }
    else if (tem("distancia_km") || tem("duracao_min") || tem("bicicleta")) { csvPedal = true; linhasObj = { pedal_saidas: objLinhas }; }
    else if (tem("livro") && tem("paginas")) { csvSessoesL = true; linhasObj = { leitura_sessoes: objLinhas }; }
    else if (tem("titulo") && tem("paginas_total")) { csvLivros = true; linhasObj = { leitura_livros: objLinhas }; }
    else if (tem("assunto") && tem("tipo")) { csvSessoesE = true; linhasObj = { estudo_sessoes: objLinhas }; }
    else if (tem("assunto")) { csvAssuntos = true; linhasObj = { estudo_assuntos: objLinhas }; }
    else throw new Error("Colunas não reconhecidas neste CSV. Use os arquivos exportados pelo próprio app.");
    avisoSet.push("Foi importado apenas este CSV; ele cobre uma tabela só.");
  }

  const R = { tarefas: [], tempo: [], leituraLivros: [], leituraSessoes: [], estudoAssuntos: [], estudoSessoes: [], pedal: [] };
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
  const dataOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
  const str = (v) => String(v == null ? "" : v).trim();

  for (const row of linhasObj.tempo_registros || []) {
    if (!dataOk(row.data) || !str(row.categoria)) continue;
    const origem = str(row.origem).toLowerCase();
    if (origem === "leitura_diario") { avisoSet.push(`${avisoCount(avisoSet, "sessao_leitura")} sessão(ões) de Leitura foram ignoradas aqui (elas voltam pela área de Leitura).`); continue; }
    if (origem === "pedal") continue; // calculado a partir do Pedal: importar criaria cópia e contaria em dobro
    R.tempo.push({ data: row.data, categoria: str(row.categoria), minutos: num(row.minutos) || 0, nome: str(row.nome) });
  }
  for (const row of linhasObj.tarefas || []) {
    if (!str(row.tarefa)) continue;
    R.tarefas.push({
      nome: str(row.tarefa), tipo: str(row.tipo) || undefined,
      comodos: (row.comodos || "").split(/\s*\|\s*/).filter(Boolean),
      prioridade: str(row.prioridade) || undefined,
      ciclo: num(row.ciclo_dias), repete: str(row.repeticao) || null,
      ultima: dataOk(row.ultima_conclusao) ? row.ultima_conclusao : undefined,
      venc: dataOk(row.vencimento) ? row.vencimento : undefined,
      status: str(row.status) || "A fazer",
    });
  }
  for (const row of linhasObj.leitura_livros || []) {
    if (!str(row.titulo)) continue;
    R.leituraLivros.push({
      titulo: str(row.titulo), autor: str(row.autor) || undefined, paginas: num(row.paginas_total),
      status: str(row.status) || undefined, nota: num(row.nota),
      metaInicio: dataOk(row.meta_inicio) ? row.meta_inicio : null, metaFim: dataOk(row.meta_fim) ? row.meta_fim : null,
    });
  }
  for (const row of linhasObj.leitura_sessoes || []) {
    if (!dataOk(row.data) || !str(row.livro)) continue;
    R.leituraSessoes.push({ data: row.data, livroTitulo: str(row.livro), paginas: num(row.paginas) || 0, minutos: num(row.minutos) || 0 });
  }
  for (const row of linhasObj.estudo_assuntos || []) {
    if (!str(row.assunto)) continue;
    R.estudoAssuntos.push({
      titulo: str(row.assunto), materia: str(row.materia) || undefined,
      status: str(row.status) || undefined, meta: num(row.meta_min), prazo: dataOk(row.prazo) ? row.prazo : undefined,
    });
  }
  for (const row of linhasObj.estudo_sessoes || []) {
    if (!dataOk(row.data) || !str(row.assunto)) continue;
    R.estudoSessoes.push({ data: row.data, assuntoTitulo: str(row.assunto), tipo: str(row.tipo) || "Estudo", minutos: num(row.minutos) || 0, nota: num(row.desempenho_nota) });
  }
  for (const row of linhasObj.pedal_saidas || []) {
    if (!dataOk(row.data)) continue;
    const dist = num(row.distancia_km), dur = num(row.duracao_min);
    if (dist == null && dur == null) continue;
    R.pedal.push({
      data: row.data, distancia: dist ?? undefined, duracao: dur ?? undefined,
      fc: num(row.fc_media_bpm), cadencia: num(row.cadencia_rpm), elevacao: num(row.elevacao_m),
      bike: str(row.bicicleta) || undefined, percepcao: num(row.percepcao_esforco), notas: str(row.notas) || undefined,
    });
  }

  // duplicatas dentro do próprio arquivo: cada linha vale uma vez
  const duplicadasInternas = deduplicarInterno(R);
  if (duplicadasInternas) avisoSet.push(`${duplicadasInternas} linha${duplicadasInternas === 1 ? "" : "s"} duplicada${duplicadasInternas === 1 ? "" : "s"} dentro do próprio arquivo — será criada apenas uma vez.`);
  const total = Object.values(R).reduce((n, l) => n + l.length, 0);
  if (total > MAX_POR_IMPORTACAO) avisoSet.push(`Limite de ${MAX_POR_IMPORTACAO} registros por importação atingido (${total}). Reduza o período na exportação e tente novamente.`);
  const contagens = {};
  for (const [k, v] of Object.entries(R)) { if (v.length) contagens[k] = v.length; }
  return { registramentos: R, contagens, avisos: avisoSet.filter((x, i, a) => a.indexOf(x) === i) };
}
function avisoCount(avisos, chave) {
  const m = avisos.find((a) => a.startsWith(chave + ":"));
  if (!m) { avisos._c = avisos._c || {}; return 0; }
  const n = (parseInt(m.split(":")[1], 10) || 0) + 1;
  avisos.splice(avisos.indexOf(m), 1, chave + ":" + n + "=" + m.split("=").slice(1).join("="));
  return n;
}

// Deduplicação interna do plano: a mesma linha duas vezes no arquivo vira um registro só.
function deduplicarInterno(R) {
  const marcadores = {
    tempo: (i) => [i.data, i.categoria, i.minutos, i.nome].join("|"),
    tarefas: (i) => [i.nome, i.tipo || "", i.venc || "", i.ciclo || "", i.repete || ""].join("|"),
    leituraLivros: (i) => i.titulo.toLowerCase(),
    leituraSessoes: (i) => [i.data, i.livroTitulo.toLowerCase(), i.paginas, i.minutos].join("|"),
    estudoAssuntos: (i) => i.titulo.toLowerCase(),
    estudoSessoes: (i) => [i.data, i.assuntoTitulo.toLowerCase(), i.tipo, i.minutos].join("|"),
    pedal: (i) => [i.data, i.distancia ?? "", i.duracao ?? ""].join("|"),
  };
  let removidas = 0;
  for (const [chave, lista] of Object.entries(R)) {
    const mk = marcadores[chave];
    if (!mk) continue;
    const vistos = new Set(); const mantidas = [];
    for (const item of lista) {
      const k = mk(item);
      if (vistos.has(k)) { removidas++; continue; }
      vistos.add(k); mantidas.push(item);
    }
    R[chave] = mantidas;
  }
  return removidas;
}

// ----------------------------- execução com dedupe -----------------------------
export async function executar(plano, api, onProgress) {
  const { chamar } = api;
  const resumo = []; let detalhes = []; let totalCriadas = 0;
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  let errosSeguidos = 0, interrompidaPor = null; // parar cedo em cascata de falhas / sessão expirada
  const regSucesso = () => { errosSeguidos = 0; };
  const registrarErro = () => { errosSeguidos++; if (errosSeguidos >= 5 && !interrompidaPor) interrompidaPor = "erros"; };

  const pushDetalhe = (linha) => { if (detalhes.length < 300) detalhes.push(linha); };
  const addResumo = (key, extra) => {
    const nome = { tarefas: "Tarefas/Casa", tempo: "Tempo", leitura: "Leitura", estudo: "Estudo", pedal: "Pedal" }[key];
    const base = resumo.find((r) => r.key === key) || { key, nome, criadas: 0, puladas: 0, erros: 0 };
    base.criadas += extra.criadas || 0; base.puladas += extra.puladas || 0; base.erros += extra.erros || 0;
    if (!resumo.includes(base)) resumo.push(base);
  };

  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const sig = (parts) => parts.map((p) => norm(p)).join("|");

  // ---------- TAREFAS ----------
  if (plano.registramentos.tarefas.length && !interrompidaPor) {
    onProgress?.("[Tarefas] conferindo o que já existe…");
    const atual = await chamar("/api/tarefas/dados?fresco=1");
    const existentes = new Set((atual.tarefas || []).map((t) => sig([t.nome, t.tipo, t.venc || "", t.ciclo || "", t.repete || ""])));
    let criadas = 0, puladas = 0, erros = 0;
    for (const item of plano.registramentos.tarefas) {
      if (interrompidaPor) break;
      const chave = sig([item.nome, item.tipo, item.venc || "", item.ciclo || "", item.repete || ""]);
      if (existentes.has(chave)) { puladas++; continue; }
      try {
        await chamar("/api/tarefas/criar", {
          nome: item.nome, ...(item.tipo ? { tipo: item.tipo } : {}), ...(item.comodos.length ? { comodos: item.comodos } : {}),
          ...(item.prioridade ? { prioridade: item.prioridade } : {}), ...(item.ciclo ? { ciclo: item.ciclo } : {}),
          ...(item.repete ? { repete: item.repete } : {}), ...(item.venc ? { venc: item.venc } : {}),
          ...(item.ultima ? { ultima: item.ultima } : {}), ...(item.status === "Feito" ? { status: "Feito" } : {}),
        }, "POST");
        criadas++; regSucesso(); pushDetalhe("[ok] tarefa: " + item.nome);
      } catch (e) {
        erros++; registrarErro();
        if (e && e.login) interrompidaPor = "sessao";
        pushDetalhe("[erro] tarefa '" + item.nome + "': " + e.message);
      }
      onProgress?.("[Tarefas] " + (criadas + puladas + erros) + "/" + plano.registramentos.tarefas.length);
      await esperar(25);
    }
    addResumo("tarefas", { criadas, puladas, erros }); totalCriadas += criadas;
  }

  // ---------- TEMPO ----------
  if (plano.registramentos.tempo.length && !interrompidaPor) {
    onProgress?.("[Tempo] conferindo o que já existe…");
    const atual = await chamar("/api/tudo?fresco=1");
    const existentes = new Set(((atual && atual.registros) || []).map((r) => sig([r.data, r.categoria, r.minutos, r.nome])));
    let criadas = 0, puladas = 0, erros = 0;
    for (const item of plano.registramentos.tempo) {
      if (interrompidaPor) break;
      const chave = sig([item.data, item.categoria, item.minutos, item.nome]);
      if (existentes.has(chave)) { puladas++; continue; }
      try {
        await chamar("/api/registro", { categoria: item.categoria, minutos: item.minutos, data: item.data, ...(item.nome ? { nome: item.nome } : {}) }, "POST");
        criadas++; regSucesso(); pushDetalhe("[ok] tempo: " + item.data + " · " + item.categoria + " · " + item.minutos + " min");
      } catch (e) {
        erros++; registrarErro();
        if (e && e.login) interrompidaPor = "sessao";
        pushDetalhe("[erro] tempo " + item.data + ": " + e.message);
      }
      onProgress?.("[Tempo] " + (criadas + puladas + erros) + "/" + plano.registramentos.tempo.length);
      await esperar(25);
    }
    addResumo("tempo", { criadas, puladas, erros }); totalCriadas += criadas;
  }

  // ---------- LEITURA (livros + sessões) ----------
  if ((plano.registramentos.leituraLivros.length || plano.registramentos.leituraSessoes.length) && !interrompidaPor) {
    onProgress?.("[Leitura] conferindo estante…");
    let atual = await chamar("/api/tudo?fresco=1");
    const livrosExistentes = () => ((atual && atual.livros) || []);
    const mapaTitulos = () => { const m = {}; for (const l of livrosExistentes()) m[norm(l.titulo)] = l.id; return m; };
    let criadas = 0, puladas = 0, erros = 0;
    for (const item of plano.registramentos.leituraLivros) {
      if (interrompidaPor) break;
      if (mapaTitulos()[norm(item.titulo)]) { puladas++; continue; }
      try {
        await chamar("/api/livro", { titulo: item.titulo, ...(item.autor ? { autor: item.autor } : {}), ...(item.paginas ? { paginas: item.paginas } : {}) }, "POST");
        criadas++; regSucesso(); pushDetalhe("[ok] livro: " + item.titulo);
      } catch (e) {
        erros++; registrarErro();
        if (e && e.login) interrompidaPor = "sessao";
        pushDetalhe("[erro] livro '" + item.titulo + "': " + e.message);
      }
      await esperar(25);
    }
    if (criadas) atual = await chamar("/api/tudo?fresco=1"); // re-busca para resolver os novos títulos em ids
    const mapas = mapaTitulos();
    let sessCriadas = 0, sessPuladas = 0, sessErros = 0;
    const sessoesExistentes = new Set((((atual && atual.sessoes) || []).filter((s) => s.data)).map((s) => sig([s.data.slice(0, 10), norm(atual.livros.find((l) => l.id === s.livro)?.titulo || ""), s.paginas, s.minutos])));
    for (const item of plano.registramentos.leituraSessoes) {
      if (interrompidaPor) break;
      const idLivro = mapas[norm(item.livroTitulo)];
      if (!idLivro) { sessErros++; pushDetalhe("[erro] sessão: livro '" + item.livroTitulo + "' não encontrado"); continue; }
      const chave = sig([item.data, item.livroTitulo, item.paginas, item.minutos]);
      if (sessoesExistentes.has(chave)) { sessPuladas++; continue; }
      try {
        await chamar("/api/sessao", { livro: idLivro, paginas: item.paginas || 0, minutos: item.minutos || 0, data: item.data }, "POST");
        sessCriadas++; regSucesso(); pushDetalhe("[ok] sessão: " + item.data + " · " + item.livroTitulo);
      } catch (e) {
        sessErros++; registrarErro();
        if (e && e.login) interrompidaPor = "sessao";
        pushDetalhe("[erro] sessão " + item.data + ": " + e.message);
      }
      onProgress?.("[Leitura] sessões " + (sessCriadas + sessPuladas) + "/" + plano.registramentos.leituraSessoes.length);
      await esperar(25);
    }
    addResumo("leitura", { criadas: criadas + sessCriadas, puladas: puladas + sessPuladas, erros: erros + sessErros });
    totalCriadas += criadas + sessCriadas;
  }

  // ---------- ESTUDO (assuntos + sessões) ----------
  if ((plano.registramentos.estudoAssuntos.length || plano.registramentos.estudoSessoes.length) && !interrompidaPor) {
    onProgress?.("[Estudo] conferindo assuntos…");
    let atual = await chamar("/api/estudo?fresco=1");
    const mapaAssuntos = () => { const m = {}; for (const a of ((atual && atual.assuntos) || [])) m[norm(a.titulo)] = a.id; return m; };
    let criadas = 0, puladas = 0, erros = 0;
    for (const item of plano.registramentos.estudoAssuntos) {
      if (interrompidaPor) break;
      if (mapaAssuntos()[norm(item.titulo)]) { puladas++; continue; }
      try {
        await chamar("/api/estudo/assunto", { titulo: item.titulo, ...(item.materia ? { materia: item.materia } : {}), ...(item.status ? { status: item.status } : {}), ...(item.meta ? { meta: item.meta } : {}), ...(item.prazo ? { prazo: item.prazo } : {}) }, "POST");
        criadas++; regSucesso(); pushDetalhe("[ok] assunto: " + item.titulo);
      } catch (e) {
        erros++; registrarErro();
        if (e && e.login) interrompidaPor = "sessao";
        pushDetalhe("[erro] assunto '" + item.titulo + "': " + e.message);
      }
      await esperar(25);
    }
    if (criadas) atual = await chamar("/api/estudo?fresco=1");
    const mapas = mapaAssuntos();
    let sessCriadas = 0, sessPuladas = 0, sessErros = 0;
    const sessoesExistentes = new Set((((atual && atual.sessoes) || []).filter((s) => s.data)).map((s) => sig([s.data.slice(0, 10), norm(atual.assuntos.find((a) => a.id === s.assunto)?.titulo || ""), s.tipo, s.minutos])));
    for (const item of plano.registramentos.estudoSessoes) {
      if (interrompidaPor) break;
      const idAssunto = mapas[norm(item.assuntoTitulo)];
      if (!idAssunto) { sessErros++; pushDetalhe("[erro] sessão: assunto '" + item.assuntoTitulo + "' não encontrado"); continue; }
      const chave = sig([item.data, item.assuntoTitulo, item.tipo, item.minutos]);
      if (sessoesExistentes.has(chave)) { sessPuladas++; continue; }
      try {
        await chamar("/api/estudo/sessao", { assunto: idAssunto, tipo: item.tipo || "Estudo", minutos: item.minutos || 0, data: item.data, ...(item.nota ? { nota: item.nota } : {}) }, "POST");
        sessCriadas++; regSucesso(); pushDetalhe("[ok] sessão de estudo: " + item.data + " · " + item.assuntoTitulo);
      } catch (e) {
        sessErros++; registrarErro();
        if (e && e.login) interrompidaPor = "sessao";
        pushDetalhe("[erro] sessão de estudo " + item.data + ": " + e.message);
      }
      onProgress?.("[Estudo] sessões " + (sessCriadas + sessPuladas) + "/" + plano.registramentos.estudoSessoes.length);
      await esperar(25);
    }
    addResumo("estudo", { criadas: criadas + sessCriadas, puladas: puladas + sessPuladas, erros: erros + sessErros });
    totalCriadas += criadas + sessCriadas;
  }

  // ---------- PEDAL ----------
  if (plano.registramentos.pedal.length && !interrompidaPor) {
    onProgress?.("[Pedal] conferindo o que já existe…");
    const atual = await chamar("/api/pedal?fresco=1");
    const existentes = new Set(((atual && atual.saidas) || []).filter((s) => s.data).map((s) => sig([s.data.slice(0, 10), Number(s.distancia) || 0, Number(s.duracao) || 0])));
    let criadas = 0, puladas = 0, erros = 0;
    for (const item of plano.registramentos.pedal) {
      if (interrompidaPor) break;
      const chave = sig([item.data, item.distancia ?? 0, item.duracao ?? 0]);
      if (existentes.has(chave)) { puladas++; continue; }
      try {
        await chamar("/api/pedal", {
          data: item.data, distancia: item.distancia ?? 0, duracao: item.duracao ?? 0,
          ...(item.fc != null ? { fc: item.fc } : {}), ...(item.cadencia != null ? { cadencia: item.cadencia } : {}),
          ...(item.elevacao != null ? { elevacao: item.elevacao } : {}), ...(item.bike ? { bike: item.bike } : {}),
          ...(item.percepcao != null ? { percepcao: item.percepcao } : {}), ...(item.notas ? { notas: item.notas } : {}),
        }, "POST");
        criadas++; regSucesso(); pushDetalhe("[ok] pedal: " + item.data + " · " + (item.distancia ?? "?") + " km");
      } catch (e) {
        erros++; registrarErro();
        if (e && e.login) interrompidaPor = "sessao";
        pushDetalhe("[erro] pedal " + item.data + ": " + e.message);
      }
      onProgress?.("[Pedal] " + (criadas + puladas + erros) + "/" + plano.registramentos.pedal.length);
      await esperar(25);
    }
    addResumo("pedal", { criadas, puladas, erros }); totalCriadas += criadas;
  }

  return { resumo, detalhes, totalCriadas, ...(interrompidaPor ? { interrompidaPor } : {}) };
}

// ----- parser de CSV (RFC simples: aceita aspas, vírgulas internas e quebras internas) -----
function parseCSV(texto) {
  const linhas = []; let campo = ""; let linha = []; let emQuotes = false;
  const pushCampo = () => { linha.push(campo); campo = ""; };
  const pushLinha = () => { pushCampo(); linhas.push(linha); linha = []; };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (emQuotes) {
      if (c === '"') {
        if (texto[i + 1] === '"') { campo += '"'; i++; }
        else emQuotes = false;
      } else campo += c;
    } else {
      if (c === '"') emQuotes = true;
      else if (c === ",") pushCampo();
      else if (c === "\n") pushLinha();
      else if (c === "\r") { /* \r\n -> o \n trata */ }
      else campo += c;
    }
  }
  if (campo !== "" || linha.length) pushLinha();
  return linhas.filter((l) => l.some((x) => x.trim() !== ""));
}
