// Testes do Arquivo e exportação (public/js/foco/arquivo.js) — Fase 14 · Projeto Foco.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mesesJanela, linhaDoTempo, marcosPessoais, montarMarkdown } from "../public/js/foco/arquivo.js";

const HOJE = "2026-12-14";

test("mesesJanela cobre exatamente 12 meses terminando no mês corrente", () => {
  const ms = mesesJanela(HOJE);
  assert.equal(ms.length, 12);
  assert.equal(ms[0], "2026-01");                          // 12 meses contados até dez/26
  assert.equal(ms[11], "2026-12");
  assert.equal(new Set(ms).size, 12);                      // sem duplicatas
  // virada de ano: 12 meses até jan/2026 começam em fev/2025
  const cruzando = mesesJanela("2026-01-10");
  assert.equal(cruzando[0], "2025-02");
  assert.equal(cruzando[11], "2026-01");
});

test("linhaDoTempo agrega os mesmos totais exibidos pelas áreas", () => {
  const dados = {
    tempo: {
      registros: [
        { data: "2026-01-15", categoria: "Trabalho", minutos: 120 },
        { data: "2026-01-20", categoria: "Tela", minutos: 990 },     // NÃO conta
        { data: "2026-02-10", categoria: "Estudo", minutos: 60 },
      ],
      sessoes: [{ data: "2026-03-10", paginas: 30, livro: "L1" }],
      livros: [], config: {},
    },
    estudo: { assuntos: [], sessoes: [{ data: "2026-06-05", minutos: 90 }] },
    tarefas: { tarefas: [{ nome: "ok", status: "Feito", ultima: "2026-10-05" }] },
    pedal: { saidas: [{ data: "2026-08-20", distancia: 50, duracao: 120 }] },
  };
  const tl = linhaDoTempo(dados, HOJE);
  assert.equal(tl.length, 12);
  assert.equal(tl[0].mes, "2026-12");                      // mais recente primeiro
  assert.equal(tl[tl.length - 1].mes, "2026-01");          // e o mais antigo no fim
  const jan = tl.find((m) => m.mes === "2026-01");
  assert.equal(jan.minTempo, 120);                          // Telas ignoradas
  const mar = tl.find((m) => m.mes === "2026-03");
  assert.equal(mar.paginas, 30);
  const jun = tl.find((m) => m.mes === "2026-06");
  assert.equal(jun.minEstudo, 90);
  const ago = tl.find((m) => m.mes === "2026-08");
  assert.equal(ago.km, 50);
  const out = tl.find((m) => m.mes === "2026-10");
  assert.equal(out.tarefas, undefined);                  // tarefas fora da memória
  const ativoCount = (m) => [m.minTempo, m.paginas, m.minEstudo, m.km].filter((v) => v > 0).length;
  const comAtividade = tl.filter((m) => m.ativo);
  assert.equal(comAtividade.length, 5);                     // jan, fev (conta Estudo), mar, jun, ago
  const destaque = tl.find((m) => m.destaque);
  assert.ok(ativoCount(destaque) >= 1);                     // o destaque é um dos meses ativos
});

test("marcos pessoais: recordes anuais, primeiros registros e totais do ano", () => {
  const dados = {
    tempo: {
      registros: [
        { data: "2026-11-01", categoria: "Trabalho", minutos: 30 },
        { data: "2026-11-02", categoria: "Trabalho", minutos: 30 },
        { data: "2026-11-03", categoria: "Trabalho", minutos: 30 },   // corrente de 3 dias
      ],
      sessoes: [{ data: "2026-05-04", paginas: 25 }],
      livros: [], config: {},
    },
    estudo: { assuntos: [], sessoes: [{ data: "2026-09-09", minutos: 45 }] },
    tarefas: { tarefas: [{ nome: "x", status: "Feito", ultima: "2026-07-07" }, { nome: "y", status: "Feito", ultima: "2025-12-01" }] },
    pedal: { saidas: [{ data: "2026-04-04", distancia: 12.5 }] },
  };
  const mk = marcosPessoais(dados, HOJE);
  const titulos = mk.map((m) => m.titulo);
  assert.ok(titulos.includes("Maior sequência do ano (Tempo)"));
  const tseq = mk.find((m) => m.titulo === "Maior sequência do ano (Tempo)");
  assert.equal(tseq.valor, 3);
  assert.ok(titulos.includes("Primeira sessão de leitura"));
  assert.ok(!titulos.includes("Total do ano (Tarefas)"));
  const km = mk.find((m) => m.titulo === "Total do ano (Pedal)");
  assert.equal(km.valor, 12.5);
});

test("dados vazios: nenhum marco inventado", () => {
  const mk = marcosPessoais({}, HOJE);
  assert.deepEqual(mk, []);
  const tl = linhaDoTempo({}, HOJE);
  assert.equal(tl.every((m) => !m.ativo && !m.destaque), true);
});

test("bissexto: 29/02 entra no mês certo sem quebrar nada", () => {
  const dados = {
    tempo: { registros: [{ data: "2028-02-29", categoria: "Estudo", minutos: 60 }], sessoes: [], livros: [], config: {} },
    estudo: { assuntos: [], sessoes: [] }, tarefas: { tarefas: [] }, pedal: { saidas: [] },
  };
  const tl = linhaDoTempo(dados, "2028-03-01");
  const fev = tl.find((m) => m.mes === "2028-02");
  assert.equal(fev.minTempo, 60);
});

test("markdown exportado confere com a tela (números-chave presentes)", () => {
  const dados = {
    tempo: { registros: [{ data: "2026-01-15", categoria: "Trabalho", minutos: 120 }], sessoes: [{ data: "2026-03-10", paginas: 30 }], livros: [], config: {} },
    estudo: { assuntos: [], sessoes: [{ data: "2026-06-05", minutos: 90 }] },
    tarefas: { tarefas: [{ nome: "ok", status: "Feito", ultima: "2026-10-05" }] },
    pedal: { saidas: [{ data: "2026-08-20", distancia: 50 }] },
  };
  const md = montarMarkdown(dados, HOJE);
  assert.match(md, /# Meu Dia — Memória dos últimos 12 meses/);
  assert.match(md, /\| jan\/26 \| 120 min \|/);
  assert.match(md, /\| mar\/26 \| \d+ min \| 30 pág \|/);
  assert.match(md, /Gerado em 14\/12\/2026/);
  assert.match(md, /## Marcos pessoais/);
  // mesmo dado, mesma escrita: o valor 120 aparece igual à linha do tempo mostrada na página
  assert.equal((md.match(/120 min/g) || []).length >= 1, true);
});

test("estudo soma Tempo e sessões, sem duplicar a sessão espelhada", () => {
  const dados = {
    tempo: { registros: [{ data: "2026-06-05", categoria: "Estudo", minutos: 100 }] },
    estudo: { sessoes: [
      { data: "2026-06-05", minutos: 40, espelhada: true },  // já está nos 100 do Tempo
      { data: "2026-06-30", minutos: 25 },
    ] },
  };
  assert.equal(linhaDoTempo(dados, HOJE).find((m) => m.mes === "2026-06").minEstudo, 125);
  assert.equal(marcosPessoais(dados, HOJE).find((m) => m.titulo === "Total do ano (Estudo)").valor, 125);
});
