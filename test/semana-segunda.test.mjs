import assert from "node:assert/strict";
import { test } from "node:test";
import { dsem, inicioSemana, somaDias } from "../public/js/tempo/datas.js";
import { NOMES_SEM } from "../public/js/tempo/config.js";

test("rótulos da semana alinhados com dsem (Seg…Dom)", () => {
  assert.deepEqual(NOMES_SEM, ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]);
  assert.equal(NOMES_SEM[dsem("2026-12-06")], "Dom");
  assert.equal(NOMES_SEM[dsem("2026-11-30")], "Seg");
});


test("semana começa na segunda: posição de cada dia", () => {
  // 2026-11-30 é uma segunda-feira; 2026-12-06, o domingo seguinte (calendário real).
  assert.equal(dsem("2026-11-30"), 0);
  assert.equal(dsem("2026-12-01"), 1);
  assert.equal(dsem("2026-12-06"), 6);
  assert.equal(dsem("2026-12-07"), 0);
});

test("inicioSemana recua sempre até a segunda-feira da própria semana", () => {
  assert.equal(inicioSemana("2026-12-06"), "2026-11-30");
  assert.equal(inicioSemana("2026-12-07"), "2026-12-07");
  assert.equal(inicioSemana("2026-12-02"), "2026-11-30");
  const ini = inicioSemana("2026-12-06");
  for (let i = 0; i < 7; i++) {
    const d = somaDias(ini, i);
    assert.equal(inicioSemana(d), ini, `dia ${d} caiu fora da sua semana`);
  }
});

test("todo dia tem exatamente uma posição na semana (0=seg … 6=dom)", () => {
  const vistos = new Set();
  for (let i = 0; i < 7; i++) vistos.add(dsem(somaDias("2026-12-07", i)));
  assert.equal(vistos.size, 7, "faltam posições na semana");
  assert.ok(!vistos.has(-1));
});
