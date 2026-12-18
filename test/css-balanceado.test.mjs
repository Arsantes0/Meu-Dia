// Garante que nenhum .css de public/ deixe chave aberta: um @media sem "}" faz as regras
// seguintes valerem só naquela largura de tela (ex.: abas de "Próximos passos" sem estilo no computador).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";

const pub = resolve(dirname(fileURLToPath(import.meta.url)), "..", "public");

test("todos os .css têm as chaves balanceadas", () => {
  for (const nome of readdirSync(pub).filter((n) => n.endsWith(".css"))) {
    const css = readFileSync(resolve(pub, nome), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, "");
    let d = 0;
    for (const c of css) { if (c === "{") d++; else if (c === "}") d--; assert.ok(d >= 0, `${nome}: "}" sobrando`); }
    assert.equal(d, 0, `${nome}: ${d} chave(s) aberta(s) sem fechar`);
  }
});
