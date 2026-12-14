// Testes do Check-in noturno (public/js/foco/checkin.js) — Fase 12 · Projeto Foco.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NIVEIS, ROTULOS_NIVEL, MAX_NOTA, normalizarRegistro, rotuloNivel, resumoRegistro, registrosValidos, criarCheckin,
} from "../public/js/foco/checkin.js";

test("normalização: aceita níveis 1..5 e nota; rejeita lixo e vazios", () => {
  assert.deepEqual(normalizarRegistro({ e: 4, c: 3, nota: "Dia bom" }), { e: 4, c: 3, nota: "Dia bom" });
  assert.deepEqual(normalizarRegistro({ e: 2 }), { e: 2 });
  assert.deepEqual(normalizarRegistro({ c: 1, nota: "ok" }), { c: 1, nota: "ok" });
  assert.equal(normalizarRegistro({}), null);
  assert.equal(normalizarRegistro({ e: 0, c: 99, nota: "   " }), null); // vazio após limpeza
  assert.equal(normalizarRegistro(null), null);
  const longa = normalizarRegistro({ e: 5, nota: "x".repeat(600) });
  assert.equal(longa.nota.length, MAX_NOTA);        // nota cortada no teto
  assert.deepEqual(normalizarRegistro({ e: "3" }), { e: 3 }); // string numérica coerente
});

test("rótulos acessíveis por nível e resumos curtos", () => {
  assert.equal(rotuloNivel("e", 4), "Energia 4 de 5 (alta)");
  assert.equal(rotuloNivel("c", 1), "Clareza 1 de 5 (muito baixa)");
  assert.match(rotuloNivel("e", 0), /nenhum/i);
  assert.equal(resumoRegistro({ e: 4, c: 3 }), "Energia 4 · Clareza 3");
  assert.equal(resumoRegistro({ nota: "só texto" }), "Nota registrada");
  assert.equal(resumoRegistro(null), "");
  assert.equal(ROTULOS_NIVEL[3], "média");
  assert.deepEqual(NIVEIS, [1, 2, 3, 4, 5]);
});

test("registrosValidos blinda contra dados corrompidos", () => {
  const r = registrosValidos({
    "2026-12-14": { e: 3 },
    "desc": { e: 2 },
    "2026-13-99": { e: 2 },
    "2026-12-12": {},
    "2026-12-13": { c: 5, nota: "sim" },
  });
  assert.deepEqual(Object.keys(r).sort(), ["2026-12-13", "2026-12-14"]);
});

test("fábrica: carregar/salvar/remover via deps injetadas (sem DOM nem fetch real)", async () => {
  const chamadas = [];
  let configSalva = { metas: { Estudo: 60 }, checkins: { "2026-12-13": { e: 2 } } };
  const chamar = async (url, corpo, metodo) => {
    chamadas.push({ url, corpo, metodo });
    if (url === "/api/config" && !corpo) return { config: configSalva };
    if (url === "/api/config" && metodo === "PUT") { configSalva = corpo; return { ok: true }; }
    throw new Error("rota inesperada");
  };
  const store = criarCheckin({ getHoje: () => "2026-12-14", chamar, aoMudar: () => {} });

  await store.carregar();
  assert.deepEqual(store.registros()["2026-12-13"], { e: 2 });
  assert.equal(store.deHoje(), null);

  await store.salvar({ e: 4, c: 3, nota: "hoje rendeu" });
  const put = chamadas.find((c) => c.metodo === "PUT");
  assert.equal(put.corpo.checkins["2026-12-14"].e, 4);
  assert.equal(put.corpo.metas.Estudo, 60);           // preserva o resto da config!
  assert.equal(store.deHoje().c, 3);

  await store.remover();
  assert.equal(chamadas.filter((c) => c.metodo === "PUT").length, 2);
  assert.equal(store.registros()["2026-12-14"], undefined);
  assert.equal(configSalva.checkins["2026-12-14"], undefined);
});

test("fábrica: falha de rede não estoura e mantém estado utilizável", async () => {
  const chamarFALHA = async () => { throw new Error("sem rede"); };
  const store = criarCheckin({ getHoje: () => "2026-12-14", chamar: chamarFALHA, aoMudar: () => {} });
  await store.carregar();
  assert.deepEqual(store.registros(), {});
  const salvo = await store.salvar({ e: 3 });
  assert.equal(salvo, false);
  assert.equal(store.ocupado(), false);
});
