import assert from "node:assert/strict";
import { test } from "node:test";
import { humanizaErro, MSG_SERVIDOR, MSG_DEMORA } from "../public/js/lib/erro-humano.js";
import { estadoRegressiva, textoTempo, legendaTempo, alvoMs, mmss } from "../public/js/lib/regressiva.js";
import { devidos, gerarIcs, normaliza, horaValida, LEMBRETES_PADRAO } from "../public/js/lembretes/core.js";

test("erros: mensagens técnicas viram frases calmas; as humanas ficam", () => {
  assert.equal(humanizaErro(500, "validation_error: body.properties.Data should be defined"), MSG_SERVIDOR);
  assert.equal(humanizaErro(500, "O Notion demorou demais para responder"), MSG_DEMORA);
  assert.equal(humanizaErro(502, ""), MSG_SERVIDOR);
  assert.equal(humanizaErro(400, "Meta inválida"), "Meta inválida");
  assert.equal(humanizaErro(404, "Registro não encontrado"), "Registro não encontrado");
  assert.equal(humanizaErro(401, "Senha incorreta"), "Senha incorreta");
  assert.match(humanizaErro(400, '{"object":"error"}'), /Confira/);
  assert.match(humanizaErro(429, "Muitas tentativas. Aguarde 10 minutos."), /Aguarde 10/);
  assert.ok(!/notion|\{|undefined/i.test(humanizaErro(418, "TypeError: undefined is not a function")));
});

test("regressiva: restante, faixa que encolhe e depois do fim", () => {
  assert.deepEqual(estadoRegressiva(0, 5000), { regressivo: false });
  const a = alvoMs(25);
  assert.equal(a, 1500000);
  assert.equal(estadoRegressiva(a, 0).pct, 100);
  assert.equal(estadoRegressiva(a, a / 2).pct, 50);
  assert.equal(textoTempo(a, 60000), "24:00");
  assert.equal(textoTempo(0, 61000), "01:01");
  assert.equal(estadoRegressiva(a, a + 1000).acabou, true);
  assert.equal(textoTempo(a, a + 125000), "+02:05");
  assert.match(legendaTempo(a, a + 1), /terminou/);
  assert.equal(legendaTempo(0, 1), "");
  assert.equal(mmss(3661000), "01:01:01");
});

// 2026-12-05 = sábado
const L = (o) => ({ id: "x", ativo: true, hora: "09:00", texto: "t", dias: "todos", url: "/tarefas", ...o });
test("lembretes: quando está devido", () => {
  const sab10 = new Date(2026, 11, 5, 10, 0);
  assert.equal(devidos([L({})], new Date(2026, 11, 5, 8, 59), {}).length, 0);
  assert.equal(devidos([L({})], new Date(2026, 11, 5, 9, 0), {}).length, 1);
  assert.equal(devidos([L({})], sab10, {})[0].atrasoMin, 60);
  assert.equal(devidos([L({})], sab10, { x: "2026-12-05" }).length, 0);          // já avisou hoje
  assert.equal(devidos([L({})], sab10, { x: "2026-12-04" }).length, 1);          // avisou ontem
  assert.equal(devidos([L({ dias: "semana" })], sab10, {}).length, 0);           // sábado fora de seg–sex
  assert.equal(devidos([L({ ativo: false })], sab10, {}).length, 0);
});
test("lembretes: normaliza dados ruins", () => {
  assert.deepEqual(normaliza("lixo").map((l) => l.id), LEMBRETES_PADRAO.map((l) => l.id));
  const n = normaliza([{ id: "a b", hora: "25:00", texto: 5, url: "http://x", dias: "?" }, null]);
  assert.equal(n.length, 1); assert.equal(n[0].hora, "09:00"); assert.equal(n[0].texto, ""); assert.equal(n[0].url, "/tarefas"); assert.equal(n[0].dias, "todos"); assert.equal(n[0].ativo, false);
  assert.ok(horaValida("23:59") && !horaValida("24:00") && !horaValida("9:00"));
});
test("lembretes: arquivo .ics", () => {
  const ics = gerarIcs([L({ texto: "Ver o dia, com calma; ok" }), L({ id: "y", dias: "semana", hora: "21:30" }), L({ id: "z", ativo: false })], new Date(2026, 11, 5, 12, 0));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.match(ics, /DTSTART:20261205T090000\r\n/);               // diário começa hoje
  assert.match(ics, /DTSTART:20261207T213000\r\n/);               // seg–sex: sábado pula para segunda
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR/);
  assert.match(ics, /SUMMARY:Ver o dia\\, com calma\\; ok/);
  assert.match(ics, /BEGIN:VALARM\r\nACTION:DISPLAY[\s\S]*TRIGGER:PT0M/);
  for (const linha of ics.split("\r\n")) assert.ok(new TextEncoder().encode(linha).length <= 75, linha);
  const longo = gerarIcs([L({ texto: "ção".repeat(25) })], new Date(2026, 11, 5));
  assert.ok(longo.includes("\r\n ")); // linha longa foi dobrada
  assert.ok(longo.replace(/\r\n /g, "").includes("ção".repeat(25)));
});
