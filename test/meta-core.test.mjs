// Núcleo de metas por período — casos canônicos (Lote B1).
// Inclui a regressão do bug do “precisa de X por dia” corrigido na V149.
import test from "node:test";
import assert from "node:assert/strict";
import { planoDePeriodo } from "../public/js/lib/meta-core.js";

test("mês em andamento: quantidades canônicas", () => {
  const p = planoDePeriodo({ ini: "2026-12-01", fim: "2026-12-31", meta: 310, feito: 150, hoje: "2026-12-18" });
  assert.equal(p.total, 31);
  assert.equal(p.d, 18);
  assert.equal(p.diasRest, 14);       // contando o próprio hoje
  assert.equal(p.q, 10);
  assert.equal(p.atrasado, 20);       // 170 planejados até ontem contra 150 feitos
  assert.equal(p.acima, 0);
  assert.equal(p.falta, 160);
  assert.equal(p.hojeFalta, 0);       // já há atraso: não é caso de “feche só o dia”
  assert.equal(p.porDia, 12);         // 160 / 14 = 11,43 → 12 (sempre arredonda para cima)
  assert.equal(p.proj, 258);          // projeção linear pelo ritmo atual
});

test("regressão V149: faltam 15 min em 14 dias restantes → 2 por dia", () => {
  const p = planoDePeriodo({ ini: "2026-12-01", fim: "2026-12-31", meta: 100, feito: 85, hoje: "2026-12-18" });
  assert.equal(p.falta, 15);
  assert.equal(p.diasRest, 14);
  assert.equal(p.porDia, 2); // antes da correção dava 7 (somava o que já foi feito hoje ao que faltava)
});

test("período encerrado: cobra o que ficou faltando e não projeta", () => {
  const p = planoDePeriodo({ ini: "2026-12-01", fim: "2026-12-31", meta: 100, feito: 72, hoje: "2027-01-05" });
  assert.equal(p.passou, true);
  assert.equal(p.diasRest, 0);
  assert.equal(p.atrasado, 28);
  assert.equal(p.falta, 28);
  assert.equal(p.porDia, null);
  assert.equal(p.proj, null);
});

test("período futuro: nada corrido, tudo por fazer", () => {
  const p = planoDePeriodo({ ini: "2026-12-01", fim: "2026-12-31", meta: 310, feito: 0, hoje: "2026-11-30" });
  assert.equal(p.futuro, true);
  assert.equal(p.d, 0);
  assert.equal(p.diasRest, p.total);
  assert.equal(p.atrasado, 0);
  assert.equal(p.acima, 0);
  assert.equal(p.falta, 310);
  assert.equal(p.proj, null);
});

test("bissexto: fevereiro de 2024 tem 29 dias e conta certinho", () => {
  const p = planoDePeriodo({ ini: "2024-02-01", fim: "2024-02-29", meta: 290, feito: 150, hoje: "2024-02-15" });
  assert.equal(p.total, 29);
  assert.equal(p.d, 15);
  assert.equal(p.diasRest, 15);
  assert.equal(p.atrasado, 0);
  assert.equal(p.acima, 0);    // exatamente no ritmo
  assert.equal(p.porDia, 10);  // 140 faltando / 15 dias = 9,33 → 10
});

test("guarda: meta zerada não gera números negativos nem divisão por zero", () => {
  const p = planoDePeriodo({ ini: "2026-12-01", fim: "2026-12-31", meta: 0, feito: 0, hoje: "2026-12-18" });
  assert.equal(p.falta, 0);
  assert.equal(p.atrasado, 0);
  assert.equal(p.porDia, 0);   // diasRest > 0 → ceil(0 / 14) = 0
});
