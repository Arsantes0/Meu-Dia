// Build opcional do "Meu Dia": empacota cada página em um único JavaScript (menos
// requisições, minify e sourcemaps), copia os demais assets para dist/ e regenera a
// lista de pré-cache do Service Worker já dentro da pasta de saída.
//
//   Uso:  npm install --save-dev esbuild      (uma vez)
//         npm run build                       (gera dist/public)
//         → sirva dist/public como site; public/ continua intocado para desenvolver sem build
//
// Decisões documentadas: format IIFE + splitting:false => cada página traz as
// dependências inline (duplicação leve entre bundles, mas saídas determinísticas,
// sem nomes com hash, e cache do SW estável). comum.js permanece clássico (não entra).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import * as esbuild from "esbuild";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, "..");
const srcDir = resolve(raiz, "public");
const outDir = resolve(raiz, "dist", "public");

// Entradas: scripts principais referenciados nos HTMLs (comum.js fica fora por ser clássico)
const ENTRADAS = [
  "js/tarefas/main.js",
  "js/tempo/main.js",
  "js/reino/main.js",
  "js/leitura/main.js",
  "js/estudo/main.js",
  "js/dados/main.js",
  "js/foco/main.js",
  "js/pedal/main.js",
  "js/guia/main.js",
  "js/lembretes/main.js",
  "js/onboarding/checklist.js",
].map((p) => resolve(srcDir, p));

for (const e of ENTRADAS) if (!existsSync(e)) { console.error("Entrada não encontrada: " + e); process.exit(1); }

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// 1) Copiar tudo exceto .js que serão reescritos pelo bundler
//    (.css/.html/.png/.svg/.json/manifest/sw.js seguem intactos; além deles, comuns/menu/deslizar
//     são carregados por URL direta em runtime — comum.js e menu.js como scripts clássicos,
//     deslizar.js via import dinâmico — e precisam existir soltos no dist)
// o filter do cpSync recebe o caminho ABSOLUTO: compara pelo caminho relativo a public/
const SOLTOS = new Set(["comum.js", "menu.js", "sw.js", "js/lib/deslizar.js"]);
cpSync(srcDir, outDir, {
  recursive: true,
  filter: (origem) => !origem.endsWith(".js") || SOLTOS.has(relative(srcDir, origem).split(/[\\/]/).join("/")),
});

// 2) Minificar CSS no caminho da cópia
const cssArquivos = [];
(function varrer(dirAbs) {
  for (const nome of readdirSync(dirAbs)) {
    const p = resolve(dirAbs, nome);
    const st = statSync(p);
    if (st.isDirectory()) varrer(p);
    else if (nome.endsWith(".css")) cssArquivos.push(p);
  }
})(outDir);

for (const f of cssArquivos) {
  try {
    const r = esbuild.transformSync(readFileSync(f, "utf8"), { loader: "css", minify: true });
    writeFileSync(f, r.code, "utf8");
  } catch (e) {
    console.warn("CSS não minificado (" + f + "): " + e.message); // mantém a cópia original
  }
}

// 3) Bundles: um por entrada, sem compartilhamento entre páginas (saída determinística)
await esbuild.build({
  entryPoints: ENTRADAS,
  outdir: outDir,
  outbase: srcDir,
  bundle: true,
  minify: true,
  sourcemap: true,          // mapas externos: baixados apenas quando o devtools abre
  splitting: false,
  format: "iife",
  target: ["es2018"],
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "info",
});

// 4) Regenerar a lista de assets do Service Worker JÁ DENTRO de dist/
execSync(`node "${resolve(raiz, "scripts/gerar-sw-assets.mjs")}" --public="${outDir}"`, { stdio: "inherit" });

console.log("\n✅ Build concluído: " + outDir);
console.log("   Sirva essa pasta como site (ex.: wrangler, Netlify, Vercel apontando para dist/public).");
