import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../src/worker.js";
import { criaToken, setCookie } from "../src/auth.js";

// WebCrypto só virou global no Node 19; neste container (Node 18) precisamos trazer da
// biblioteca padrão antes de tocar o worker (que, no runtime dos Workers, já tem crypto global).
if (!globalThis.crypto) {
  const { webcrypto } = await import("node:crypto");
  globalThis.crypto = webcrypto;
}

// ---- Notion de mentira: páginas em memória ----
const paginas = new Map();
let seq = 0, falharTempo = false;
const novoId = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;
const comTexto = (props) => { for (const v of Object.values(props)) for (const t of v.title || []) t.plain_text = t.text.content; return props; };
const casa = (p, f) => {
  if (f.and) return f.and.every((x) => casa(p, x));
  const v = p.properties[f.property];
  if (f.date) return v?.date?.start === f.date.equals;
  if (f.select) return v?.select?.name === f.select.equals;
  return (v?.title?.[0]?.plain_text || "") === f.title.equals;
};
globalThis.fetch = async (url, { method, body }) => {
  const caminho = new URL(url).pathname.replace("/v1", ""), b = body ? JSON.parse(body) : null;
  const ok = (d) => new Response(JSON.stringify(d), { status: 200 });
  let m;
  if ((m = /^\/databases\/(.+)$/.exec(caminho))) return ok({ data_sources: [{ id: "ds-" + m[1] }] });
  if ((m = /^\/data_sources\/(.+)\/query$/.exec(caminho))) {
    if (falharTempo && m[1] === "ds-tempo") return new Response(JSON.stringify({ message: "fora do ar" }), { status: 400 });
    return ok({ results: [...paginas.values()].filter((p) => p.parent.data_source_id === m[1] && !p.archived && casa(p, b.filter)) });
  }
  if (caminho === "/pages" && method === "POST") { const p = { id: novoId(), parent: b.parent, properties: comTexto(b.properties) }; paginas.set(p.id, p); return ok(p); }
  const p = paginas.get(caminho.split("/")[2]);
  if (method === "PATCH") { if (b.archived) p.archived = true; if (b.properties) Object.assign(p.properties, comTexto(b.properties)); }
  return ok(p);
};

const env = { SENHA: "x", NOTION_TOKEN: "t", DB_TEMPO: "tempo", DB_ESTUDO_ASSUNTOS: "assuntos", DB_ESTUDO_SESSOES: "sessoes" };
const cookie = setCookie(await criaToken(env), 600).split(";")[0];
const chamar = async (method, caminho, corpo) => {
  // mesma regra do cliente: a chave anti-duplicação nasce da URL + corpo
  const r = await worker.fetch(new Request("https://app.test" + caminho, { method, headers: { Cookie: cookie, "X-Idempotencia-Key": caminho + JSON.stringify(corpo ?? null) }, body: corpo ? JSON.stringify(corpo) : undefined }), env);
  const d = await r.json();
  assert.equal(r.status, 200, d.erro);
  return d;
};
const assunto = { id: novoId(), parent: { data_source_id: "ds-assuntos" }, properties: comTexto({ "Título": { title: [{ text: { content: "Anteprojeto" } }] } }) };
paginas.set(assunto.id, assunto);
const vivas = (ds) => [...paginas.values()].filter((p) => p.parent.data_source_id === ds && !p.archived);
const tempo = () => vivas("ds-tempo").map((p) => p.properties.Minutos.number);
const sessao = (extra) => chamar("POST", "/api/estudo/sessao", { assunto: assunto.id, minutos: 25, data: "2026-12-13", tipo: "Estudo", espelhar: true, ...extra });

test("estudo → tempo: soma no registro do dia e desconta ao apagar", async () => {
  await sessao({ tentativaId: "1" });
  await sessao({ tentativaId: "2" });
  await sessao({ tentativaId: "2" }); // reenvio automático: não duplica
  assert.equal(vivas("ds-sessoes").length, 2);
  assert.deepEqual(tempo(), [50]);
  const [a, b] = vivas("ds-sessoes");
  await chamar("DELETE", "/api/estudo/sessao?id=" + a.id);
  assert.deepEqual(tempo(), [25]);
  await chamar("DELETE", "/api/estudo/sessao?id=" + b.id);
  assert.deepEqual(tempo(), []);
});

test("estudo → tempo: sessão sem integração não mexe no tempo lançado à mão", async () => {
  await chamar("POST", "/api/registro", { categoria: "Estudo", data: "2026-12-13", minutos: 40, somar: true });
  await sessao({ espelhar: false, tentativaId: "3" });
  await chamar("DELETE", "/api/estudo/sessao?id=" + vivas("ds-sessoes")[0].id);
  assert.deepEqual(tempo(), [40]);
});

test("estudo → tempo: falha grava a sessão e devolve aviso", async () => {
  falharTempo = true;
  const r = await sessao({ tentativaId: "4" });
  falharTempo = false;
  assert.match(r.aviso, /integração com o Tempo falhou/);
  assert.equal(vivas("ds-sessoes").length, 1);
  await chamar("DELETE", "/api/estudo/sessao?id=" + vivas("ds-sessoes")[0].id);
  assert.deepEqual(tempo(), [40]); // nada foi somado, nada é descontado
});

test("ajustes do tempo: a frequência semanal salva vem selecionada no formulário", async () => {
  const els = new Map();
  const el = (id) => els.get(id) || els.set(id, { id, value: "", setAttribute() {}, querySelectorAll: () => [] }).get(id);
  globalThis.document = { getElementById: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  const { montarAjustes } = await import("../public/js/tempo/ajustes.js");
  const { S } = await import("../public/js/tempo/estado.js");
  S.freq = { "Estudo": 3 };
  montarAjustes();
  const select = /<select id="f0"[^>]*>(.*?)<\/select>/s.exec(el("metas").innerHTML)[1];
  const opcoes = select.match(/<option[^<]*<\/option>/g);
  assert.equal(opcoes.length, 7);
  assert.ok(opcoes.every((o) => /^<option value="\d"( selected)?><\/option>$/.test(o)), opcoes[0]);
  assert.equal(opcoes.find((o) => o.includes("selected")), '<option value="3" selected></option>');
});
