import { test } from "node:test";
import assert from "node:assert/strict";
import { registrosDePedal } from "../src/rotas/pedal.js";
import { compactar, expandir, fundir } from "../public/js/lib/uso-merge.js";
import { PD } from "../src/colunas.js";

const saida = (data, min) => ({ id: data + min, properties: { [PD.data]: { date: { start: data } }, [PD.dur]: { number: min }, [PD.dist]: { number: 10 } } });
const manual = (data, minutos) => ({ categoria: "Atividade física", data, minutos });
const total = (data, pedal, manuais) => [...manuais, ...registrosDePedal(pedal, null, manuais)].filter((r) => r.data === data).reduce((t, r) => t + r.minutos, 0);

test("pedal: dia antigo lançado nas duas páginas não conta em dobro", () => {
  assert.equal(total("2026-12-10", [saida("2026-12-10", 60)], [manual("2026-12-10", 60)]), 60);
  assert.equal(total("2026-12-10", [saida("2026-12-10", 60)], [manual("2026-12-10", 90)]), 90);
  assert.equal(total("2026-12-10", [saida("2026-12-10", 60), saida("2026-12-10", 30)], [manual("2026-12-10", 70)]), 90);
  assert.equal(total("2026-12-10", [saida("2026-12-10", 60)], []), 60);
});

test("pedal: a partir do corte, soma com o lançado à mão", () => {
  assert.equal(total("2026-12-18", [saida("2026-12-18", 60)], [manual("2026-12-18", 30)]), 90);
});

test("registro por hora: fusão une os aparelhos, sem apagar nem duplicar", () => {
  const celular = compactar({ "2026-12-17": { pri: "2026-12-17T12:00:00.000Z", ult: "2026-12-17T12:05:00.000Z", n: 2, hr: { 9: 2 } } });
  const pc = compactar({ "2026-12-17": { pri: "2026-12-17T17:00:00.000Z", ult: "2026-12-17T17:00:00.000Z", n: 1, hr: { 14: 1 } } });
  const junto = fundir(celular, pc);
  assert.deepEqual(fundir(junto, celular), junto);
  const dia = expandir("2026-12-17", junto["2026-12-17"]);
  assert.deepEqual(dia.hr, { 9: 2, 14: 1 });
  assert.equal(dia.n, 3);
  assert.equal(dia.pri, "2026-12-17T12:00:00.000Z");
});
