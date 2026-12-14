import test from "node:test";
import assert from "node:assert/strict";
import { aplicarPlacarNuvem, estadoDias, faltamParaMeta, lerDias, melhorSequencia, placarDoDia, mensagemConclusao, mensagemPainel, minutosAteFimDoDia, porDia, rotuloRestante, semana, sequencia } from "../public/js/lib/impulso.js";

// stub mínimo de localStorage para as funções que gravam no aparelho (os outros testes não tocam em armazenamento)
globalThis.localStorage ??= (() => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
})();

// 2026-12-12 é sábado; a semana começa na segunda (2026-12-07)
const HOJE = "2026-12-12";

test("porDia junta 'última vez' das tarefas com o registro local (vale o maior)", () => {
  const m = porDia([{ ultima: "2026-12-12" }, { ultima: "2026-12-12" }, { ultima: "2026-12-11" }], { "2026-12-11": 3, "2026-12-10": 1 });
  assert.deepEqual(m, { "2026-12-12": 2, "2026-12-11": 3, "2026-12-10": 1 });
});

test("sequência: hoje feito conta hoje; sem hoje, conta até ontem e fica em risco", () => {
  const m = { "2026-12-12": 1, "2026-12-11": 2, "2026-12-10": 1, "2026-12-08": 4 };
  assert.deepEqual(sequencia(m, HOJE), { n: 3, feitoHoje: true, emRisco: false });
  delete m["2026-12-12"];
  assert.deepEqual(sequencia(m, HOJE), { n: 2, feitoHoje: false, emRisco: true });
  assert.deepEqual(sequencia({}, HOJE), { n: 0, feitoHoje: false, emRisco: false });
  assert.deepEqual(sequencia({ "2026-12-09": 1 }, HOJE), { n: 0, feitoHoje: false, emRisco: false }); // quebrou ontem
});

test("melhorSequencia acha o maior trecho de dias seguidos", () => {
  assert.equal(melhorSequencia({ "2026-12-01": 1, "2026-12-02": 1, "2026-12-03": 1, "2026-12-05": 1, "2026-12-06": 1 }), 3);
  assert.equal(melhorSequencia({}), 0);
});

test("semana compara com a anterior no mesmo ponto (segunda a domingo)", () => {
  // atual: seg 07..sáb 12; anterior: seg 30/11..sáb 05/12
  const m = { "2026-12-07": 2, "2026-12-09": 3, "2026-12-12": 1, "2026-11-30": 1, "2026-12-02": 2, "2026-12-06": 5 };
  const s = semana(m, HOJE);
  assert.equal(s.atual, 6);
  assert.equal(s.anteriorAteAqui, 3); // domingo 06/12 ainda não conta: hoje é sábado
  assert.equal(s.anteriorTotal, 8);
  assert.equal(s.delta, 3);
  assert.equal(s.dias.length, 7);
  assert.equal(s.dias[5].hoje, true);
  assert.equal(s.dias[6].futuro, true);
});

test("fim do dia e rótulos", () => {
  const min = minutosAteFimDoDia(new Date("2026-12-12T23:00:00Z")); // 20:00 em São Paulo
  assert.equal(min, 240);
  assert.equal(rotuloRestante(240), "4h");
  assert.equal(rotuloRestante(325), "5h25");
  assert.equal(rotuloRestante(40), "40 min");
});

test("mensagens: risco, primeira do dia, marco, dia fechado", () => {
  const risco = { n: 12, feitoHoje: false, emRisco: true };
  assert.match(mensagemPainel({ seq: risco, feitas: 0, total: 5, restante: "4h" }), /12 dias seguidos.*4h/);
  const ok = { n: 7, feitoHoje: true, emRisco: false };
  assert.match(mensagemPainel({ seq: ok, feitas: 2, total: 5, restante: "4h" }), /Faltam 3 tarefas/);
  assert.match(mensagemPainel({ seq: risco, feitas: 7, total: 23, restante: "4h" }), /mais 10 tarefas/);
  assert.match(mensagemConclusao({ seq: ok, feitas: 4, total: 5, sem: null }), /Marco alcançado/);
  assert.match(mensagemConclusao({ seq: { n: 4, feitoHoje: true, emRisco: false }, feitas: 4, total: 5, sem: null }), /Sequência garantida: 4 dias seguidos/);
  assert.match(mensagemConclusao({ seq: ok, feitas: 5, total: 5, sem: null }), /Dia fechado/);
});

test("meta de 70%: conta vencem hoje + atrasadas, ignora futuras, sem data e extras", () => {
  const t = [
    { id: "a", ultima: HOJE, status: "Feito" },
    { id: "b", venc: HOJE, status: "A fazer" },
    { id: "c", venc: "2026-12-01", status: "A fazer" },
    { id: "d", venc: "2026-12-20", status: "A fazer" },
    { id: "e", status: "A fazer" },
    { id: "f", ultima: HOJE, venc: "2026-12-19", status: "A fazer" },
  ];
  assert.deepEqual(placarDoDia(t, HOJE, ["f"]), { feitas: 1, total: 3 });
  assert.equal(faltamParaMeta(7, 23), 10); // 70% de 23 = 17
  assert.equal(faltamParaMeta(7, 10), 0);
  assert.equal(faltamParaMeta(6, 10), 1);
});

test("estadoDias: regra antiga antes do início, 70% depois, dia livre não quebra", () => {
  const e = estadoDias({ "2026-12-08": 1, "2026-12-10": 5 }, {
    "2026-12-09": { f: 7, t: 10 }, "2026-12-10": { f: 0, t: 0 }, "2026-12-11": { f: 8, t: 10 }, "2026-12-12": { f: 6, t: 10 },
  }, "2026-12-09");
  assert.deepEqual(sequencia(e, HOJE), { n: 3, feitoHoje: false, emRisco: true });
  assert.equal(melhorSequencia(e), 3);
});

test("placar nuvem: funde os dois aparelhos (máximos, extras unidos, início mais antigo)", () => {
  // estado local pré-existente neste aparelho
  localStorage.setItem("impulso_dias", JSON.stringify({ "2026-12-10": { f: 7, t: 8, x: ["loc1"] }, "2026-12-11": { f: 1, t: 4 } }));
  localStorage.setItem("impulso_meta_desde", "2026-12-05");
  const mudou = aplicarPlacarNuvem({ desde: "2026-12-01", dias: { "2026-12-10": { f: 5, t: 9, x: ["srv1"] }, "2026-12-12": { f: 3, t: 6 } } });
  assert.equal(mudou, true);
  const d = lerDias();
  assert.deepEqual(d["2026-12-10"], { f: 7, t: 9, x: ["srv1", "loc1"] }); // máximos + união dos extras
  assert.deepEqual(d["2026-12-11"], { f: 1, t: 4 }); // preservado como estava
  assert.deepEqual(d["2026-12-12"], { f: 3, t: 6 }); // dia novo veio da nuvem
  assert.equal(JSON.parse(localStorage.getItem("impulso_meta_desde")), "2026-12-01"); // o mais antigo vence
  // repetir a mesma sincronização não muda nada
  assert.equal(aplicarPlacarNuvem({ desde: "2026-12-01", dias: { "2026-12-10": { f: 5, t: 9, x: ["srv1"] }, "2026-12-12": { f: 3, t: 6 } } }), false);
  // lixo é ignorado sem quebrar
  assert.equal(aplicarPlacarNuvem(null), false);
  assert.equal(aplicarPlacarNuvem({ dias: [] }), false);
});

test("estadoDias preenche lacunas como livres e não derruba a sequência", () => {
  // desde=05/12, hoje=12/12: dias perdidos (09 a 11) entram como livres; ontem garantido segue contando
  const e = estadoDias({}, { "2026-12-08": { f: 1, t: 1 } }, "2026-12-05", "2026-12-12");
  assert.equal(e["2026-12-11"], "livre");
  assert.equal(e["2026-12-10"], "livre");
  assert.equal(e["2026-12-09"], "livre");
  assert.equal(e["2026-12-08"], 1);
  assert.equal(e["2026-12-12"], undefined); // hoje continua descoberto (pode ser quebrado)
  assert.deepEqual(sequencia(e, "2026-12-12"), { n: 1, feitoHoje: false, emRisco: true });
  // dia registrado ABAIXO da meta segue quebrando a sequência (não vira "livre")
  const e2 = estadoDias({}, { "2026-12-08": { f: 1, t: 1 }, "2026-12-11": { f: 0, t: 4 } }, "2026-12-05", "2026-12-12");
  assert.equal(e2["2026-12-11"], undefined);
  assert.deepEqual(sequencia(e2, "2026-12-12"), { n: 0, feitoHoje: false, emRisco: false });
  // sem o parâmetro "hoje", o preenchimento não roda (chamadas antigas continuam válidas)
  const e3 = estadoDias({}, { "2026-12-08": { f: 1, t: 1 } }, "2026-12-05");
  assert.equal(e3["2026-12-11"], undefined);
});
