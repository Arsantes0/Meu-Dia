// B2 · Invariante: o menu de aplicativos vem de UMA fonte (public/menu.js) e as páginas usam o mesmo marcador.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PUBLIC, listar, ler, rel } from "./_util/varredura.mjs";

const ESPERADO = [
  ["/foco", "Foco"], ["/tarefas", "Tarefas"], ["/tempo", "Tempo"],
  ["/leitura", "Leitura"], ["/estudo", "Estudo"], ["/pedal", "Pedal"],
];
const MARCADOR = '<nav class="produtos" aria-label="Aplicativos">\n    <script src="/menu.js"></script>\n  </nav>';

const paginas = listar(PUBLIC, ".html").map((f) => ({ f, nome: rel(f).replace("public/", "").replace(".html", "") }));

test("as 8 páginas existentes estão presentes (Casa segue no ar, fora do menu)", () => {
  assert.deepEqual(paginas.map((p) => p.nome).sort(), ["casa", "dados", "estudo", "foco", "leitura", "pedal", "tarefas", "tempo"]);
});

test("cada página tem exatamente o mesmo marcador de menu (sem links à mão em HTML)", () => {
  for (const p of paginas) {
    const m = /<nav class="produtos"[^>]*>[\s\S]*?<\/nav>/.exec(ler(p.f));
    assert.ok(m, p.nome + ": sem nav.produtos");
    assert.equal(m[0], MARCADOR, p.nome + ": marcador de menu diferente das demais páginas");
  }
});

test("menu.js declara a lista de páginas na ordem correta", () => {
  const t = ler(resolve(PUBLIC, "menu.js"));
  const pares = [...t.matchAll(/\[\s*"(\/[^"]+)"\s*,\s*"([^"]*)"?\s*\]/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(pares, ESPERADO);
});

test("todo item do menu aponta para uma página que existe", () => {
  for (const [href] of ESPERADO)
    assert.ok(existsSync(resolve(PUBLIC, href.slice(1) + ".html")), href + " não tem .html");
});

test("o destaque do item atual é decidido pela rota no próprio menu.js", () => {
  const t = ler(resolve(PUBLIC, "menu.js"));
  assert.ok(t.includes('setAttribute("aria-current"'), "menu.js precisa marcar o item atual");
  assert.ok(t.includes('/" + atual'), "menu.js precisa comparar a rota atual com o link");
  for (const p of paginas) {
    const m = /<nav class="produtos"[^>]*>[\s\S]*?<\/nav>/.exec(ler(p.f));
    assert.ok(!m[0].includes("aria-current"), p.nome + ": aria-current não deve ficar escrito no HTML");
  }
});
