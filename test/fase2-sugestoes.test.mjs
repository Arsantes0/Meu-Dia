import test from "node:test";
import assert from "node:assert/strict";
import { refazAgenda } from "../public/js/estudo/revisao.js";

const rev = (data, nota = 3) => ({ tipo: "Revisão", data, nota });

test("revisão duplicada no mesmo dia conta uma vez só", () => {
  const um = refazAgenda([rev("2026-12-10")]);
  assert.deepEqual(refazAgenda([rev("2026-12-10"), rev("2026-12-10")]), um);
  assert.equal(um.revs, 1);
});

test("corrigir a nota muda a próxima data; sem revisões devolve null", () => {
  assert.equal(refazAgenda([rev("2026-12-10", 1)]).prox, "2026-12-11");
  assert.ok(refazAgenda([rev("2026-12-10", 4)]).prox > "2026-12-11");
  assert.equal(refazAgenda([{ tipo: "Estudo", data: "2026-12-10" }]), null);
});
