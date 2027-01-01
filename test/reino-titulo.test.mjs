import test from "node:test";
import assert from "node:assert/strict";
import { tituloDe } from "../public/js/lib/imperio.js";

test("título do reino pela população", () => {
  assert.deepEqual(tituloDe(1000), { nome: "Aldeia", proximo: "Vila", falta: 200 });
  assert.equal(tituloDe(9000).proximo, null);
});
