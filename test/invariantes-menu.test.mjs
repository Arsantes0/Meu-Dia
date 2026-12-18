// A1 · Invariante: o menu de aplicativos é o mesmo nos 8 HTMLs (muda só o aria-current).
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PUBLIC, listar, ler, rel, menuDe } from "./_util/varredura.mjs";

const paginas = listar(PUBLIC, ".html").map((f) => ({ f, nome: rel(f).replace("public/", "").replace(".html", ""), menu: menuDe(ler(f)) }));

test("menu: existem as 8 páginas e todas têm <nav class=\"produtos\">", () => {
  assert.deepEqual(paginas.map((p) => p.nome).sort(), ["casa", "dados", "estudo", "foco", "leitura", "pedal", "tarefas", "tempo"]);
  for (const p of paginas) assert.ok(p.menu, p.nome + ": sem menu de aplicativos");
});

test("menu: mesmos links, mesma ordem, mesmos textos e mesmo aria-label em todas as páginas", () => {
  const ref = JSON.stringify({ aria: paginas[0].menu.aria, l: paginas[0].menu.links.map(({ href, texto }) => [href, texto]) });
  for (const p of paginas) {
    const atual = JSON.stringify({ aria: p.menu.aria, l: p.menu.links.map(({ href, texto }) => [href, texto]) });
    assert.equal(atual, ref, p.nome + ": menu diferente das demais páginas");
  }
});

test("menu: cada link aponta para uma página que existe", () => {
  for (const l of paginas[0].menu.links) assert.ok(existsSync(resolve(PUBLIC, l.href.slice(1) + ".html")), l.href + " não tem .html");
});

test("menu: aria-current=\"page\" só no link da própria página (Dados, fora do menu, não marca nenhum)", () => {
  for (const p of paginas) {
    const marcados = p.menu.links.filter((l) => l.atual).map((l) => l.href);
    if (p.menu.links.some((l) => l.href === "/" + p.nome)) assert.deepEqual(marcados, ["/" + p.nome], p.nome);
    else assert.deepEqual(marcados, [], p.nome + ": página fora do menu não deveria marcar item");
  }
});
