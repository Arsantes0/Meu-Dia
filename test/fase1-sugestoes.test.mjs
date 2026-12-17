import test from "node:test";
import assert from "node:assert/strict";
import { naoCabeNaSemana } from "../public/js/tempo/metas.js";

test("semana livre: na quinta, faltar 14 min (ou horas) ainda cabe", () => {
  assert.equal(naoCabeNaSemana(14, "2026-12-17"), false);
  assert.equal(naoCabeNaSemana(253, "2026-12-17"), false);
});

test("semana livre: só não cabe quando passa do tempo que resta até domingo", () => {
  assert.equal(naoCabeNaSemana(1440, "2026-12-20"), false);
  assert.equal(naoCabeNaSemana(1441, "2026-12-20"), true);
});
