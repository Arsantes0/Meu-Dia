import test from "node:test";
import assert from "node:assert/strict";
import { dadosDaSemana, rotasCronica, textoSimples } from "../src/rotas/cronica.js";

const DOMINGO = Date.parse("2027-01-03T15:00:00Z");
const env = { DB_CRONICA: "a".repeat(32), NOTION_TOKEN: "t", GEMINI_API_KEY: "k" };
const chamar = (e = env) => rotasCronica({ env: e, rota: "/api/cronica", req: new Request("https://x/api/cronica", { method: "POST", body: JSON.stringify({ relato: "Estudei bastante", estabilidade: 70, reino: { Saber: 80 } }) }) });

// Congela o relógio sem t.mock.timers: a API dele não existe assim no Node 18.
function congelar(t, agora) {
  const Real = Date;
  globalThis.Date = class extends Real {
    constructor(...a) { if (a.length) super(...a); else super(agora); }
    static now() { return agora; }
  };
  t.after(() => { globalThis.Date = Real; });
}

// Notion e Gemini de mentira; devolve o que foi gravado.
function simular(t, { gemini, atual }) {
  const gravado = [];
  congelar(t, DOMINGO);
  t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async (url, o) => {
    const ok = (d) => new Response(JSON.stringify(d));
    if (url.includes("googleapis")) return gemini ? ok({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: gemini }] } }] }) : new Response("{}", { status: 429 });
    if (url.includes("/databases/")) return ok({ data_sources: [{ id: "ds" }] });
    if (url.endsWith("/query")) return ok({ results: atual ? [atual] : [] });
    const { properties } = JSON.parse(o.body);
    gravado.push({ metodo: o.method, properties });
    return ok({ properties });
  });
  return gravado;
}

test("dados da semana são limitados e o texto simples resume", () => {
  const d = dadosDaSemana({ estabilidade: 999, reino: { Saber: -5, Intruso: 1 }, vitorias: 2, total: 3 });
  assert.equal(d.estabilidade, 100);
  assert.deepEqual(Object.keys(d.reino), ["Saber", "Cultura", "Defesa", "Ordem"]);
  assert.match(textoSimples(d), /Portais vencidos: 2 de 3/);
});
test("domingo: grava o capítulo da IA", async (t) => {
  const g = simular(t, { gemini: "O reino floresceu." });
  const r = await (await chamar()).json();
  assert.equal(g[0].metodo, "POST");
  assert.equal(g[0].properties.Portal, undefined);
  assert.equal(r.capitulo.origem, "IA");
});
test("IA fora do ar: entra o texto simples", async (t) => {
  const g = simular(t, {});
  await chamar();
  assert.equal(g[0].properties.Origem.select.name, "Texto simples");
});
test("falha na reescrita mantém o capítulo da IA", async (t) => {
  const g = simular(t, { atual: { id: "p", properties: { Origem: { select: { name: "IA" } } } } });
  await assert.rejects(chamar(), /mantido/);
  assert.equal(g.length, 0);
});
test("fora do domingo e sem base", async (t) => {
  congelar(t, DOMINGO - 86400000);
  await assert.rejects(chamar({ ...env, DB_CRONICA: "b".repeat(32), RATE_KV: { get: async () => "ds" } }), /domingo/);
  await assert.rejects(chamar({}), /não está configurada/);
});
