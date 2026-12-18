// Catálogo de linha de base (A1). Só LÊ o projeto e grava dois arquivos em test/fixtures/:
//   chaves-localstorage.json  → registro central das chaves de localStorage/sessionStorage (congeladas)
//   linha-de-base.json        → fotografia do projeto: linhas por arquivo, endpoints, rotas, menu
// Uso:  node scripts/catalogar.mjs          (regrava)   |   npm run catalogar
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PUBLIC, SRC, RAIZ, listar, ler, rel, varrerChaves, endpointsDoFront, rotasDoServidor, menuDe } from "../test/_util/varredura.mjs";

const fix = resolve(RAIZ, "test", "fixtures");
mkdirSync(fix, { recursive: true });

const { chaves, dinamicas } = varrerChaves();
writeFileSync(resolve(fix, "chaves-localstorage.json"), JSON.stringify({
  aviso: "Registro congelado. Renomear/remover chave quebra dados já salvos nos aparelhos. Chave nova: rode `npm run catalogar` e revise o diff.",
  chaves, dinamicas,
}, null, 2) + "\n");

const linhas = {};
for (const f of [...listar(PUBLIC, ".js"), ...listar(PUBLIC, ".css"), ...listar(PUBLIC, ".html"), ...listar(SRC, ".js")])
  linhas[rel(f)] = ler(f).split("\n").length;
const por = (pref, ext) => Object.entries(linhas).filter(([k]) => k.startsWith(pref) && k.endsWith(ext)).reduce((a, [, n]) => a + n, 0);
const ends = endpointsDoFront(), rotas = rotasDoServidor();
const paginas = listar(PUBLIC, ".html").map((f) => rel(f).replace("public/", ""));
writeFileSync(resolve(fix, "linha-de-base.json"), JSON.stringify({
  totais: { jsPublic: por("public/", ".js"), cssPublic: por("public/", ".css"), htmlPublic: por("public/", ".html"), jsServidor: por("src/", ".js"), arquivosJs: Object.keys(linhas).filter((k) => k.endsWith(".js")).length },
  paginas,
  // B2: o menu agora vive em public/menu.js (fonte única), não mais copiado nos HTMLs.
  menu: [...ler(resolve(PUBLIC, "menu.js")).matchAll(/\[\s*"(\/[^"]+)"\s*,\s*"([^"]+)"\s*\]/g)].map((m) => m[1]),
  endpointsDoFront: [...ends.keys()].sort(),
  rotasDoServidor: { exatas: [...rotas.exatas].sort(), prefixos: [...rotas.prefixos].sort() },
  linhasPorArquivo: linhas,
}, null, 2) + "\n");
console.log(`✓ ${Object.keys(chaves).length} chaves, ${ends.size} endpoints, ${Object.keys(linhas).length} arquivos catalogados.`);
