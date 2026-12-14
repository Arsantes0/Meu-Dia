// Testes do motor do Pulso (public/js/foco/pulso.js) — Marco A, Fase 3.
import assert from "node:assert/strict";
import { test } from "node:test";
import { somaDias } from "../public/js/lib/datas.js";
import { SINAIS, serieSinal, resumoSinal, metaSinal, pulsoSinais } from "../public/js/foco/pulso.js";

const HOJE = "2026-12-14"; // segunda-feira simulada (dados fechados até domingo 13/12)
const R14 = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"];

test("série de 14 dias: datas fechadas [hoje-14 .. hoje-1], zeros onde não há registro", () => {
  const dados = { tempo: { registros: [{ data: "2026-12-13", categoria: "Estudo", minutos: 60 }, { data: "2026-12-10", categoria: "Trabalho", minutos: 30 }, { data: "2026-12-09", categoria: "Tela", minutos: 90 }, { data: "2026-11-29", categoria: "Estudo", minutos: 12 }] } };
  const s = serieSinal(dados, HOJE, "foco", 14);
  assert.equal(s.length, 14);
  assert.equal(s[0], 0);                    // 2026-11-30: nada registrado
  assert.equal(s[13], 60);                  // 2026-12-13 (ontem): 60 min
  assert.equal(s[10], 30);                  // 2026-12-10
  assert.equal(s[9], 0);                    // 2026-12-09: categoria Tela NÃO conta
  assert.ok(!s.includes(12));               // 2026-11-29 está fora da janela
});

test("série por sinal: páginas, tarefas (última conclusão) e km do pedal", () => {
  const dados = {
    tempo: { sessoes: [{ data: "2026-12-13", paginas: 25 }, { data: "2026-12-12", paginas: 15 }, { data: "2026-12-01", paginas: 8 }] },
    tarefas: { tarefas: [{ id: "a", ultima: "2026-12-13" }, { id: "b", ultima: "2026-12-13" }, { id: "c", ultima: "2026-12-05" }, { id: "d", ultima: "2026-11-20" }] },
    pedal: { saidas: [{ data: "2026-12-13", distancia: 12.5 }, { data: "2026-12-08", distancia: 10 }] },
  };
  assert.equal(serieSinal(dados, HOJE, "paginas", 14)[13], 25);
  assert.equal(serieSinal(dados, HOJE, "paginas", 14)[12], 15);
  assert.equal(serieSinal(dados, HOJE, "tarefas", 14)[13], 2);   // duas últimas conclusões ontem
  assert.equal(serieSinal(dados, HOJE, "tarefas", 14)[5], 1);    // 2026-12-05: uma conclusão
  assert.equal(serieSinal(dados, HOJE, "pedal", 14)[13], 12.5);
  assert.equal(serieSinal(dados, HOJE, "pedal", 14)[8], 10);    // 2026-12-08
});

test("resumo semanal: totais, variação contra a semana anterior e ausência de base", () => {
  const dados = {
    tempo: { registros: [
      { data: "2026-12-13", categoria: "Estudo", minutos: 40 }, { data: "2026-12-12", categoria: "Estudo", minutos: 20 }, // semana: 60
      { data: "2026-12-06", categoria: "Estudo", minutos: 30 }, { data: "2026-12-05", categoria: "Estudo", minutos: 30 }, // anterior (até 12-06): +60
      { data: "2026-12-01", categoria: "Estudo", minutos: 10 },                                                          // anterior: total 70
    ] },
  };
  const r = resumoSinal(dados, HOJE, "foco");
  assert.equal(r.semana, 60);
  assert.equal(r.anterior, 70);
  assert.equal(r.delta, -14);                   // (60-70)/70 ≈ -14,3% → arredonda para -14
  // semana anterior zerada: sem base de comparação
  const z = resumoSinal({ tempo: { registros: [{ data: "2026-12-13", categoria: "X", minutos: 5 }] } }, HOJE, "foco");
  assert.equal(z.semana, 5);
  assert.equal(z.anterior, 0);
  assert.equal(z.delta, null);
});

test("virada de mês e de ano: as janelas continuam contínuas", () => {
  const hoje = "2026-01-03";
  const dados = {
    tempo: { registros: [
      { data: "2025-12-31", categoria: "Estudo", minutos: 45 }, // cai na semana
      { data: "2026-01-01", categoria: "Leitura", minutos: 30 }, // cai na semana
      { data: "2026-01-02", categoria: "Caminhada", minutos: 15 }, // cai na semana (= ontem)
      { data: "2025-12-22", categoria: "Estudo", minutos: 60 }, // cai na semana anterior
      { data: "2025-12-19", categoria: "Estudo", minutos: 999 }, // fora de tudo
    ] },
  };
  const s = serieSinal(dados, hoje, "foco", 14);
  assert.equal(s[13], 15);            // 2026-01-02
  assert.equal(s[12], 30);            // 2026-01-01
  assert.equal(s[11], 45);            // 2025-12-31
  assert.equal(s[0], 0);              // 2025-12-20 (fora)
  const r = resumoSinal(dados, hoje, "foco");
  assert.equal(r.semana, 90);         // 45 + 30 + 15
  assert.equal(r.anterior, 60);       // 2025-12-22..28
  assert.equal(r.delta, 50);          // (90-60)/60 = +50%
  for (const x of s) assert.ok(typeof x === "number");
});

test("metas derivadas: foco sem meta absoluta; leitura ×7; tarefas regra dos 70%; pedal próprio", () => {
  const dados = {
    tempo: { config: { leitura: { dia: 30 } }, sessoes: [] },
    tarefas: { tarefas: [
      { id: "x", status: "A fazer", venc: "2026-12-13" }, { id: "y", status: "A fazer", venc: HOJE }, { id: "z", status: "Feito", ultima: HOJE },
    ] },
    pedal: { meta: { semanaKm: 50 }, saidas: [{ data: "2026-12-13", distancia: 25 }] },
  };
  assert.equal(metaSinal(dados, HOJE, "foco"), null);
  const mp = metaSinal(dados, HOJE, "paginas");
  assert.equal(mp.alvo, 210);                       // 30/dia × 7
  assert.match(mp.label, /meta 30\/dia/);
  const mt = metaSinal(dados, HOJE, "tarefas");
  assert.equal(mt.alvo, 3);                         // ceil(3 × 70%)
  assert.equal(mt.label, "meta 70% (1/3 hoje)");
  assert.ok(Math.abs(mt.pct - 100 / 3) < 0.01);     // 1 feito de 3
  const md = metaSinal(dados, HOJE, "pedal");
  assert.equal(md.alvo, 50);
  assert.equal(md.pct, 50);                          // 25 de 50 km
  assert.equal(metaSinal({ tempo: {}, tarefas: { tarefas: [] }, pedal: {} }, HOJE, "paginas"), null);
});

test("pulsoSinais monta os 4 cartões na ordem canônica com todos os campos", () => {
  const dados = {
    tempo: { registros: [{ data: "2026-12-13", categoria: "Estudo", minutos: 60 }], sessoes: [{ data: "2026-12-13", paginas: 20 }] },
    tarefas: { tarefas: [{ id: "a", ultima: "2026-12-13", status: "Feito" }] },
    pedal: { saidas: [{ data: "2026-12-13, distância errada" }] }, // dado corrompido não estoura
  };
  const cart = pulsoSinais(dados, HOJE);
  assert.deepEqual(cart.map((c) => c.id), SINAIS.map((s) => s.id));
  const foco = cart.find((c) => c.id === "foco");
  assert.equal(foco.serie.length, 14);
  assert.equal(foco.semana, 60);
  assert.equal(foco.hoje, 60);                      // último ponto da série = ontem
  assert.equal(foco.delta, null);                   // sem semana anterior
  assert.equal(foco.meta, null);
  assert.equal(cart.find((c) => c.id === "paginas").semana, 20);
  assert.equal(cart.find((c) => c.id === "tarefas").semana, 1);
  assert.equal(cart.find((c) => c.id === "pedal").semana, 0); // saída malformada vira 0
  // dia sem nenhum registro: tudo neutro, sem crash
  const vazio = pulsoSinais({}, HOJE);
  assert.equal(vazio[0].semana, 0);
  assert.equal(vazio[0].delta, null);
  assert.equal(vazio[0].serie.every((v) => v === 0), true);
  assert.equal(vazio[0].hoje, 0);
});
