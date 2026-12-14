// Testes da regra de folga (public/js/foco/cadencia.js) — Fase 9 · Projeto Foco.
// Regra aprovada pelo dono (opção A): até 1 falta a cada 7 dias corridos; 2ª falta na mesma
// janela encerra a corrente. Mesma proporção aplicada ao Pedal em semanas (1 a cada 7 semanas).
import assert from "node:assert/strict";
import { test } from "node:test";
import { corridaComFolga, corridaSemanalComFolga, FOLGA_PADRAO } from "../public/js/foco/cadencia.js";

const HOJE = "2026-12-14"; // segunda-feira
const d = (dd) => "2026-12-" + String(dd).padStart(2, "0");

test("sem faltas: os 7 dias da última semana formam a corrida limpa", () => {
  const datas = [8, 9, 10, 11, 12, 13, 14].map(d);
  const r = corridaComFolga({ datas, hoje: HOJE, limiteDias: 30 });
  assert.equal(r.corr, 7);
  assert.equal(r.best, 7);
  assert.equal(r.ult, d(14));
});

test("uma única folga dentro de 7 dias NÃO encerra a sequência", () => {
  // Dias 1..14 exceto o dia 5 (sábado): só uma falta em toda a série.
  const datas = [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(d);
  const r = corridaComFolga({ datas, hoje: HOJE, limiteDias: 30 });
  assert.equal(r.corr, 13);          // todos os dias ativos continuam somados
  assert.equal(r.best, 13);
  assert.ok(r.corr > 7);              // prova de que a folga não zerou a corrente
});

test("a 2ª falta na mesma janela de 7 dias encerra a corrente naquele ponto", () => {
  // Dias 1..14 exceto 5 e 10: falta dupla cai na mesma janela (4..10).
  const datas = [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14].map(d);
  const r = corridaComFolga({ datas, hoje: HOJE, limiteDias: 30 });
  assert.equal(r.corr, 4);            // recontagem após a quebra: dias 11..14
  assert.equal(r.best, 8);            // melhor trecho: dias 1..9 (8 ativos antes da quebra)
});

test("faltas isoladas em semanas diferentes são toleradas", () => {
  // Falta no dia 3 e no dia 11 (distância de 8 dias ⇒ janelas de 7 disjuntas).
  const datas = [1, 2, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14].map(d);
  const r = corridaComFolga({ datas, hoje: HOJE, limiteDias: 30 });
  assert.equal(r.corr, 12);           // todas as faltas foram apenas toleradas
  assert.equal(r.best, 12);
});

test("hoje ainda sem registro NÃO derruba a corrida (dia em aberto)", () => {
  const datas = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(d); // tudo ativo até ontem
  const r = corridaComFolga({ datas, hoje: HOJE, limiteDias: 30 });
  assert.equal(r.corr, 13);           // segue vivo aguardando o dia de hoje
  assert.equal(r.ult, d(13));         // última atividade registrada foi ontem
});

test("antes da primeira atividade e depois de uma quebra, faltas não contam", () => {
  // Semana inicial solta (dias 1..3) precedida de vazio absoluto + nova corrida interrompida:
  const datas = [1, 2, 3, 10, 11, 12, 13, 14].map(d); // pausa longa entre 3 e 10
  const r = corridaComFolga({ datas, hoje: HOJE, limiteDias: 60 });
  assert.equal(r.corr, 5);            // contagem recomeça limpa na segunda arrancada
  assert.equal(r.best, 5);
});

test("entrada corrompida nunca estoura e gera zero silencioso", () => {
  assert.deepEqual(corridaComFolga({}), { corr: 0, best: 0, ult: null });
  assert.deepEqual(corridaSemanalComFolga({}), { corr: 0, best: 0, ult: null });
  assert.equal(corridaComFolga({ datas: ["banana", "", null], hoje: HOJE }).corr, 0);
  assert.equal(corridaComFolga({ datas: [], hoje: HOJE }).corr, 0);
  assert.equal(FOLGA_PADRAO.faltasMax, 1);
  assert.equal(FOLGA_PADRAO.janelaDias, 7);
});

// ---------- Pedal (semanas seg–dom, mesma proporção 1:7) ----------
test("pedal: semanas seguidas com saída compõem a corrente semanal", () => {
  // 13 semanas examinadas (k=-12..0); todas com saída, uma delas pulada (k=-8 → tolerada).
  const datas = [];
  for (let k = -12; k <= 0; k++) {
    if (k === -8) continue;                       // semana sem saída (folga)
    const base = new Date(HOJE + "T00:00:00Z");
    base.setUTCDate(base.getUTCDate() + k * 7);   // desloca de 14/12 para trás/após em semanas exatas
    datas.push(base.toISOString().slice(0, 10));  // uma saída em alguma segunda de cada semana
  }
  const r = corridaSemanalComFolga({ datas, hoje: HOJE, limiteSemanas: 12 });
  assert.equal(r.corr, 12); // 12 semanas ativas, folga tolerada sem zerar
  assert.equal(r.best, 12);
});

test("pedal: duas semanas vazias próximas encerram a corrente", () => {
  // Vazios nas semanas k=-8 e k=-4 (a menos de 7 semanas um do outro → ruptura).
  const datas = [];
  for (let k = -12; k <= 0; k++) {
    if (k === -8 || k === -4) continue;
    const base = new Date(HOJE + "T00:00:00Z");
    base.setUTCDate(base.getUTCDate() + k * 7);
    datas.push(base.toISOString().slice(0, 10));
  }
  const r = corridaSemanalComFolga({ datas, hoje: HOJE, limiteSemanas: 12 });
  assert.equal(r.corr, 4);  // reconta após a ruptura: k=-3..0
  assert.equal(r.best, 7);  // melhor trecho anterior à ruptura
});
