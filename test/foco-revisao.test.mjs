// Testes da Revisão Semanal (public/js/foco/revisao.js) — Fase 13 · Projeto Foco.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ETAPAS, semanaInicio, novoRascunho, normalizarConclusao, statusRevisao, criarRevisao,
} from "../public/js/foco/revisao.js";

/** Storage local falso em memória (mesma API do localStorage). */
const mkStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _dump: () => Object.fromEntries(m),
  };
};

test("semanaInicio retorna a segunda da semana (qualquer dia)", () => {
  assert.equal(semanaInicio("2026-12-14"), "2026-12-14"); // segunda
  assert.equal(semanaInicio("2026-12-15"), "2026-12-14"); // terça
  assert.equal(semanaInicio("2026-12-13"), "2026-12-07"); // domingo pertence à anterior
});

test("pausar e retomar: fechar no meio não perde nada", async () => {
  const store = mkStorage();
  let hoje = "2026-12-14";
  const chamar = async () => ({ config: {} });
  const rev = criarRevisao({ getHoje: () => hoje, chamar, storage: store });
  await rev.carregar();                        // monta o rascunho alinhado à semana
  const r = rev.rascunho();
  assert.equal(r.semanaIni, "2026-12-14");

  rev.setTexto(0, "Entreguei X e ajudei Y");
  rev.irPara(1);
  rev.setTexto(1, "Reduzir reuniões");

  // ...fechou o app. Nova fábrica, mesmo armazenamento:
  const rev2 = criarRevisao({ getHoje: () => hoje, chamar, storage: store });
  await rev2.carregar();
  const r2 = rev2.rascunho();
  assert.equal(r2.textos.revisar, "Entreguei X e ajudei Y");
  assert.equal(r2.textos.ajustar, "Reduzir reuniões");
  assert.equal(r2.etapa, 1);
  assert.match(statusRevisao(r2, null).rotulo, /Em andamento — etapa 2 de 3/);
});

test("concluir grava na configuração geral, preserva o resto e zera o rascunho", async () => {
  const store = mkStorage();
  const chamadas = [];
  let configGlobal = { metas: { Estudo: 60 }, checkins: { "2026-12-14": { e: 4 } } };
  const chamar = async (url, corpo, metodo) => {
    chamadas.push({ url, corpo, metodo });
    if (metodo === "PUT") { configGlobal = corpo; return { ok: true }; }
    return { config: JSON.parse(JSON.stringify(configGlobal)) };
  };
  const rev = criarRevisao({ getHoje: () => "2026-12-14", chamar, storage: store });
  await rev.carregar();
  rev.setTexto(0, "Andou bem: entregas");
  rev.setTexto(1, "Ajuste: menos interrupções");
  rev.setTexto(2, "Semana produtiva");
  const res = await rev.concluir();
  assert.equal(res.ok, true);
  const put = chamadas.find((c) => c.metodo === "PUT");
  assert.equal(put.corpo.metas.Estudo, 60);                     // preserva outros blocos
  assert.equal(put.corpo.checkins["2026-12-14"].e, 4);          // preserva check-ins
  assert.deepEqual(put.corpo.revisoesSemanais["2026-12-14"], {
    feitos: ["Andou bem: entregas"], ajustes: "Ajuste: menos interrupções", frase: "Semana produtiva", feitoEm: "2026-12-14",
  });
  assert.equal(store._dump()["foco_revisao_rascunho_v1"], undefined);   // rascunho local consumido
  assert.equal(rev.registroDaSemana().frase, "Semana produtiva");
  assert.equal(statusRevisao(null, rev.registroDaSemana()).chave, "pronta");
});

test("rascunho vazio não conclui (bloqueio honesto) e erro fica visível só se rede falhar", async () => {
  const rev = criarRevisao({
    getHoje: () => "2026-12-14",
    chamar: async () => ({ config: {} }),
    storage: mkStorage(),
  });
  await rev.carregar();
  const res = await rev.concluir();
  assert.equal(res.ok, false);
  assert.equal(res.motivo, "vazio");
  assert.equal(normalizarConclusao(novoRascunho("2026-12-14")), null);
});

test("virada de semana aposenta o rascunho antigo sem mexer nos registros passados", async () => {
  const store = mkStorage();
  let hoje = "2026-12-14";
  const cfgBase = { revisoesSemanais: { "2026-12-07": { feitos: ["x"], ajustes: "", frase: "", feitoEm: "2026-12-13" } } };
  const chamar = async () => ({ config: JSON.parse(JSON.stringify(cfgBase)) });
  const rev = criarRevisao({ getHoje: () => hoje, chamar, storage: store });
  await rev.carregar();
  rev.setTexto(0, "texto da semana atual");
  // passa o tempo... nova semana:
  hoje = "2026-12-21";
  const rev2 = criarRevisao({ getHoje: () => hoje, chamar, storage: store });
  await rev2.carregar();
  assert.equal(rev2.rascunho().semanaIni, "2026-12-21");
  assert.equal(rev2.rascunho().textos.revisar, "");               // começou do zero
  assert.equal(rev2.historico()[0].semanaIni, "2026-12-07");      // passado intacto
});
