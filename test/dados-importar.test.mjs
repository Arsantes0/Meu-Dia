// Testes da restauração/importação da página Dados (public/js/dados/importar.js):
// análise do arquivo enviado (JSON/CSV), BOM, deduplicação interna e ramo do Pedal.
import assert from "node:assert/strict";
import test from "node:test";
import { analisar } from "../public/js/dados/importar.js";

test("analisar: JSON completo reconhece saídas de pedal", () => {
  const p = analisar(JSON.stringify({ tabelas: { pedal_saidas: [
    { data: "2026-12-01", distancia_km: 30, duracao_min: 90, fc_media_bpm: 145, bicicleta: "Estrada" },
    { data: "2026-12-03", distancia_km: 20, duracao_min: 60 },
  ] } }));
  assert.equal(p.registramentos.pedal.length, 2);
  assert.equal(p.registramentos.pedal[0].data, "2026-12-01");
  assert.equal(p.registramentos.pedal[0].distancia, 30);
  assert.equal(p.registramentos.pedal[0].fc, 145); // coluna exportada mapeada para o campo da API
  assert.equal(p.registramentos.pedal[0].bike, "Estrada");
});

test("analisar: duplicatas internas são eliminadas com aviso", () => {
  const p = analisar(JSON.stringify({ tabelas: { pedal_saidas: [
    { data: "2026-12-01", distancia_km: 30, duracao_min: 90 },
    { data: "2026-12-01", distancia_km: 30, duracao_min: 90 },
  ] } }));
  assert.equal(p.registramentos.pedal.length, 1);
  assert.match(p.avisos.join("\n"), /duplicada dentro do próprio arquivo/);
});

test("analisar: CSV de pedal com BOM é interpretado corretamente", () => {
  const csv = "\uFEFFdata,dia_semana,distancia_km,duracao_min\n2026-12-01,segunda-feira,25,80\n";
  const p = analisar(csv);
  assert.equal(p.registramentos.pedal.length, 1);
  assert.equal(p.registramentos.pedal[0].data, "2026-12-01");
  assert.equal(p.registramentos.pedal[0].distancia, 25);
});

test("analisar: linhas com data inválida são ignoradas", () => {
  const p = analisar(JSON.stringify({ tabelas: { pedal_saidas: [
    { data: "01/12/2026", distancia_km: 30 },
    { data: "2026-12-02", distancia_km: 20 },
  ] } }));
  assert.equal(p.registramentos.pedal.length, 1);
  assert.equal(p.registramentos.pedal[0].data, "2026-12-02");
});
