// Gera a lista oficial de assets que o Service Worker pré-cacheará (public/sw.js).
// Varre a pasta public/ no build/deploy e substitui apenas o bloco marcado entre
// "// >>> [sw-assets]" e "// <<< [sw-assets]" no sw.js. Assim nunca mais falta
// arquivo na lista (ex.: /dados, js/dados/*, lib/sincronizar.js etc.).
//
// Uso:
//   node scripts/gerar-sw-assets.mjs          → regenera o bloco no public/sw.js
//   node scripts/gerar-sw-assets.mjs --check  → confere se o bloco está atualizado (CI); sai 1 se houver diferença
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, "..");
// Aceita --public=<pasta>: usado pelo build para calcular a lista dentro de dist/,
// sem mudar a fonte (public/sw.js continua sendo a referência dos devs).
const argPublic = process.argv.find((a) => a.startsWith("--public="));
const publicDir = argPublic ? resolve(raiz, argPublic.slice("--public=".length)) : resolve(raiz, "public");
const swPath = resolve(publicDir, "sw.js");

// Páginas conhecidas (rota limpa -> arquivo .html). Entram primeiro, na ordem abaixo.
const PAGINAS = ["foco", "tarefas", "tempo", "reino", "leitura", "estudo", "pedal", "dados"];
// Extras fixos logo após as páginas (antes do restante, que é ordenado alfabeticamente).
const EXTRAS = ["/manifest.json", "/icon-192.png", "/icon-512.png", "/icon.svg"];

/** Lista todos os arquivos dentro de public/ como caminhos absolutos de URL ("/js/..."), recursivamente. */
function varrer(dir) {
  const out = [];
  for (const nome of readdirSync(dir)) {
    const p = resolve(dir, nome);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...varrer(p));
    else out.push(p);
  }
  return out;
}

/** Monta a lista definitiva de assets (sem /sw.js; ele é baixado fora do cache). */
function montarAssets() {
  const arquivos = varrer(publicDir)
    .map((p) => "/" + relative(publicDir, p).split(/[\\/]/).join("/"))
    .filter((u) => u !== "/sw.js" && !u.toLowerCase().endsWith(".map"));
  const conj = new Set(arquivos);

  const paginas = [];
  for (const nome of PAGINAS) {
    const rota = "/" + nome;
    if (conj.has(rota + ".html")) paginas.push(rota); // a rota limpa é a que vale offline
  }
  const extras = EXTRAS.filter((e) => conj.has(e));
  const resto = arquivos
    .filter((u) => !paginas.includes(u) && !extras.includes(u))
    .sort((a, b) => a.localeCompare(b, "en"));

  return [...paginas, ...extras, ...resto];
}

/** Formata o bloco que vai entrar no sw.js (uma entrada por linha). */
function formatarBloco(lista) {
  const itens = lista.map((u) => '  "' + u + '",').join("\n");
  return [
    '// >>> [sw-assets] bloco gerado por scripts/gerar-sw-assets.mjs — não editar à mão >>>',
    'const ASSETS = [',
    itens,
    '];',
    '// <<< [sw-assets] fim do bloco gerado <<<',
  ].join("\n");
}

/** Substitui (ou instala) o bloco de assets no conteúdo do sw.js.
 *  A região removida vai do início da marca "// >>>" até o fim da linha da marca
 *  "// <<<", mais qualquer quebra de linha extra logo em seguida — assim a função é
 *  idempotente mesmo se o arquivo já tiver sido mexido à mão ou tiver linhas em
 *  branco diferentes. */
function aplicar(swTexto, blocoNovo) {
  const ini = swTexto.indexOf("// >>> [sw-assets]");
  const fim = swTexto.indexOf("// <<< [sw-assets]", ini);
  if (ini === -1 || fim === -1 || fim < ini) {
    throw new Error("O public/sw.js precisa das marcas \"// >>> [sw-assets]\" e \"// <<< [sw-assets]\".");
  }
  let corte = swTexto.indexOf("\n", fim);
  corte = corte === -1 ? swTexto.length : corte + 1;
  while (swTexto[corte] === "\n") corte++; // evita pilhas de linhas vazias
  return swTexto.slice(0, ini) + blocoNovo + "\n\n" + swTexto.slice(corte);
}

const modoCheck = process.argv.includes("--check");
const atual = readFileSync(swPath, "utf8");
const lista = montarAssets();
const bloco = formatarBloco(lista);
const novo = aplicar(atual, bloco);

if (modoCheck) {
  if (novo !== atual) {
    console.error("❌ public/sw.js está desatualizado. Rode: npm run sw:assets");
    process.exit(1);
  }
  console.log("✅ Bloco de assets do sw.js está atualizado (" + lista.length + " entradas).");
} else {
  writeFileSync(swPath, novo, "utf8");
  console.log("✅ public/sw.js atualizado: " + lista.length + " assets pré-cacheados.");
}
