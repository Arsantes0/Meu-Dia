// E2 · O núcleo do cronômetro precisa manter a conta exata entre pausa/retomada/reload.
import test from "node:test";
import assert from "node:assert/strict";
import { msDecorrido, alternarPausa } from "../public/js/lib/cron-core.js";

test("contagem para cima: acumula desde t0 enquanto corre", () => {
  const c = { t0: 1000, acc: 0, pausado: false };
  assert.equal(msDecorrido(c, 2000), 1000);
  assert.equal(msDecorrido(c, 5000), 4000);
});

test("pausa congela o total; retomada continua de onde parou", () => {
  const c = { t0: 1000, acc: 0, pausado: false, alvo: 60000, cat: "Leitura" };
  const pausado = alternarPausa(c, 3000);         // 2000ms corridos congelados
  assert.equal(pausado.acc, 2000);
  assert.equal(pausado.pausado, true);
  assert.equal(msDecorrido(pausado, 9000), 2000);  // parado não avança
  const rodando = alternarPausa(pausado, 9000);    // retoma
  assert.equal(rodando.pausado, false);
  assert.equal(rodando.t0, 9000);
  assert.equal(msDecorrido(rodando, 10000), 3000); // 2000 + 1000
});

test("campos extras da página são preservados na pausa", () => {
  const c = { t0: 1000, acc: 500, pausado: true, assunto: "mat-1", tipo: "Teoria", id: 42 };
  const r = alternarPausa(c, 2000);
  assert.equal(r.assunto, "mat-1");
  assert.equal(r.tipo, "Teoria");
  assert.equal(r.id, 42);
  assert.equal(r.alvo, undefined);
});

test("estado vazio passa direto por null/undefined", () => {
  assert.equal(alternarPausa(null, 1000), null);
  assert.equal(alternarPausa(undefined, 1000), undefined);
});
