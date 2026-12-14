// Testes do cálculo puro da Faixa do Dia (public/js/foco/faixa.js) — Fase 5 · Projeto Foco.
import assert from "node:assert/strict";
import { test } from "node:test";
import { faixaDoDia, saudacaoParaHora, HORAS_ALVO, JANELA_INI, JANELA_FIM } from "../public/js/foco/faixa.js";

const zeros = () => Array(24).fill(0);

test("dia sem nenhum registro: 0%, nível vazio e mensagem convidativa", () => {
  const f = faixaDoDia({ horas: zeros(), agora: 10 });
  assert.equal(f.pct, 0);
  assert.equal(f.ativas, 0);
  assert.equal(f.total, HORAS_ALVO);
  assert.equal(f.nivel, "vazio");
  assert.match(f.texto, /primeiro passo/i);
});

test("dia parcial: conta apenas as horas ativas dentro da janela", () => {
  const h = zeros();
  h[8] = 1; h[9] = 2;           // duas horas com registro
  h[2] = 5; h[23] = 7;          // fora da janela — não contam
  const f = faixaDoDia({ horas: h, agora: 10 });
  assert.equal(f.ativas, 2);
  assert.equal(f.pct, Math.round((2 / 15) * 100));
  assert.equal(f.nivel, "comecando");
  assert.ok(!f.ativaSet.has(2) && !f.ativaSet.has(23));
});

test("dia cheio: todas as horas da janela preenchidas = 100%", () => {
  const h = zeros();
  for (let i = JANELA_INI; i < JANELA_FIM; i++) h[i] = 1;
  const f = faixaDoDia({ horas: h, agora: 21 });
  assert.equal(f.ativas, 15);
  assert.equal(f.pct, 100);
  assert.equal(f.nivel, "cheio");
  assert.equal(f.faltam, 0);
});

test("níveis intermediários: meio (>=50%) e quase (>=90%)", () => {
  const h7 = zeros(); for (let i = 8; i < 16; i++) h7[i] = 1;   // 8 de 15 ≈ 53%
  assert.equal(faixaDoDia({ horas: h7 }).nivel, "meio");
  const h14 = zeros(); for (let i = 7; i < 21; i++) h14[i] = 1; // 14 de 15 ≈ 93%
  assert.equal(faixaDoDia({ horas: h14 }).nivel, "quase");
});

test("entrada inválida não estoura: horas ausentes viram zero", () => {
  assert.doesNotThrow(() => faixaDoDia({}));
  assert.equal(faixaDoDia({}).pct, 0);
  assert.equal(faixaDoDia({ horas: null }).pct, 0);
  const h = Array(24).fill(0); h[8] = 1; h[9] = NaN; h[10] = 3; // NaN dentro da janela é ignorado
  assert.equal(faixaDoDia({ horas: h }).ativas, 2);
});

test("saudação por hora: madrugada, manhã, tarde e noite", () => {
  assert.equal(saudacaoParaHora(0), "Boa noite");
  assert.equal(saudacaoParaHora(4), "Boa noite");
  assert.equal(saudacaoParaHora(5), "Bom dia");
  assert.equal(saudacaoParaHora(11), "Bom dia");
  assert.equal(saudacaoParaHora(12), "Boa tarde");
  assert.equal(saudacaoParaHora(17), "Boa tarde");
  assert.equal(saudacaoParaHora(18), "Boa noite");
  assert.equal(saudacaoParaHora(23), "Boa noite");
});

test("janela exposta para a renderização: 7h às 22h, 15 horas-alvo", () => {
  assert.equal(JANELA_INI, 7);
  assert.equal(JANELA_FIM, 22);
  assert.equal(HORAS_ALVO, 15);
  const f = faixaDoDia({ horas: zeros() });
  assert.deepEqual(f.janela, [7, 22]);
});
