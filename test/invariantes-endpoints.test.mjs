// A1 · Invariante: todo endpoint /api/... chamado pelo front tem rota correspondente no servidor.
import test from "node:test";
import assert from "node:assert/strict";
import { endpointsDoFront, rotasDoServidor } from "./_util/varredura.mjs";

const front = endpointsDoFront();
const { exatas, prefixos } = rotasDoServidor();
const temRota = (e) => exatas.has(e) || [...prefixos].some((p) => e.startsWith(p) || (e + "/").startsWith(p));

test("endpoints: a varredura encontrou rotas e chamadas (sanidade)", () => {
  assert.ok(exatas.size >= 20, "rotas exatas: " + exatas.size);
  assert.ok(front.size >= 20, "endpoints do front: " + front.size);
});

test("endpoints: nenhuma chamada do front aponta para rota inexistente", () => {
  const orfaos = [...front.keys()].filter((e) => !temRota(e)).map((e) => e + "  ←  " + [...front.get(e)].join(", "));
  assert.deepEqual(orfaos, []);
});

test("endpoints: /api/auth e /api/sair são tratados no worker (login e logout)", () => {
  assert.ok(exatas.has("/api/auth") && exatas.has("/api/sair"));
});
