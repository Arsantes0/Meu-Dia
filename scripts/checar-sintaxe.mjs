// Verificação de sintaxe dos JavaScripts entregues aos navegadores (não usa bundler).
// Faz o parse em dois modos — módulo ES e script clássico — e só reprova o arquivo
// que falhar nos dois (evita falsos positivos por diferenças de gramática entre modos).
// Roda com: npm run check:js  (equivale a node --experimental-vm-modules scripts/checar-sintaxe.mjs)
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as vm from "node:vm";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function varrer(dir) {
  const out = [];
  for (const nome of readdirSync(dir)) {
    const p = resolve(dir, nome);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...varrer(p));
    else if (nome.endsWith(".js") || nome.endsWith(".mjs")) out.push(p);
  }
  return out;
}

const arquivos = [...varrer(resolve(raiz, "public")), ...varrer(resolve(raiz, "src")), ...varrer(resolve(raiz, "scripts")), ...varrer(resolve(raiz, "test"))];

let erros = 0;
for (const f of arquivos) {
  const codigo = readFileSync(f, "utf8");
  let modOk = false;
  let scrOk = false;
  let errMod = null;
  let errScr = null;
  try { new vm.SourceTextModule(codigo, { filename: f, sourceType: "module" }); modOk = true; } catch (e) { errMod = e; }
  if (!modOk) {
    try { new vm.Script(codigo, { filename: f }); scrOk = true; } catch (e) { errScr = e; }
  }
  if (!modOk && !scrOk) {
    erros++;
    const msg = String((errScr && errScr.message) || (errMod && errMod.message) || "erro desconhecido");
    console.error("✗ " + f.replace(raiz + "/", "") + ": " + msg.split("\n")[0]);
  }
}

if (erros) {
  console.error(`❌ ${erros} arquivo(s) com erro de sintaxe.`);
  process.exit(1);
} else {
  console.log(`✓ Sintaxe OK em ${arquivos.length} arquivos.`);
}
