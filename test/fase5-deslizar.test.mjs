import { test } from "node:test";
import assert from "node:assert/strict";
import { decidirGesto, vizinha } from "../public/js/lib/deslizar.js";

const base = { ms: 200, x0: 180, largura: 360 };

test("deslizar: gesto horizontal claro troca de página", () => {
  assert.equal(decidirGesto({ ...base, dx: -120, dy: 10 }), 1);
  assert.equal(decidirGesto({ ...base, dx: 120, dy: -10 }), -1);
});

test("deslizar: rolagem vertical, gesto curto, lento ou nas bordas não dispara", () => {
  assert.equal(decidirGesto({ ...base, dx: -100, dy: 90 }), 0);
  assert.equal(decidirGesto({ ...base, dx: -40, dy: 0 }), 0);
  assert.equal(decidirGesto({ ...base, dx: -120, dy: 0, ms: 1200 }), 0);
  assert.equal(decidirGesto({ ...base, dx: 120, dy: 0, x0: 10 }), 0);
  assert.equal(decidirGesto({ ...base, dx: -120, dy: 0, x0: 350 }), 0);
});

test("deslizar: segue a ordem do menu e para nas pontas", () => {
  const m = ["foco", "tarefas", "casa", "tempo", "leitura", "estudo", "pedal"];
  assert.equal(vizinha(m, "tarefas", 1), "casa");
  assert.equal(vizinha(m, "tarefas", -1), "foco");
  assert.equal(vizinha(m, "foco", -1), null);
  assert.equal(vizinha(m, "pedal", 1), null);
  assert.equal(vizinha(m, "dados", 1), null);
});
