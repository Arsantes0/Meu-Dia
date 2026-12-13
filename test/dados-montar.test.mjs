// Testes da exportação para IA (public/js/dados/montar.js): CSV, séries diária/semanal/mensal, leitura, estudo e tarefas.
import assert from "node:assert/strict";
import test from "node:test";
import { csv, montar } from "../public/js/dados/montar.js";

const HOJE = "2026-12-04"; // sexta-feira
const areas = { tempo: true, leitura: true, estudo: true, tarefas: true };
const tudo = {
  config: { metas: { Estudo: 60, Tela: 120 }, dias: { Estudo: [0, null, null, null, null, null, 30] }, freq: { "Atividade física": 3 }, tol: 1, leitura: { dia: 15, livros: { L1: { inicio: "2026-11-01", fim: "2026-12-31" } } } },
  minPorPagina: 2,
  registros: [
    { id: "a", nome: "Pesquisa, \"mestrado\"", categoria: "Estudo", data: "2026-11-29", minutos: 50 }, // domingo
    { id: "b", nome: "Corrida", categoria: "Atividade física", data: "2026-12-01", minutos: 45 },
    { id: "c", nome: "Série", categoria: "Tela", data: "2026-12-01", minutos: 90 },
    { id: "diario:s1", externo: true, estimado: true, nome: "📚 Dom Casmurro · 10 p", categoria: "Leitura", data: "2026-12-03", minutos: 20 },
    { id: "d", nome: "", categoria: "Estudo", data: "2026-12-03", minutos: 70 },
  ],
  livros: [{ id: "L1", titulo: "Dom Casmurro", autor: "Machado de Assis", paginas: 200, status: "Lendo", nota: null }],
  sessoes: [{ id: "s1", livro: "L1", data: "2026-12-03", paginas: 10, minutos: 0 }, { id: "s2", livro: "L1", data: "2026-11-20", paginas: 30, minutos: 45 }],
};
const estudo = {
  assuntos: [{ id: "A1", titulo: "Álgebra", materia: "Matemática", status: "Revisando", meta: 600, prazo: null, prox: "2026-12-02", revs: 2, intervalo: 7, facil: 2.5 }],
  sessoes: [{ id: "e1", assunto: "A1", data: "2026-12-01", minutos: 30, tipo: "Revisão", nota: 3 }, { id: "e2", assunto: "A1", data: "2026-11-10", minutos: 60, tipo: "Estudo", nota: null }],
};
const tarefas = {
  tarefas: [
    { id: "t1", nome: "Lavar banheiro", tipo: "Doméstica", comodos: ["Banheiro", "Quintal"], prioridade: "Alta", ciclo: 7, ultima: "2026-11-20", venc: "2026-11-27", status: "A fazer" },
    { id: "t2", nome: "Pagar conta", tipo: "Manutenção", comodos: [], prioridade: "Média", ciclo: null, ultima: null, venc: HOJE, status: "A fazer" },
    { id: "t3", nome: "Ler contrato", tipo: "Pessoal", comodos: [], prioridade: "", ciclo: null, ultima: null, venc: null, status: "Feito" },
  ],
};
const gerar = (extra = {}) => montar({ tudo, estudo, tarefas }, { hoje: HOJE, desde: null, areas, geradoEm: "2026-12-04T15:00:00Z", ...extra });
const tabela = (r, chave) => r.tabelas.find((t) => t.chave === chave);
const col = (t, nome) => t.linhas.map((l) => l[t.colunas.indexOf(nome)]);

test("csv: aspas, vírgulas e vazios", () => {
  assert.equal(csv(["a", "b"], [["x,y", 'diz "oi"'], [null, 0]]), 'a,b\n"x,y","diz ""oi"""\n,0\n');
});

test("tempo_registros: origem, estimado e nome sem o emoji", () => {
  const t = tabela(gerar(), "tempo_registros");
  assert.equal(t.linhas.length, 5);
  const leit = t.linhas.find((l) => l[2] === "Leitura");
  assert.deepEqual(leit.slice(4), ["Dom Casmurro · 10 p", "leitura_diario", "sim"]);
  assert.equal(t.linhas[0][1], "Dom"); // 2026-11-29 é domingo
});

test("tempo_diario: todos os dias, com zeros, metas efetivas e Tela fora do total", () => {
  const t = tabela(gerar(), "tempo_diario");
  assert.equal(t.linhas.length, 6); // 29/11 a 04/12
  assert.deepEqual(col(t, "data"), ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
  assert.deepEqual(col(t, "total_produtivo"), [50, 0, 45, 0, 90, 0]);
  assert.equal(col(t, "Tela")[2], 90);
  assert.deepEqual(col(t, "meta_Estudo"), [0, 60, 60, 60, 60, 60]); // domingo = folga (0); sexta usa a padrão
  assert.deepEqual(col(t, "meta_Atividade física"), [0, 0, 0, 0, 0, 0]); // meta semanal: sem meta diária
  assert.equal(col(t, "limite_Tela")[0], 120);
});

test("tempo_semanal: segunda a domingo, vezes na semana e janela parcial", () => {
  const t = tabela(gerar(), "tempo_semanal");
  assert.equal(t.linhas.length, 2);
  const l = Object.fromEntries(t.colunas.map((c, i) => [c, t.linhas[1][i]]));
  assert.equal(l.semana_inicio, "2026-11-30");
  assert.equal(l.semana_fim, "2026-12-06");
  assert.equal(l.Estudo, 70);
  assert.equal(l.total_produtivo, 135);
  assert.equal(l.dias_ativos, 2);
  assert.equal(l["vezes_Estudo"], 1); // 03/12 (70 min) atingiu 60; 29/11 é da semana anterior
  assert.equal(l.dias_na_janela, 5);
});

test("tempo_mensal separa novembro e dezembro", () => {
  const t = tabela(gerar(), "tempo_mensal");
  assert.deepEqual(col(t, "mes"), ["2026-11", "2026-12"]);
  assert.deepEqual(col(t, "dias_na_janela"), [2, 4]);
  assert.deepEqual(col(t, "ultimo_dia_no_periodo"), ["2026-11-30", "2026-12-04"]);
});

test("período: 'desde' corta registros, sessões e a série, mas não os livros", () => {
  const r = gerar({ desde: "2026-12-01" });
  assert.equal(tabela(r, "tempo_registros").linhas.length, 4);
  assert.equal(tabela(r, "tempo_diario").linhas[0][0], "2026-12-01");
  assert.equal(tabela(r, "leitura_sessoes").linhas.length, 1);
  const livro = tabela(r, "leitura_livros").linhas[0]; // totais de todas as sessões
  assert.equal(livro[tabela(r, "leitura_livros").colunas.indexOf("paginas_lidas")], 40);
});

test("leitura_livros: progresso, metas e datas", () => {
  const t = tabela(gerar(), "leitura_livros");
  const l = Object.fromEntries(t.colunas.map((c, i) => [c, t.linhas[0][i]]));
  assert.equal(l.paginas_lidas, 40); assert.equal(l.minutos_lidos, 45); assert.equal(l.sessoes, 2);
  assert.equal(l.progresso_pct, 20); assert.equal(l.meta_fim, "2026-12-31");
  assert.equal(l.primeira_sessao, "2026-11-20"); assert.equal(l.ultima_sessao, "2026-12-03");
});

test("estudo: assuntos com totais e sessões com o nome da nota", () => {
  const r = gerar();
  const a = Object.fromEntries(tabela(r, "estudo_assuntos").colunas.map((c, i) => [c, tabela(r, "estudo_assuntos").linhas[0][i]]));
  assert.equal(a.minutos_total, 90); assert.equal(a.sessoes, 2); assert.equal(a.ultima_sessao, "2026-12-01"); assert.equal(a.dias_desde_ultima_sessao, 3);
  const s = tabela(r, "estudo_sessoes");
  assert.deepEqual(col(s, "desempenho"), ["", "Bom"]); // ordenadas por data
  assert.equal(col(s, "assunto")[0], "Álgebra");
});

test("tarefas: área Casa, situação calculada e atraso", () => {
  const t = tabela(gerar(), "tarefas");
  assert.deepEqual(col(t, "area"), ["Casa", "Tarefas", "Tarefas"]);
  assert.deepEqual(col(t, "situacao"), ["atrasada", "vence hoje", "feita"]);
  assert.deepEqual(col(t, "dias_de_atraso"), [7, null, null]);
  assert.equal(col(t, "comodos")[0], "Banheiro | Quintal");
});

test("áreas desmarcadas e dados ausentes não geram tabelas; avisos aparecem no LEIAME", () => {
  const r = montar({ tudo, estudo: null, tarefas: null }, { hoje: HOJE, areas: { tempo: true, leitura: false, estudo: true, tarefas: true }, geradoEm: "2026-12-04T15:00:00Z", avisos: ["Estudo não foi incluído: falha"] });
  assert.deepEqual(r.tabelas.map((t) => t.chave), ["tempo_registros", "tempo_diario", "tempo_semanal", "tempo_mensal"]);
  assert.match(r.arquivos[0].texto, /Estudo não foi incluído: falha/);
});

test("arquivos: LEIAME, CSVs, configuração e JSON completo; tudo-em-um contém os CSVs", () => {
  const r = gerar();
  assert.equal(r.arquivos[0].nome, "LEIAME-para-IA.md");
  assert.ok(r.arquivos.some((a) => a.nome === "tempo_diario.csv") && r.arquivos.some((a) => a.nome === "configuracao.json"));
  const completo = JSON.parse(r.arquivos.find((a) => a.nome === "dados-completos.json").texto);
  assert.equal(completo.tabelas.tarefas[0].tarefa, "Lavar banheiro");
  assert.equal(completo.configuracao.tempo.metas_minutos_por_dia.Leitura, 15); // padrão quando a config não define
  assert.equal(completo.configuracao.leitura.meta_paginas_por_dia, 15);
  assert.equal(completo.configuracao.leitura.prazos_por_livro[0].livro, "Dom Casmurro");
  assert.ok(r.tudoEmUm.includes("```csv") && r.tudoEmUm.includes("# Meus dados — Meu Dia"));
});

test("sem nenhum registro de tempo: tabelas vazias, sem travar", () => {
  const r = montar({ tudo: { ...tudo, registros: [] }, estudo: null, tarefas: null }, { hoje: HOJE, areas: { tempo: true }, geradoEm: "2026-12-04T15:00:00Z" });
  assert.equal(tabela(r, "tempo_diario").linhas.length, 0);
  assert.equal(tabela(r, "tempo_semanal").linhas.length, 0);
});

test("registro com data futura: fica na lista, fora das séries, e gera aviso", () => {
  const futuro = { id: "f", nome: "adiantado", categoria: "Estudo", data: "2026-12-10", minutos: 40 };
  const r = montar({ tudo: { ...tudo, registros: [...tudo.registros, futuro] }, estudo: null, tarefas: null }, { hoje: HOJE, areas: { tempo: true }, geradoEm: "2026-12-04T15:00:00Z" });
  assert.equal(tabela(r, "tempo_registros").linhas.length, 6);
  assert.equal(tabela(r, "tempo_diario").linhas.at(-1)[0], HOJE);
  assert.equal(col(tabela(r, "tempo_diario"), "Estudo").reduce((a, b) => a + b, 0), 120); // sem os 40 do futuro
  assert.match(r.avisos[0], /1 registro de tempo com data depois de hoje/);
  assert.match(r.arquivos[0].texto, /Avisos desta exportação/);
});

test("LEIAME: singular e plural de linhas", () => {
  const txt = gerar().arquivos[0].texto;
  assert.match(txt, /leitura_livros\.csv — Livros \(1 linha\)/);
  assert.match(txt, /tempo_registros\.csv — Registros de tempo \(5 linhas\)/);
});


test("escopo: resumo por área com contagens e intervalos", () => {
  const r = montar({ tudo: { registros: [{ id: "x1", nome: "", categoria: "Estudo", data: "2026-11-01", minutos: 50 }], livros: [], sessoes: [] }, estudo: null, tarefas: null, pedal: { saidas: [
    { id: "p1", data: "2026-12-01", distancia: 30, duracao: 90 },
    { id: "p2", data: "2026-12-03", distancia: 20, duracao: 60 },
  ] } }, { hoje: HOJE, desde: null, areas: { tempo: true, leitura: false, estudo: false, tarefas: false, pedal: true }, geradoEm: "2026-12-04T15:00:00Z" });
  const md = r.arquivos[0].texto; // o LEIAME é o primeiro arquivo
  assert.match(md, /## Escopo desta exportação/);
  assert.match(md, /\*\*Tempo\*\*: 1 lançamento\(s\), de 2026-11-01 a 2026-11-01/);
  assert.match(md, /\*\*Pedal\*\*: 2 saída\(s\) de bike, de 2026-12-01 a 2026-12-03/);
});

test("CSV solto começa com BOM UTF-8; texto único continua limpo", () => {
  const r = gerar();
  const csvFile = r.arquivos.find((a) => a.nome.endsWith(".csv"));
  assert.equal(csvFile.texto.charCodeAt(0), 0xFEFF);
  assert.ok(r.tudoEmUm.includes(csvFile.texto.slice(1))); // sem BOM dentro do .md
});
