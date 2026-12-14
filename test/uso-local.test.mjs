// Testes da medição LOCAL de uso (public/js/lib/uso.js) — Fase 1 · Projeto Foco.
// Rodam com node:test antigo (sem describe/it) e não dependem de fuso/host:
// os instantâneos usam offsets explícitos (-03:00 = horário de Brasília).
import test from "node:test";
import assert from "node:assert/strict";
import { dataDe, hojeSP, registrarAcao, lerLog, ehDiaAtivo, minutosAtePrimeiraAcao, sequenciaAtiva, resumoUso, horasDoDia } from "../public/js/lib/uso.js";
import { somaDias } from "../public/js/lib/datas.js";

// stub mínimo de localStorage (mesmo padrão usado em impulso.test.mjs)
globalThis.localStorage ??= (() => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
})();
const limparLS = () => globalThis.localStorage.clear();

const TS_0845 = new Date("2026-12-14T08:45:00-03:00").getTime();
const TS_2200 = new Date("2026-12-14T22:00:00-03:00").getTime();
const TS_2201 = new Date("2026-12-14T22:00:01-03:00").getTime();
const TS_ANO_NOVO = new Date("2026-01-01T00:30:00-03:00").getTime();
const TS_VIRADA = new Date("2025-12-31T23:30:00-03:00").getTime();

test("dia sem registro: não ativo e sem tempo até a primeira ação", () => {
  assert.equal(ehDiaAtivo(undefined), false);
  assert.equal(ehDiaAtivo({}), false);
  assert.equal(ehDiaAtivo({ pri: null, ult: null, n: 0 }), false);
  assert.equal(minutosAtePrimeiraAcao(undefined), null);
  assert.equal(minutosAtePrimeiraAcao({ n: 3 }), null);
});

test("primeira ação pela manhã: dia ativo e minutos desde a meia-noite", () => {
  const e = { pri: new Date(TS_0845).toISOString() };
  assert.equal(ehDiaAtivo(e), true);
  assert.equal(minutosAtePrimeiraAcao(e), 8 * 60 + 45); // 525 min
});

test("fronteira das 22h: inclusive à noite; depois, o dia não conta", () => {
  assert.equal(ehDiaAtivo({ pri: new Date(TS_2200).toISOString() }), true);  // até as 22h: vale
  assert.equal(ehDiaAtivo({ pri: new Date(TS_2201).toISOString() }), false); // 22h00min01s: fora
  // pode ser ajustado (limite parametrizável) — conferindo o parâmetro extra:
  assert.equal(ehDiaAtivo({ pri: new Date(TS_2201).toISOString() }, 23), true);
});

test("datas viram calendário civil de São Paulo (virada de ano sem surpresas)", () => {
  assert.equal(dataDe(TS_ANO_NOVO), "2026-01-01");
  assert.equal(dataDe(TS_VIRADA), "2025-12-31");
  assert.equal(minutosAtePrimeiraAcao({ pri: new Date(TS_ANO_NOVO).toISOString() }), 30);
  assert.equal(minutosAtePrimeiraAcao({ pri: new Date(TS_VIRADA).toISOString() }), 23 * 60 + 30);
  // véspera de réveillon dentro do prazo conta; depois das 22h, não
  const vesperaOk = { pri: new Date("2025-12-31T21:30:00-03:00").toISOString() };
  const vesperaTarde = { pri: new Date("2025-12-31T23:30:00-03:00").toISOString() };
  assert.equal(ehDiaAtivo(vesperaOk), true);
  assert.equal(ehDiaAtivo(vesperaTarde), false);
});

test("registrarAcao persiste após recarga, mantém a primeira hora e acumula contagem", () => {
  limparLS();
  const d1 = registrarAcao(TS_0845);
  const d2 = registrarAcao(new Date("2026-12-14T19:00:00-03:00").getTime());
  assert.equal(new Date(d1.pri).getTime(), TS_0845); // a PRIMEIRA ação preserva o instante original
  assert.equal(d2.n, 2);                              // duas ações no mesmo dia
  assert.equal(new Date(d2.ult).getTime(), new Date("2026-12-14T19:00:00-03:00").getTime());
  const salvo = lerLog()["2026-12-14"];               // relida como se fosse outra visita à página
  assert.equal(salvo.n, 2);
  assert.equal(new Date(salvo.pri).getTime(), TS_0845);
});

test("cada dia entra na sua própria chave", () => {
  limparLS();
  const hoje = hojeSP();
  const ontem = somaDias(hoje, -1);
  registrarAcao(new Date(ontem + "T09:00:00-03:00").getTime());   // dia D-1
  registrarAcao(new Date(hoje + "T09:00:00-03:00").getTime());    // dia D
  const log = lerLog();
  assert.deepEqual(Object.keys(log).sort(), [ontem, hoje].sort());
  assert.equal(log[ontem].n, 1);
  assert.equal(log[hoje].n, 1);
});

test("poda automática: histórico além da retenção sai sozinho na próxima escrita", () => {
  limparLS();
  const hoje = hojeSP();
  const muitoAntiga = somaDias(hoje, -200);
  const recente = somaDias(hoje, -5);
  const log = {};
  log[muitoAntiga] = { pri: hoje + "T08:00:00-03:00", ult: hoje + "T08:00:00-03:00", n: 1 };
  log[recente] = { pri: hoje + "T08:00:00-03:00", ult: hoje + "T08:00:00-03:00", n: 1 };
  globalThis.localStorage.setItem("uso_dias", JSON.stringify(log));
  registrarAcao(Date.now()); // qualquer escrita reaproveita a poda
  const depois = lerLog();
  assert.equal(depois[muitoAntiga], undefined); // >120 dias: fora
  assert.ok(depois[recente]);                   // dentro da janela: fica
});

test("sequência atual: conta dias seguidos ativos; dia em aberto não quebra a série", () => {
  const hoje = hojeSP();
  const mk = (offset) => { const d = somaDias(hoje, offset); return { [d]: { pri: d + "T08:00:00-03:00", ult: d + "T08:00:00-03:00", n: 1 } }; };
  const logA = Object.assign({}, mk(-3), mk(-2), mk(-1), mk(0));
  assert.equal(sequenciaAtiva(logA, hoje), 4);         // quatro dias seguidos, hoje incluído
  const logB = Object.assign({}, mk(-3), mk(-2), mk(-1));
  assert.equal(sequenciaAtiva(logB, hoje), 3);         // hoje ainda em aberto: mede até ontem
  const logC = Object.assign({}, mk(-4), mk(-3));      // dois dias, mas quebrados antes de ontem
  assert.equal(sequenciaAtiva(logC, hoje), 0);
});

test("resumoUso: contagens, percentual e mediana sobre a janela pedida", () => {
  const hoje = hojeSP();
  const L = {};
  const colocar = (log, off, hora) => { const d = somaDias(hoje, off); log[d] = { pri: d + hora, ult: d + hora, n: 1 }; };
  // todas as horas em horário de Brasília (-03:00), explícito
  colocar(L, 0, "T08:00:00-03:00");   // hoje, ativo
  colocar(L, -1, "T09:00:00-03:00");  // ativo
  colocar(L, -2, "T23:30:00-03:00");  // registrado tarde da noite: NÃO conta como ativo
  colocar(L, -3, "T10:00:00-03:00");  // ativo
  colocar(L, -4, "T07:00:00-03:00");  // ativo
  const r = resumoUso({ log: L, hoje, janela: 7 });
  assert.equal(r.registrados, 5);
  assert.equal(r.ativos, 4);
  assert.equal(r.pctAtivos, Math.round((4 / 7) * 100)); // % da janela inteira (north-star)
  assert.equal(r.sequenciaAtual, 2);                    // hoje + ontem; anteontem foi tarde demais
  // tempos dos dias ativos: [480, 540, 600, 420] -> ordenado [420,480,540,600] -> (480+540)/2 = 510
  assert.equal(r.medianaMinutosAtePrimeira, 510);
  const vazio = resumoUso({ log: {}, hoje, janela: 14 });
  assert.equal(vazio.registrados, 0);
  assert.equal(vazio.ativos, 0);
  assert.equal(vazio.medianaMinutosAtePrimeira, null);
});

test("buckets horários (hr): conta ações por hora de SP e alimenta a Faixa do Dia", () => {
  limparLS();
  const D0 = "2026-12-14"; // dia fixo para não depender do relógio
  const mk = (hhmm) => new Date(D0 + "T" + hhmm + ":00-03:00").getTime();
  registrarAcao(mk("08:10")); // hora 8 → 1
  registrarAcao(mk("08:50")); // hora 8 → 2
  registrarAcao(mk("10:05")); // hora 10 → 1
  registrarAcao(mk("23:30")); // hora 23 → 1 (fora da janela-alvo da faixa, mas registrada)
  const log = lerLog();
  assert.equal(log[D0].n, 4);
  assert.equal(log[D0].hr["8"], 2);
  assert.equal(log[D0].hr["10"], 1);
  assert.equal(log[D0].hr["23"], 1);
  const hrs = horasDoDia({ log, hoje: D0 });
  assert.equal(hrs[8], 2);
  assert.equal(hrs[10], 1);
  assert.equal(hrs[23], 1);
  assert.equal(hrs[7], 0);
  // entradas antigas, sem hr, devolvem vetor zerado silenciosamente
  const legado = { "2026-12-13": { pri: "2026-12-13T08:00:00-03:00", ult: "2026-12-13T08:00:00-03:00", n: 1 } };
  assert.deepEqual(horasDoDia({ log: legado, hoje: "2026-12-13" }), Array(24).fill(0));
});
