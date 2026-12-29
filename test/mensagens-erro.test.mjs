import test from "node:test";
import assert from "node:assert/strict";
import { classificarErro, mensagemAmiga } from "../src/util.js";
import { humanizaErro } from "../public/js/lib/erro-humano.js";

test("classifica as categorias técnicas conhecidas", () => {
  assert.equal(classificarErro("API rate limit exceeded"), "limite");
  assert.equal(classificarErro("Request timeout"), "demora");
  assert.equal(classificarErro("fetch failed"), "rede");
  assert.equal(classificarErro("Unauthorized access"), "permissao");
  assert.equal(classificarErro("object_not_found"), "nao_encontrado");
  assert.equal(classificarErro("validation_error: bad body"), "envio");
  assert.equal(classificarErro("uma mensagem humana qualquer"), "");
});

test("mensagemAmiga converte erros crus em frases calmas", () => {
  assert.equal(mensagemAmiga(new Error("API rate limit exceeded")), "Muitas tentativas seguidas; aguarde um instante e tente de novo.");
  assert.equal(mensagemAmiga("fetch failed"), "Não consegui alcançar o servidor de dados agora; tente de novo quando a conexão estiver melhor.");
  assert.equal(mensagemAmiga(""), "Não foi possível concluir agora; tente novamente em instantes.");
  assert.equal(mensagemAmiga("", "fallback local"), "fallback local");
  assert.equal(mensagemAmiga("Senha incorreta"), "Senha incorreta"); // curta e legível é preservada
});

test("frases amigas atravessam a humanização do front sem virar genérico", () => {
  assert.equal(humanizaErro(429, mensagemAmiga("rate_limit")), mensagemAmiga("rate_limit"));
  assert.equal(humanizaErro(400, mensagemAmiga("validation_error")), mensagemAmiga("validation_error"));
  assert.equal(humanizaErro(403, mensagemAmiga("Unauthorized")), mensagemAmiga("Unauthorized"));
});
