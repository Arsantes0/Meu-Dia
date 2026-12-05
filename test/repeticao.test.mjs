import assert from "node:assert/strict";
import { test } from "node:test";
import { cicloDeRegra, lerRegra, normalizaRegra, primeiraData, proximaData, rotuloRegra } from "../public/js/lib/repeticao.js";

// 2026-12-05 = sábado; 2026-12-03 = quinta; 2026-11-30 = segunda
test("lerRegra", () => {
  assert.deepEqual(lerRegra("S1:4"), { n: 1, dias: [4] });
  assert.deepEqual(lerRegra("S2:4,1,1"), { n: 2, dias: [1, 4] });
  assert.equal(lerRegra("S0:1"), null); assert.equal(lerRegra("S1:7"), null); assert.equal(lerRegra("S9:1"), null); assert.equal(lerRegra("x"), null);
  assert.equal(normalizaRegra("S1:4,1"), "S1:1,4");
});
test("toda quinta", () => {
  assert.equal(proximaData("S1:4", "2026-12-03"), "2026-12-10");   // concluída na quinta
  assert.equal(proximaData("S1:4", "2026-11-30"), "2026-12-03");   // segunda -> quinta da mesma semana
  assert.equal(proximaData("S1:4", "2026-12-05"), "2026-12-10");   // atrasada (sábado) -> próxima quinta
});
test("segunda e quinta", () => {
  assert.equal(proximaData("S1:1,4", "2026-11-30"), "2026-12-03");
  assert.equal(proximaData("S1:1,4", "2026-12-03"), "2026-12-07");
  assert.equal(proximaData("S1:1,4", "2026-12-06"), "2026-12-07"); // domingo
});
test("a cada 2 semanas na segunda", () => {
  assert.equal(proximaData("S2:1", "2026-11-30"), "2026-12-14");
  assert.equal(proximaData("S2:1", "2026-12-02"), "2026-12-14");   // concluída na quarta (atrasada)
  assert.equal(proximaData("S2:1,4", "2026-11-30"), "2026-12-03"); // mesma semana primeiro
  assert.equal(proximaData("S2:1,4", "2026-12-03"), "2026-12-14");
});
test("todo dia e virada de ano", () => {
  assert.equal(proximaData("S1:0,1,2,3,4,5,6", "2026-12-31"), "2027-01-01");
  assert.equal(proximaData("S1:5", "2026-12-31"), "2027-01-01");   // quinta -> sexta
});
test("primeiraData inclui hoje", () => {
  assert.equal(primeiraData("S1:6", "2026-12-05"), "2026-12-05");
  assert.equal(primeiraData("S1:4", "2026-12-05"), "2026-12-10");
});
test("ciclo e rótulo", () => {
  assert.equal(cicloDeRegra("S1:4"), 7); assert.equal(cicloDeRegra("S2:1"), 14); assert.equal(cicloDeRegra("S1:1,4"), 4); assert.equal(cicloDeRegra("S1:0,1,2,3,4,5,6"), 1);
  assert.equal(rotuloRegra("S1:4"), "toda quinta"); assert.equal(rotuloRegra("S1:6"), "todo sábado");
  assert.equal(rotuloRegra("S1:1,4"), "toda seg e qui"); assert.equal(rotuloRegra("S2:1"), "a cada 2 semanas · seg");
  assert.equal(rotuloRegra("S1:0,1,2,3,4,5,6"), "todo dia"); assert.equal(rotuloRegra("S1:1,3,5"), "toda seg, qua e sex");
});
