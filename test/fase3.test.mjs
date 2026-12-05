import assert from "node:assert/strict";
import { test } from "node:test";
import { GLOSSARIO, PASSOS } from "../public/js/guia/conteudo.js";

test("passo a passo: curto e bem formado", () => {
  assert.ok(PASSOS.length >= 3 && PASSOS.length <= 6);
  for (const p of PASSOS) { assert.ok(p.t && p.p.length >= 1); assert.ok(p.p.join(" ").length < 600, "texto do passo curto: " + p.t); }
});
test("glossário: sem jargão antigo e sem termos repetidos", () => {
  const termos = GLOSSARIO.map(([t]) => t);
  assert.equal(new Set(termos).size, termos.length);
  assert.ok(!termos.some((t) => /pontua|recolhid/i.test(t)));
  for (const [, x] of GLOSSARIO) assert.ok(x.length > 10 && x.length < 220);
});
