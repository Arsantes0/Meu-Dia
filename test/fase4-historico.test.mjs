import { test } from "node:test";
import assert from "node:assert/strict";
import { classificaEdicao, gravarEvento, lerHistorico } from "../src/historico.js";
import { PT } from "../src/colunas.js";

test("histórico: classifica edição, conclusão e reabertura", () => {
  const antes = { nome: "A", status: "A fazer", venc: null, repete: null };
  assert.equal(classificaEdicao(antes, { nome: "A", repete: "" }), null);
  assert.deepEqual(classificaEdicao(antes, { venc: "2026-12-20" }), { acao: "editada", campos: ["vencimento"] });
  assert.equal(classificaEdicao(antes, { status: "Feito" }).acao, "concluida");
  assert.equal(classificaEdicao({ status: "Feito" }, { status: "A fazer" }).acao, "reaberta");
});

test("histórico: eventos simultâneos são todos mantidos, do mais novo para o mais antigo", async () => {
  const paginas = [], blocos = {}; // blocos por página, como no Notion
  const original = globalThis.fetch;
  globalThis.fetch = async (u, o) => {
    const b = o.body && JSON.parse(o.body);
    let d = {};
    if (u.endsWith("/query")) d = { results: paginas };
    else if (u.endsWith("/pages")) { d = { id: "p" + paginas.length, properties: { [PT.nome]: { title: [{ plain_text: b.properties[PT.nome].title[0].text.content }] } } }; paginas.push(d); }
    else {
      const id = u.split("/blocks/")[1].split("/")[0];
      if (o.method === "PATCH") (blocos[id] ||= []).push(...b.children);
      else d = { results: blocos[id] || [] };
    }
    return { ok: true, json: async () => d, headers: new Map() };
  };
  try {
    const env = { DS_TAREFAS: "x" };
    await Promise.all(["2026-12-17T10:00:00Z", "2026-12-17T11:00:00Z"].map((t) => gravarEvento(env, { t, a: "concluida", id: "1", nome: "A" })));
    const { eventos } = await lerHistorico(env);
    assert.deepEqual(eventos.map((e) => e.t), ["2026-12-17T11:00:00Z", "2026-12-17T10:00:00Z"]);
  } finally { globalThis.fetch = original; }
});
