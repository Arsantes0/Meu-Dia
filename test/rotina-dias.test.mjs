// Minha rotina por dia da semana (public/js/lib/rotina-dias.js) — regras puras.
import assert from "node:assert/strict";
import { test } from "node:test";
import { diaDaSemana, idsDoDia, lerDias, mesclarDias, ordemEfetiva, textoDias } from "../public/js/lib/rotina-dias.js";
import { deltaOps, mesclarOrdem } from "../public/js/tarefas/ordem-core.js";

test("diaDaSemana: 0 = domingo … 6 = sábado", () => {
  assert.equal(diaDaSemana("2026-12-19"), 6); // sábado
  assert.equal(diaDaSemana("2026-12-20"), 0); // domingo
  assert.equal(diaDaSemana("2026-12-21"), 1); // segunda
});

test("lerDias ignora lixo e mantém só dia 0–6 com posição inteira ≥ 0", () => {
  assert.deepEqual(lerDias('{"1":0,"3":2}'), { 1: 0, 3: 2 });
  assert.deepEqual(lerDias('{"7":1,"2":-1,"4":1.5,"5":"x","6":4}'), { 6: 4 });
  assert.deepEqual(lerDias(""), {});
  assert.deepEqual(lerDias("não é json"), {});
  assert.deepEqual(lerDias("[1,2]"), {});
  assert.deepEqual(lerDias(null), {});
});

test("textoDias: chaves ordenadas; vazio quando não há dias", () => {
  assert.equal(textoDias({ 3: 2, 1: 0 }), '{"1":0,"3":2}');
  assert.equal(textoDias({}), "");
  assert.equal(textoDias(undefined), "");
});

test("mesclarDias troca só o dia pedido e preserva os outros", () => {
  assert.deepEqual(mesclarDias({ 1: 0, 3: 2 }, [{ dia: 3, pos: 5 }, { dia: 4, pos: 1 }]), { 1: 0, 3: 5, 4: 1 });
  assert.deepEqual(mesclarDias(undefined, [{ dia: 0, pos: 0 }]), { 0: 0 });
});

test("idsDoDia ordena pela posição do dia e ignora quem não tem posição nele", () => {
  const ts = [
    { id: "a", rotinaDias: { 1: 2, 2: 0 } }, { id: "b", rotinaDias: { 1: 0 } },
    { id: "c", rotinaDias: { 1: 1 } }, { id: "d", rotinaDias: {} }, { id: "e" },
  ];
  assert.deepEqual(idsDoDia(ts, 1), ["b", "c", "a"]);
  assert.deepEqual(idsDoDia(ts, 2), ["a"]);
  assert.deepEqual(idsDoDia(ts, 5), []);
});

test("ordemEfetiva: o dia manda; o resto segue a ordem geral", () => {
  assert.deepEqual(ordemEfetiva(["c", "a"], ["a", "b", "c", "d"]), ["c", "a", "b", "d"]);
  assert.deepEqual(ordemEfetiva([], ["a", "b"]), ["a", "b"]); // dia ainda não ordenado herda a geral
  assert.deepEqual(ordemEfetiva(["x"], []), ["x"]);
});

test("reordenar numa segunda só gera operações para a segunda", () => {
  const ts = [{ id: "a", rotinaDias: { 1: 0, 3: 0 } }, { id: "b", rotinaDias: { 1: 1, 3: 1 } }, { id: "c" }];
  const dia = 1, atual = idsDoDia(ts, dia);                  // a, b
  const ids = mesclarOrdem(atual, ["b", "a", "c"]);           // usuário inverte e há uma tarefa nova (c)
  assert.deepEqual(ids, ["b", "a", "c"]);
  const ops = deltaOps(ts.map((t) => ({ id: t.id, p: t.rotinaDias?.[dia] })), ids, "p").map((x) => ({ ...x, dia }));
  assert.deepEqual(ops, [{ id: "b", pos: 0, dia: 1 }, { id: "a", pos: 1, dia: 1 }, { id: "c", pos: 2, dia: 1 }]);
  // aplicadas no servidor, a quarta (3) continua intacta
  assert.deepEqual(mesclarDias(ts[0].rotinaDias, [{ dia: 1, pos: 1 }]), { 1: 1, 3: 0 });
});
