// A1 · Invariantes do Service Worker: lista de assets ≡ arquivos reais; tudo que as páginas pedem está no cache.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PUBLIC, RAIZ, listar, ler, rel } from "./_util/varredura.mjs";

const sw = ler(resolve(PUBLIC, "sw.js"));
const bloco = /\/\/ >>> \[sw-assets\][\s\S]*?const ASSETS = \[([\s\S]*?)\];/.exec(sw)[1];
const ASSETS = [...bloco.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const PAGINAS_LIMPAS = new Set(["/tarefas", "/casa", "/tempo", "/leitura", "/estudo", "/dados"]);

test("sw: o bloco ASSETS está em dia com o gerador (npm run sw:check)", () => {
  const r = spawnSync(process.execPath, [resolve(RAIZ, "scripts/gerar-sw-assets.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("sw: nenhuma entrada duplicada e todas existem em public/ (rota limpa = <rota>.html)", () => {
  assert.equal(new Set(ASSETS).size, ASSETS.length, "entradas duplicadas");
  for (const a of ASSETS) {
    const arq = PAGINAS_LIMPAS.has(a) ? a + ".html" : a;
    assert.ok(existsSync(resolve(PUBLIC, "." + arq)), a + " está no SW mas não existe em public/");
  }
});

test("sw: todo arquivo de public/ (menos sw.js e .map) está na lista", () => {
  const noSw = new Set(ASSETS.map((a) => (PAGINAS_LIMPAS.has(a) ? a + ".html" : a)));
  for (const f of listar(PUBLIC)) {
    const u = "/" + rel(f).replace("public/", "");
    if (u === "/sw.js" || u.endsWith(".map")) continue;
    assert.ok(noSw.has(u), u + " existe em public/ mas não está no SW");
  }
});

test("sw: tudo que as páginas HTML pedem (css, js, ícones, manifest) está no cache", () => {
  const noSw = new Set(ASSETS.map((a) => (PAGINAS_LIMPAS.has(a) ? a + ".html" : a)));
  for (const f of listar(PUBLIC, ".html")) for (const m of ler(f).matchAll(/\b(?:href|src)="(\/[^"#?]+)"/g)) {
    const u = m[1];
    if (u.startsWith("/api/")) continue;
    if (!/\.[a-z0-9]+$/i.test(u)) continue; // rota limpa de página (/foco, /casa…): coberta pelo teste de menu
    assert.ok(noSw.has(u), rel(f) + " pede " + u + " que não está no SW");
  }
});

test("sw: a versão V existe e tem o formato vNN", () => {
  assert.match(sw, /^const V = "v\d+";$/m);
});

// Desvio conhecido, registrado como TODO (não derruba a suíte): /foco é o start_url do manifest e /pedal está
// no menu, mas a função pagina() do SW só reconhece 6 rotas — offline, /foco e /pedal caem na página /tarefas.
test("sw: pagina() reconhece todas as páginas do menu (foco e pedal incluídos)", { todo: "desvio conhecido: pagina() não conhece /foco nem /pedal — tratar no B2 (shell comum)" }, () => {
  const canon = /const canon = \{([^}]*)\}/.exec(sw)[1];
  for (const rota of ["/foco", "/pedal"]) assert.ok(canon.includes('"' + rota + '"'), rota + " fora de canon");
});
