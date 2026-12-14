// Testes da Faixa Típica (public/js/foco/tipica.js) — Fase 11 · Projeto Foco.
import assert from "node:assert/strict";
import { test } from "node:test";
import { faixasTipicas, frasePosicao, MIN_SEMANAS_BASE } from "../public/js/foco/tipica.js";

const HOJE = "2026-12-14"; // segunda-feira → semana corrente começou hoje

/** Dados com N semanas fechadas contendo 100 min produtivos cada + registro de hoje opcional. */
function mk(semanasAtivas, hojeMin) {
  const quarta = ["2026-10-21", "2026-10-28", "2026-11-04", "2026-11-11", "2026-11-18", "2026-11-25", "2026-12-02", "2026-12-09"];
  const registros = [];
  for (let i = 0; i < semanasAtivas; i++)
    registros.push({ data: quarta[i], categoria: "Trabalho", minutos: 100 });
  if (hojeMin > 0) registros.push({ data: HOJE, categoria: "Trabalho", minutos: hojeMin });
  // ruído que NÃO deve contar (categoria Tela): ignorado pelo mapa do sinal "foco"
  registros.push({ data: "2026-10-21", categoria: "Tela", minutos: 500 });
  return { tempo: { registros }, estudo: { assuntos: [], sessoes: [] }, tarefas: { tarefas: [] }, pedal: { saidas: [] } };
}

test("ritmo uniforme + semana acima da faixa: posições e percentuais corretos", () => {
  const itens = faixasTipicas(mk(8, 160), HOJE);
  const foco = itens.find((i) => i.id === "foco");
  assert.equal(foco.semBase, false);
  assert.equal(foco.media, 100);
  assert.ok(Math.abs(foco.sd) < 1e-9);        // histórico uniforme → dispersão ~0
  assert.equal(foco.atual, 160);               // só o dia de hoje (semana corrente parcial)
  assert.equal(foco.posicao, "acima");
  assert.equal(foco.desvioPct, 60);            // +60% contra a média
  assert.match(frasePosicao(foco), /Acima da faixa \(\+60% vs média\)\./);
});

test("histórico uniforme com queda forte: marca 'abaixo' com honestidade", () => {
  const itens = faixasTipicas(mk(8, 0), HOJE);
  const foco = itens.find((i) => i.id === "foco");
  assert.equal(foco.atual, 0);
  assert.equal(foco.posicao, "abaixo");
  assert.equal(foco.desvioPct, -100);
});

test("igual à média cai na faixa (limites inclusivos)", () => {
  const itens = faixasTipicas(mk(8, 100), HOJE);
  const foco = itens.find((i) => i.id === "foco");
  assert.equal(foco.atual, 100);
  assert.equal(foco.posicao, "dentro");
  assert.match(frasePosicao(foco), /Na faixa \(0% vs média\)\./);
});

test("histórico curto diz que não há base em vez de desenhar faixa", () => {
  const itens = faixasTipicas(mk(2, 100), HOJE);   // apenas 2 semanas com atividade
  const foco = itens.find((i) => i.id === "foco");
  assert.equal(foco.semBase, true);
  assert.match(foco.motivo, /só 2 de 4 semanas-base com registro/);
  assert.match(frasePosicao(foco), /ainda não há base/i);
  assert.equal(MIN_SEMANAS_BASE, 4);
});

test("sinais sem nenhuma atividade ficam todos bloqueados para desenho", () => {
  const itens = faixasTipicas(mk(5, 100), HOJE);
  const outros = itens.filter((i) => i.id !== "foco");
  assert.equal(outros.every((i) => i.semBase && i.nSemana === 0), true);
  assert.ok(itens.find((i) => i.id === "foco").semBase === false);
});
