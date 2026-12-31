import test from "node:test";
import assert from "node:assert/strict";
import { rotasDiario } from "../src/rotas/diario.js";
import { PFX } from "../src/colunas.js";

const env = { DB_CRONICA: "c".repeat(32), DB_TEMPO: "d".repeat(32), NOTION_TOKEN: "t" };
const cfg = { portais: { l: [{ i: "a", a: "Estudo", d: "2027-01-02", m: 60 }], imp: { vistos: { a: ["f", -15, 0] } } } };
const chamar = (id) => rotasDiario({ env, rota: "/api/diario", req: new Request("https://x/api/diario", { method: "POST", body: JSON.stringify({ id }) }) });

test("história do portal usa o resultado guardado; sem IA, texto pronto", async (t) => {
  const gravado = [];
  t.mock.method(globalThis, "fetch", async (url, o) => {
    const ok = (d) => new Response(JSON.stringify(d));
    if (url.includes("/databases/")) return ok({ data_sources: [{ id: "ds" }] });
    if (url.endsWith("/query")) {
      const temPortal = o.body.includes('"Portal"');
      return ok({ results: temPortal ? [] : [{ id: "cfg", properties: { Nome: { title: [{ plain_text: PFX + JSON.stringify(cfg) }] } } }] });
    }
    const { properties } = JSON.parse(o.body);
    gravado.push(properties);
    return ok({ properties });
  });
  await chamar("a");
  assert.equal(gravado[0].Portal.rich_text[0].text.content, "a");
  assert.equal(gravado[0].Nome.title[0].text.content, "Fuga · Portal de Estudo");
  assert.equal(gravado[0].Origem.select.name, "Texto simples");
  await assert.rejects(chamar("zz"), /resultado/);
});
