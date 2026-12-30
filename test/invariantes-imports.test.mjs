// Regra de importação: chamar uma função compartilhada sem importá-la quebra a tela em tempo de execução
// (foi o que aconteceu com “atrasada” na aba Tarefas). O teste pega o uso direto e como callback.
import test from "node:test";
import assert from "node:assert/strict";
import { PUBLIC, listar, ler, rel } from "./_util/varredura.mjs";

const AJUDANTES = [
  "atrasada", "situacao", "emBreve", "ehManut", "ehRotina", "feitaHoje",
  "nomeCiclo", "rotuloRepete", "noMeuDia", "temColuna", "tiposFormulario", "porId", "troca",
];

// Comentários e strings podem citar o nome sem usar a função — só o código conta.
const semComentarios = (txt) => txt
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\/\/[^\n]*/g, "")
  .replace(/"(?:\\.|[^"\\])*"/g, '""')
  .replace(/'(?:\\.|[^'\\])*'/g, "''")
  .replace(/`(?:\\.|[^`\\])*`/g, "``");

test("funções compartilhadas chamadas em public/js estão importadas ou definidas no arquivo", () => {
  const problemas = [];
  for (const arq of listar(PUBLIC, ".js")) {
    const fonte = ler(arq);
    const codigo = semComentarios(fonte);
    for (const nome of AJUDANTES) {
      // chamada direta: atrasada(...)  ·  referência como callback: .filter(atrasada) / , atrasada)
      const usa = new RegExp(`(?<![\\w$.])${nome}\\s*(?:\\(|[,)])`).test(codigo);
      if (!usa) continue;
      const importa = new RegExp(`import\\s+\\{[^}]*\\b${nome}\\b`).test(fonte);
      const define = new RegExp(`(?:const|let|function)\\s+${nome}\\b`).test(fonte);
      // parâmetro de função/callback com o mesmo nome (ex.: (t, nomeCiclo) => ...): vale como definição local
      const parametro = new RegExp(`\\((?:[^()\\n]*\\b${nome}\\b[^()\\n]*)\\)\\s*(?:=>|\\{)`).test(codigo);
      if (!importa && !define && !parametro) problemas.push(`${rel(arq)}: ${nome}() sem import`);
    }
  }
  assert.deepEqual(problemas, []);
});
