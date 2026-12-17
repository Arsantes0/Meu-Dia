import test from "node:test";
import assert from "node:assert/strict";
import { avaliarMeta, travaAtiva, textoTrava } from "../public/js/lib/trava-meta.js";
import { sequenciaDeTarefas, calcularDias } from "../public/js/lib/impulso.js";
import { montarPassos } from "../public/js/foco/passos.js";

globalThis.localStorage ??= (() => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })();

test("trava: só age entre 100% e 110% da meta", () => {
  assert.equal(travaAtiva(99, 100), null);          // não está cumprindo
  assert.equal(travaAtiva(100, 100).noLimite, true); // limite inferior inclui 100%
  assert.equal(travaAtiva(110, 100).noLimite, true); // limite superior inclui 110%
  assert.equal(travaAtiva(111, 100), null);          // folga: sugestão pode subir
  assert.equal(travaAtiva(0, 0), null);              // sem meta, sem base
  assert.equal(avaliarMeta(33, 30).pct, 110);        // sem ruído de ponto flutuante
  assert.match(textoTrava(105), /cumprindo no limite \(105%/);
});

const HOJE = "2026-12-12";
const feita = (id) => ({ id, status: "Feito", ultima: HOJE, venc: HOJE });
const aberta = (id) => ({ id, status: "A fazer", venc: HOJE });
const dias = { "2026-12-09": { f: 3, t: 4 }, "2026-12-10": { f: 2, t: 4 }, "2026-12-11": { f: 4, t: 5 } };

test("sequência de tarefas: dia só conta com 70% e está em risco até bater a meta de hoje", () => {
  const t = [feita("a"), aberta("b"), aberta("c"), aberta("d")]; // 1 de 4 → meta 3
  const r = sequenciaDeTarefas(t, HOJE, { dias, log: {}, desde: "2026-12-08" });
  assert.equal(r.n, 1);          // 11/12 bateu; 10/12 (50%) quebrou
  assert.equal(r.emRisco, true);
  assert.equal(r.faltam, 2);
});

test("sequência de tarefas: bater os 70% hoje soma o dia", () => {
  const t = [feita("a"), feita("b"), feita("c"), aberta("d")]; // 3 de 4
  const r = sequenciaDeTarefas(t, HOJE, { dias, log: {}, desde: "2026-12-08" });
  assert.equal(r.n, 2);
  assert.equal(r.feitoHoje, true);
  assert.equal(r.emRisco, false);
});

test("sequência de tarefas: sem placar anotado neste aparelho ou sem lista, não inventa", () => {
  assert.equal(sequenciaDeTarefas([], HOJE, { dias, log: {}, desde: null }), null);
  assert.equal(sequenciaDeTarefas(undefined, HOJE, { dias, log: {}, desde: "2026-12-08" }), null);
});

test("calcularDias não altera o placar de entrada", () => {
  const antes = JSON.stringify(dias);
  calcularDias([feita("a")], HOJE, dias);
  assert.equal(JSON.stringify(dias), antes);
});

test("próximos passos: itens de meta trazem o % já cumprido (barra do cartão)", () => {
  const dados = { tempo: { config: { metas: { Leitura: 20 } }, registros: [], sessoes: [{ data: HOJE, paginas: 5 }], livros: [] } };
  const out = montarPassos(dados, HOJE, {});
  const item = out.dia.find((x) => /Leitura/.test(x.t));
  assert.ok(item);
  assert.equal(item.p, 25);
  assert.equal(item.href, "/leitura");
});
