// Editar e excluir livro (src/rotas/leitura.js), com o Notion simulado.
import assert from "node:assert/strict";
import { test } from "node:test";
import { P, PL } from "../src/colunas.js";
import { rotasLeitura } from "../src/rotas/leitura.js";

const ID = "11111111-1111-1111-1111-111111111111";
const env = { NOTION_TOKEN: "x", DB_TEMPO: "tempo", DB_LEITURA_LIVROS: "livros", DB_LEITURA_SESSOES: "sess" };
const titulo = (t) => ({ title: [{ plain_text: t, text: { content: t } }] });

async function rodar(method, body) {
  const gravacoes = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => {
    const caminho = new URL(u).pathname.replace("/v1", ""), m = o.method || "GET";
    const livro = { id: ID, parent: { data_source_id: "ds-livros" }, properties: { [PL.livroTitulo]: titulo("Antigo") } };
    let r = {};
    if (m === "PATCH") gravacoes.push([caminho, JSON.parse(o.body)]);
    else if (caminho.startsWith("/databases/")) r = { data_sources: [{ id: "ds-" + caminho.split("/")[2] }] };
    else if (caminho === "/pages/" + ID) r = livro;
    else if (caminho === "/data_sources/ds-tempo") r = { properties: { [P.livro]: {} } };
    else if (caminho === "/data_sources/ds-tempo/query") r = { results: [{ id: "reg1", properties: { [P.data]: { date: { start: "2026-01-02" } }, [P.minutos]: { number: 30 } } }] };
    else if (caminho === "/data_sources/ds-sess/query") r = { results: [{ id: "s1", properties: { [PL.sessTitulo]: titulo("2026-01-02"), [PL.data]: { date: { start: "2026-01-02" } }, [PL.minutos]: { number: 30 } } }] };
    else if (caminho === "/data_sources/ds-livros/query") r = { results: [livro] };
    return new Response(JSON.stringify(r), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const url = new URL("https://x/api/livro" + (method === "DELETE" ? "?id=" + ID : ""));
    const req = new Request(url, { method, ...(body ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}) });
    const res = await rotasLeitura({ req, env, url, rota: "/api/livro" });
    assert.equal(res.status, 200);
  } finally { globalThis.fetch = original; }
  return gravacoes;
}

test("renomear marca a sessão antiga, atualiza o Tempo e depois o livro", async () => {
  const g = await rodar("PATCH", { id: ID, titulo: "Novo", autor: "A", paginas: 100 });
  assert.deepEqual(g.map((x) => x[0]), ["/pages/s1", "/pages/reg1", "/pages/" + ID]);
  assert.equal(g[0][1].properties[PL.sessTitulo].title[0].text.content, "tempo:reg1");
  assert.equal(g[1][1].properties[P.livro].rich_text[0].text.content, "Novo");
});

test("excluir arquiva só o livro e preserva sessões e registros", async () => {
  const g = await rodar("DELETE");
  assert.deepEqual(g.map((x) => x[0]), ["/pages/s1", "/pages/" + ID]);
  assert.deepEqual(g[1][1], { archived: true });
});
