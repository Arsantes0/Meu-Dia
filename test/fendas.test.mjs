import test from "node:test";
import assert from "node:assert/strict";
import { agir, avaliar } from "../public/js/lib/portais.js";

const cfg = { banco: { desde: "2027-01-01" } };
const sync = (e, d, devendo) => agir(e, { acao: "sync", est: 70, devendo }, cfg, d);
const fenda = (e, d) => e.l.find((p) => p.i === "d" + d);

test("fendas crescem a cada dia em aberto, até 4, e zeram ao quitar", () => {
  let e = { l: [] };
  ["01", "02", "03", "04", "05"].forEach((x, i) => {
    e = sync(e, "2027-01-" + x, true);
    assert.equal(fenda(e, "2027-01-" + x).dv, Math.min(4, i + 1));
  });
  assert.equal(sync(e, "2027-01-05", true).l.length, e.l.length);
  e = sync(e, "2027-01-06", false);
  assert.equal(e.dv, undefined);
  assert.equal(fenda(sync(e, "2027-01-07", true), "2027-01-07").dv, 1);
});

test("fenda perdida pesa no banco e não pode ser cancelada", () => {
  const e = sync({ l: [], off: false }, "2027-01-01", true);
  const r = avaliar({ l: [fenda(e, "2027-01-01")] }, {}, "2027-01-02", "2027-01-01");
  assert.ok(r.min < 0);
  assert.throws(() => agir(e, { acao: "cancelar", id: "d2027-01-01" }, cfg, "2027-01-01"));
});
