// Testes do Mapa do Ano (public/js/foco/mapa.js) — Fase 10 · Projeto Foco.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AREAS_MAPA, diasDoAno, limiaresIntensidade, nivelDia, rotuloValor, valorCurto, mapaAnual,
} from "../public/js/foco/mapa.js";

const HOJE = "2026-12-14";

test("diasDoAno cobre ano civil completo, inclusive bissexto", () => {
  const l2024 = diasDoAno(2024); // bissexto
  assert.equal(l2024.length, 366);
  assert.ok(l2024.includes("2024-02-29"));
  assert.equal(l2024[0], "2024-01-01");
  assert.equal(l2024.at(-1), "2024-12-31");
  const l2025 = diasDoAno(2025);
  assert.equal(l2025.length, 365);
  assert.ok(!l2025.includes("2025-02-29"));
});

test("limiares usam apenas dias com registro (quartis por posição)", () => {
  const dados = { tempo: { registros: [
    { data: "2026-01-01", categoria: "Trabalho", minutos: 10 },
    { data: "2026-01-02", categoria: "Trabalho", minutos: 20 },
    { data: "2026-01-03", categoria: "Trabalho", minutos: 30 },
    { data: "2026-01-04", categoria: "Trabalho", minutos: 40 },
  ] } };
  const lim = limiaresIntensidade(dados, "tempo");
  assert.equal(lim.p25, 10);
  assert.equal(lim.p50, 20);
  assert.equal(lim.p75, 30);
  assert.equal(lim.max, 40);
  assert.deepEqual(nivelDia(0, lim), 0);
  assert.equal(nivelDia(10, lim), 2);   // p25 → faixa 2
  assert.equal(nivelDia(20, lim), 3);   // p50 → faixa 3
  assert.equal(nivelDia(40, lim), 4);   // p75+ → faixa 4
  assert.equal(nivelDia(400, lim), 4);  // teto não estoura a escala
});

test("mapaAnual soma valores por dia e classifica intensidades", () => {
  const dados = {
    tempo: { registros: [
      { data: "2026-01-05", categoria: "Estudo", minutos: 30 },
      { data: "2026-01-06", categoria: "Trabalho", minutos: 60 },
      { data: "2026-06-15", categoria: "Trabalho", minutos: 45 },
      { data: "2026-06-15", categoria: "Tela", minutos: 90 }, // NÃO conta
      { data: "2026-08-01", categoria: "Tela", minutos: 10 }, // único Tela → não aparece ativo
    ] },
  };
  const m = mapaAnual(dados, HOJE, "tempo");
  assert.equal(m.ano, 2026);
  assert.equal(m.celulas.length, 365);
  assert.equal(m.ativos, 3);           // 05/01, 06/01, 15/06
  const cJun = m.celulas.find((c) => c.iso === "2026-06-15");
  assert.equal(cJun.valor, 45);        // só os 45 min produtivos
  assert.equal(cJun.nivel >= 3, true); // topo dos valores → faixa alta
  assert.ok(!m.celulas.some((c) => c.iso === "2026-08-01" && c.valor > 0));
  assert.equal(m.melhor.valor, 60);
  assert.equal(m.blanks.length >= 0 && m.blanks.length <= 6, true);
});

test("títulos acessíveis: valor + unidade sem depender de cor", () => {
  assert.equal(rotuloValor("tempo", 45), "45 min");
  assert.equal(rotuloValor("leitura", 20), "20 pág");
  assert.equal(rotuloValor("pedal", 8.25), "8,3 km");  // uma casa, vírgula brasileira
  assert.equal(rotuloValor("pedal", 12), "12 km");
  assert.equal(rotuloValor("tarefas", 3), "3 tarefa(s)");
  assert.equal(valorCurto(0), "");
  assert.equal(valorCurto(45), "45");
  assert.equal(valorCurto(8.25), "8,3");
  assert.equal(valorCurto(1500), "1,5k");              // comprimido extremo
  assert.ok(AREAS_MAPA.every((a) => a.id && a.nome && a.un && a.cor && a.desc));
});

test("dados vazios ou corrompidos: mosaico honesto, zero célula ativa", () => {
  const m = mapaAnual({}, HOJE, "tempo");
  assert.equal(m.ativos, 0);
  assert.equal(m.limite.max, 0);
  assert.equal(m.celulas.every((c) => c.nivel === 0), true);
  assert.doesNotThrow(() => mapaAnual(null, HOJE, "inexistente"));
});

test("Assistir e Tela não contam como tempo produtivo no mapa", () => {
  const dados = { tempo: { registros: [
    { data: "2026-03-02", categoria: "Estudo", minutos: 20 },
    { data: "2026-03-02", categoria: "Assistir", minutos: 50 },
    { data: "2026-03-03", categoria: "Assistir", minutos: 25 },
    { data: "2026-03-03", categoria: "Tela", minutos: 30 },
  ] } };
  const m = mapaAnual(dados, HOJE, "tempo");
  assert.equal(m.ativos, 1);
  assert.equal(m.celulas.find((c) => c.iso === "2026-03-02").valor, 20);
});
