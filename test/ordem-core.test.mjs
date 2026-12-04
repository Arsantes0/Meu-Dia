// Testes das regras puras de ordenação (node:test). Como rodar: node --test test/   (requer Node 22+)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { critNome, critPosicao, critPrioridade, critTipo, critVencimento, criteriosPara, deltaOps, mesclarOrdem, montarComparador } from "../public/js/tarefas/ordem-core.js";

describe("mesclarOrdem", () => {
  it("reposiciona as visíveis nos lugares que já tinham e mantém as demais", () => {
    assert.deepEqual(mesclarOrdem(["a", "b", "c", "d"], ["c", "a"]), ["c", "b", "a", "d"]);
  });
  it("manda tarefas novas (fora da trilha) para o fim", () => {
    assert.deepEqual(mesclarOrdem(["a", "b"], ["x", "a"]), ["a", "b", "x"]);
  });
  it("com trilha vazia devolve as visíveis", () => {
    assert.deepEqual(mesclarOrdem([], ["a", "b"]), ["a", "b"]);
  });
  it("quando todas as visíveis trocam de lugar, preserva os intervalos das demais", () => {
    assert.deepEqual(mesclarOrdem(["a", "b", "c", "d", "e"], ["d", "c"]), ["a", "b", "d", "c", "e"]);
  });
});

describe("deltaOps", () => {
  it("não gera operações quando nada mudou", () => {
    assert.deepEqual(deltaOps([{ id: "a", ordem: 0 }, { id: "b", ordem: 1 }], ["a", "b"], "ordem"), []);
  });
  it("gera operações só para os itens que trocaram de posição", () => {
    assert.deepEqual(deltaOps([{ id: "a", ordem: 0 }, { id: "b", ordem: 1 }], ["b", "a"], "ordem"),
      [{ id: "b", pos: 0 }, { id: "a", pos: 1 }]);
  });
  it("primeiro envio (sem posição gravada) manda todos os itens", () => {
    assert.deepEqual(deltaOps([{ id: "a" }, { id: "b", rotina: null }], ["a", "b"], "rotina"),
      [{ id: "a", pos: 0 }, { id: "b", pos: 1 }]);
  });
  it("ignora tarefas que não fazem parte da ordem pedida", () => {
    assert.deepEqual(deltaOps([{ id: "a", rotina: 0 }, { id: "z", rotina: 9 }], ["a"], "rotina"), []);
  });
});

describe("critérios", () => {
  const ordem = { Alta: 0, Média: 1, Baixa: 2 };
  it("prioridade segue a ordem configurada; desconhecida vai para o fim", () => {
    const cmp = critPrioridade(ordem);
    assert.ok(cmp({ prioridade: "Alta" }, { prioridade: "Baixa" }) < 0);
    assert.ok(cmp({ prioridade: "Baixa" }, { prioridade: "Alta" }) > 0);
    assert.strictEqual(cmp({ prioridade: "Nova" }, { prioridade: "Alta" }), 3 - 0);
  });
  it("vencimento: datas mais cedo primeiro, sem data por último", () => {
    const cmp = critVencimento();
    assert.ok(cmp({ venc: "2026-01-01" }, { venc: "2026-01-05" }) < 0);
    assert.ok(cmp({ venc: null }, { venc: "2026-01-01" }) > 0);
  });
  it("nome em ordem alfabética pt-BR", () => {
    assert.ok(critNome()({ nome: "Anta" }, { nome: "Bode" }) < 0);
  });
  it("tipo: sem tipo por último; entre com tipo, alfabético", () => {
    const cmp = critTipo();
    assert.ok(cmp({ tipo: "" }, { tipo: "Doméstica" }) > 0);
    assert.ok(cmp({ tipo: "A" }, { tipo: "B" }) < 0);
  });
  it("posição usa a função getPos injetada", () => {
    const cmp = critPosicao((t) => t.pos);
    assert.ok(cmp({ pos: 1 }, { pos: 2 }) < 0);
    assert.ok(cmp({ pos: 2 }, { pos: 1 }) > 0);
  });
});

describe("montarComparador", () => {
  it("concluídas por último; desempates seguem os critérios em ordem", () => {
    const cmp = montarComparador((t) => t.feita, [critNome()]);
    assert.ok(cmp({ feita: 0, nome: "A" }, { feita: 1, nome: "Z" }) < 0); // pendente antes de concluída
    assert.ok(cmp({ feita: 1, nome: "A" }, { feita: 1, nome: "B" }) < 0);
    assert.strictEqual(cmp({ feita: 0, nome: "A" }, { feita: 0, nome: "A" }), 0);
  });
  it("para no primeiro critério que decide", () => {
    const cmp = montarComparador(() => 0, [critVencimento(), critNome()]);
    assert.ok(cmp({ venc: "2026-01-01", nome: "Z" }, { venc: "2026-01-02", nome: "A" }) < 0);
  });
});

describe("criteriosPara", () => {
  it("cada modo monta a sequência certa de critérios", () => {
    assert.equal(criteriosPara("manual", {}).length, 4);
    assert.equal(criteriosPara("rotina", {}).length, 4);
    assert.equal(criteriosPara("tipo", {}).length, 4);
    assert.equal(criteriosPara("venc", {}).length, 3);
    assert.equal(criteriosPara("nome", {}).length, 1);
    assert.equal(criteriosPara("prioridade", {}).length, 3);
  });
});
