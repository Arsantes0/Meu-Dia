// Testes do motor de análise da página Foco (public/js/foco/analise.js).
import assert from "node:assert/strict";
import test from "node:test";
import { analisar, seriesSemanais, prioridadeFoco, sequenciasExtras } from "../public/js/foco/analise.js";

const HOJE = "2026-12-12"; // sábado → semana corrente começou em 07/12 (segunda)

const base = {
  tempo: {
    registros: [
      { data: "2026-12-02", categoria: "Estudo", minutos: 60 },
      { data: "2026-12-09", categoria: "Tela", minutos: 90 }, // não conta
      { data: "2026-12-08", categoria: "Trabalho", minutos: 30 },
      { data: "2026-12-09", categoria: "Trabalho", minutos: 30 },
      { data: "2026-12-10", categoria: "Trabalho", minutos: 30 },
      { data: "2026-12-11", categoria: "Trabalho", minutos: 30 }
    ],
    sessoes: [
      { id: "s1", livro: "L1", data: "2026-11-30", paginas: 20, minutos: 45 },
      { id: "s2", livro: "L1", data: "2026-12-08", paginas: 25, minutos: 60 }
    ],
    livros: [{ id: "L1", titulo: "Dom Casmurro", status: "Lendo" }],
    config: { metas: { Estudo: 60 } }
  },
  estudo: {
    assuntos: [
      { titulo: "Álgebra Linear", prox: "2026-12-12" },
      { nome: "História", prox: "2026-12-10" }
    ],
    sessoes: [
      { data: "2026-12-03", minutos: 30, materia: "Álgebra" },
      { data: "2026-12-09", minutos: 45, materia: "História" }
    ]
  },
  tarefas: {
    tarefas: [
      { nome: "Enviar relatório", status: "A fazer", venc: "2026-12-10" },
      { nome: "Revisar contrato", status: "Feito", ultima: "2026-12-11" },
      { nome: "Regar plantas", status: "A fazer", repete: "semanal", ultima: "2026-11-25" }
    ]
  },
  pedal: { saidas: [{ data: "2026-12-01", distancia: 25, duracao: 70 }] }
};

test("analisar monta pendências unificadas com nomes reais das fontes", () => {
  const R = analisar(base, HOJE);
  assert.equal(R.pendencias.tarefas[0].nome, "Enviar relatório");
  assert.match(R.pendencias.tarefas[0].det, /vencida desde 10\/12/);
  const nomes = R.pendencias.revisoes.map((x) => x.nome).sort();
  assert.deepEqual(nomes, ["História", "Álgebra Linear"]);
  assert.equal(R.pendencias.rotinas[0].nome, "Regar plantas");
  assert.match(R.pendencias.rotinas[0].det, /há 17 dias/);
  assert.equal(R.pendencias.total, 4); // 1 tarefa + 2 revisões + 1 rotina
});

test("pendências incluem livro parado há 14+ dias sem sessão", () => {
  const R = analisar({
    tempo: {
      registros: [],
      sessoes: [{ id: "sx", livro: "L1", data: "2026-11-20", paginas: 10 }],
      livros: [{ id: "L1", titulo: "Grande Sertão", status: "Lendo" }],
      config: {}
    },
    estudo: { assuntos: [], sessoes: [] },
    tarefas: { tarefas: [] },
    pedal: { saidas: [] }
  }, HOJE);
  assert.equal(R.pendencias.total, 1);
  assert.equal(R.pendencias.livros[0].nome, "Grande Sertão");
  assert.match(R.pendencias.livros[0].det, /sem registro há 21 dias/);
});

test("série semanal usa semanas seg–dom fechadas (exclui a corrente)", () => {
  const R = analisar(base, HOJE);
  assert.equal(R.serieSemanal.rotulos.length, 8);
  assert.equal(R.serieSemanal.rotulos.at(-1), "30/11"); // última semana FECHADA
  assert.equal(R.serieSemanal.tempo.at(-1), 60);        // só o registro não-Tela
  assert.equal(R.serieSemanal.leitura.at(-1), 20);      // sessão de 30/11
  assert.equal(R.serieSemanal.estudo.at(-1), 90); // 60 do Tempo (02/12) + 30 de sessão (03/12)
  assert.equal(R.serieSemanal.pedal.at(-1), 25);
  assert.equal(R.serieSemanal.tempo.at(-2), 0);         // semana anterior vazia
});

test("deltas semana × semana aparecem nas métricas", () => {
  const R = analisar(base, HOJE);
  // leitura: 25 pág na janela atual contra 20 na anterior → +25%
  assert.equal(R.metricas.leitura.deltaPag, 25);
  // meta semanal espelhada do estudo: 60 min/dia × 7
  assert.equal(R.metricas.estudo.metaSemanaMin, 420);
});

test("prioridade nº 1 é a fila de revisões quando existe", () => {
  const p = prioridadeFoco({
    estudo: { pend: 2 }, tarefas: { atrasadas: 1, rotinaTotal: 0 }, pedal: {}, leitura: {}, tempo: {}
  });
  assert.equal(p.cta, "Ir ao Estudo");
  assert.match(p.texto, /2 revisão\(ões\)/);
});

test("próximos passos trazem ações concretas com rota de destino", () => {
  const R = analisar(base, HOJE);
  const comRota = [...R.focoDia, ...R.focoSemana, ...R.focoMes].filter((x) => x && typeof x === "object");
  assert.ok(comRota.length >= 3, "deve haver vários itens com rota");
  for (const it of comRota) {
    assert.ok(typeof it.t === "string" && it.t.length > 0);
    assert.ok(typeof it.href === "string" && it.href.startsWith("/"));
  }
  assert.ok(R.focoDia.some((x) => typeof x === "object" && /Dom Casmurro/.test(x.t)), "cita o livro em leitura");
});

test("sequências extras calculam recorde e última ocorrência", () => {
  const ex = sequenciasExtras(base, HOJE);
  assert.equal(ex.tempo.melhor, 4);             // 08..11/12 seguidos
  assert.equal(ex.tempo.ultimo, "2026-12-11");
  assert.equal(ex.pedal.ultimo, "2026-12-01");
});

test("Estudo no Foco é medido em minutos, inclui hoje e o que foi lançado no Tempo", () => {
  const dados = {
    tempo: { registros: [{ data: "2026-12-12", categoria: "Estudo", minutos: 40 }, { data: "2026-12-09", categoria: "Estudo", minutos: 30 }], sessoes: [], livros: [], config: { metas: { Estudo: 60 } } },
    estudo: { assuntos: [], sessoes: [{ data: "2026-12-09", minutos: 50 }, { data: "2026-12-12", minutos: 25 }] },
    tarefas: { tarefas: [] }, pedal: { saidas: [] },
  };
  const r = analisar(dados, HOJE);
  const e = r.metricas.estudo;
  assert.equal(e.minHoje, 65);          // hoje: sessão (25) + Tempo (40)
  assert.equal(e.minSemana, 145);       // 09/12: 50 + 30, mais os 65 de hoje
  assert.equal(r.visuais.estudo.minHoje, 65);
  assert.equal(r.visuais.estudo.minSemana, 145);
});

test("sessão espelhada no Tempo conta uma vez só", () => {
  const r = analisar({
    tempo: { registros: [{ data: "2026-12-12", categoria: "Estudo", minutos: 25 }] },
    estudo: { assuntos: [], sessoes: [{ data: "2026-12-12", minutos: 25, espelhada: true }] },
  }, HOJE);
  assert.equal(r.metricas.estudo.minHoje, 25);
});

test("Meu dia: tarefa já executada hoje não conta entre os itens pendentes", () => {
  const f = (nome, ultima, extra = {}) => ({ nome, status: "A fazer", meuDia: HOJE, ultima, ...extra });
  // 5 itens no Meu dia, sendo 1 rotina recém-concluída hoje -> devem sobrar 4 pendentes
  const cincoComUmaFeita = [
    f("Rotina feita hoje", "2026-12-12", { repete: "diaria", venc: "2026-12-13" }),
    f("Item 2"), f("Item 3"), f("Item 4"), f("Item 5"),
  ];
  const r1 = analisar({ ...base, tarefas: { tarefas: cincoComUmaFeita } }, HOJE);
  const msgs1 = r1.atencao.filter((s) => s.includes("itens ainda pendentes no Meu dia"));
  assert.equal(msgs1.length, 1);
  assert.match(msgs1[0], /^4 itens/); // descontou a executada hoje (sem o fix viraria "5 itens")

  // todas executadas hoje -> nenhuma mensagem de pendência no Meu dia
  const todasFeitas = [
    f("R1", "2026-12-12", { ciclo: 1, venc: "2026-12-13" }),
    f("R2", "2026-12-12", { ciclo: 1, venc: "2026-12-13" }),
    f("R3", "2026-12-12", { ciclo: 1, venc: "2026-12-13" }),
    f("R4", "2026-12-12", { ciclo: 1, venc: "2026-12-13" }),
    f("R5", "2026-12-12", { ciclo: 1, venc: "2026-12-13" }),
  ];
  const r2 = analisar({ ...base, tarefas: { tarefas: todasFeitas } }, HOJE);
  assert.equal(r2.atencao.some((s) => s.includes("itens ainda pendentes no Meu dia")), false);
});

test("sequência de Estudo une dias do Tempo e sessões", () => {
  const dados = {
    tempo: { registros: [{ data: "2026-12-10", categoria: "Estudo", minutos: 30 }, { data: "2026-12-12", categoria: "Estudo", minutos: 30 }] },
    estudo: { assuntos: [], sessoes: [{ data: "2026-12-11", minutos: 25 }] },
  };
  assert.equal(sequenciasExtras(dados, HOJE).estudo.melhor, 3);
  assert.equal(sequenciasExtras(dados, HOJE).estudo.ultimo, "2026-12-12");
  assert.equal(analisar(dados, HOJE).sequencias.estudo, 3);
});
