// Checagem de consistência: colunas REAIS do Notion (produção + previews) × expectativas de src/colunas.js.
// Uso: NOTION_TOKEN=<token> node scripts/checar-colunas.mjs   (Node 18+, fora do deploy)
// Sai com código 1 se alguma coluna esperada estiver ausente ou com tipo errado — bom para rodar antes do deploy.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIAS, P, PE, PL, PRIORIDADES, PT, STATUS_ESTUDO, STATUS_LIVRO, STATUS_T, TIPOS_ESTUDO } from "../src/colunas.js";

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url))); // pasta do projeto
const TOKEN = process.env.NOTION_TOKEN;
if (!TOKEN) { console.error("Defina NOTION_TOKEN para rodar a checagem."); process.exit(2); }

// ---- o que cada base deve ter (nome da coluna + tipo) ----
const ESPERADO = {
  tempo: [
    { nome: P.titulo, tipo: "title" }, { nome: P.categoria, tipo: "select", opcoes: CATEGORIAS },
    { nome: P.data, tipo: "date" }, { nome: P.minutos, tipo: "number" },
  ],
  tarefas: [
    { nome: PT.nome, tipo: "title" }, { nome: PT.tipo, tipo: "select" }, { nome: PT.comodo, tipo: "multi_select" },
    { nome: PT.prioridade, tipo: "select", opcoes: PRIORIDADES }, { nome: PT.ciclo, tipo: "number" },
    { nome: PT.ultima, tipo: "date" }, { nome: PT.venc, tipo: "date" }, { nome: PT.status, tipo: "status" },
    { nome: PT.meuDia, tipo: "date" }, { nome: PT.ordem, tipo: "number" }, { nome: PT.rotina, tipo: "number" },
  ],
  leituraSessoes: [
    { nome: PL.sessTitulo, tipo: "title" }, { nome: PL.livro, tipo: "relation" }, { nome: PL.data, tipo: "date" },
    { nome: PL.paginas, tipo: "number" }, { nome: PL.minutos, tipo: "number" },
  ],
  leituraLivros: [
    { nome: PL.livroTitulo, tipo: "title" }, { nome: PL.autor, tipo: "rich_text" }, { nome: PL.totalPag, tipo: "number" },
    { nome: PL.status, tipo: "select", opcoes: STATUS_LIVRO }, { nome: PL.nota, tipo: "number" },
  ],
  estudoAssuntos: [
    { nome: PE.titulo, tipo: "title" }, { nome: PE.materia, tipo: "select" }, { nome: PE.status, tipo: "select", opcoes: STATUS_ESTUDO },
    { nome: PE.meta, tipo: "number" }, { nome: PE.prazo, tipo: "date" }, { nome: PE.prox, tipo: "date" },
    { nome: PE.revs, tipo: "number" }, { nome: PE.intervalo, tipo: "number" }, { nome: PE.facil, tipo: "number" },
  ],
  estudoSessoes: [
    { nome: PE.sTitulo, tipo: "title" }, { nome: PE.sData, tipo: "date" }, { nome: PE.sMin, tipo: "number" },
    { nome: PE.sAssunto, tipo: "relation" }, { nome: PE.sTipo, tipo: "select", opcoes: TIPOS_ESTUDO }, { nome: PE.sNota, tipo: "number" },
  ],
};

const BASES = [
  ["DB_TEMPO", "tempo"], ["DB_TAREFAS", "tarefas"],
  ["DB_LEITURA_SESSOES", "leituraSessoes"], ["DB_LEITURA_LIVROS", "leituraLivros"],
  ["DB_ESTUDO_ASSUNTOS", "estudoAssuntos"], ["DB_ESTUDO_SESSOES", "estudoSessoes"],
];

// Lê o wrangler.jsonc tolerando comentários (JSONC)
function limparComentarios(txt) {
  let out = "", i = 0, n = txt.length, emStr = false, esc = false;
  while (i < n) {
    const c = txt[i], d = txt[i + 1];
    if (esc) { out += c; esc = false; i++; continue; }
    if (c === '"') { emStr = !emStr; out += c; i++; continue; }
    if (emStr) { if (c === "\\") esc = true; out += c; i++; continue; }
    if (c === "/" && d === "/") { i += 2; while (i < n && txt[i] !== "\n") i++; continue; }
    if (c === "/" && d === "*") { i += 2; while (i < n - 1 && !(txt[i] === "*" && txt[i + 1] === "/")) i++; i += 2; continue; }
    out += c; i++;
  }
  return out;
}

const cfg = JSON.parse(limparComentarios(fs.readFileSync(path.join(RAIZ, "wrangler.jsonc"), "utf8")));
const varsProd = cfg.vars || {}, varsPrev = (cfg.previews && cfg.previews.vars) || {};

const api = async (pathName) => {
  const r = await fetch("https://api.notion.com/v1" + pathName, {
    headers: { Authorization: "Bearer " + TOKEN, "Notion-Version": "2025-09-03" },
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.json().catch(() => ({}))).message || r.statusText}`);
  return r.json();
};

// schema de um data source: Map nome -> { tipo, opcoes[] }
async function schemaDaBase(dbId) {
  const db = await api(`/databases/${dbId}`);
  const ds = (db.data_sources || [])[0];
  if (!ds) throw new Error("nenhum data source encontrado na base");
  const s = await api(`/data_sources/${ds.id}`);
  const mapa = new Map();
  for (const [nome, v] of Object.entries(s.properties || {})) {
    const op = v.select || v.multi_select || v.status;
    mapa.set(nome, { tipo: v.type, opcoes: op ? op.options.map((o) => o.name) : [] });
  }
  return mapa;
}

let erros = 0, avisos = 0, okBases = 0;
const resumoPorBase = [];

for (const [chave, grupo] of BASES) {
  const par = [varsProd[chave] && ["produção", varsProd[chave]], varsPrev[chave] && ["preview", varsPrev[chave]]].filter(Boolean);
  if (!par.length) { console.log(`\n⏭️  ${chave}: nenhuma variável definida (nem em produção nem em preview)`); continue; }
  const esperado = ESPERADO[grupo];
  let schemas = null;
  try {
    schemas = new Map();
    for (const [, id] of par) schemas.set(id, await schemaDaBase(id));
  } catch (e) {
    console.log(`\n❌ ${chave}: não foi possível ler a base (${e.message})`);
    erros++; continue;
  }
  const nomesEsperados = new Set(esperado.map((e) => e.nome));
  let houveErro = false, houveAviso = false;
  for (const [apelido, id] of par) {
    const sm = schemas.get(id);
    console.log(`\n${chave} · ${apelido} (${id})`);
    const presentes = [], extras = [...sm.keys()].filter((k) => !nomesEsperados.has(k));
    for (const exp of esperado) {
      const achou = sm.get(exp.nome);
      if (!achou) { console.log(`  ❌ ${exp.nome} — coluna ausente`); houveErro = true; }
      else if (achou.tipo !== exp.tipo) { console.log(`  ❌ ${exp.nome} — esperado ${exp.tipo}, encontrado ${achou.tipo}`); houveErro = true; }
      else {
        presentes.push(`${exp.nome} (${achou.tipo})`);
        if (exp.opcoes) {
          const faltam = exp.opcoes.filter((o) => !achou.opcoes.includes(o));
          if (faltam.length) { console.log(`  ⚠️  ${exp.nome} — opção(ões) ausentes: ${faltam.join(", ")}`); houveAviso = true; }
        }
      }
    }
    console.log(`  ✅ ${presentes.join(", ") || "nenhuma coluna esperada encontrada"}`);
    if (extras.length) console.log(`  ℹ️  outras colunas na base: ${extras.join(", ")}`);
  }
  // comparação produção × preview nas colunas esperadas
  if (par.length === 2) {
    const [a, b] = par.map(([, id]) => schemas.get(id));
    const difs = [];
    for (const exp of esperado) {
      const ca = a.get(exp.nome), cb = b.get(exp.nome);
      if ((ca?.tipo ?? null) !== (cb?.tipo ?? null)) difs.push(`${exp.nome}: ${ca?.tipo ?? "ausente"} × ${cb?.tipo ?? "ausente"}`);
    }
    if (difs.length) { console.log(`  Comparação produção × preview: ❌ divergências (${difs.join("; ")})`); houveErro = true; }
    else resumoPorBase.push(`${chave}: estrutura igual nas colunas verificadas`);
  }
  if (houveErro) erros++; else if (houveAviso) avisos++; else okBases++;
  resumoPorBase.push(`${chave} · ${par.map(([a]) => a).join(" × ")}: ${houveErro ? "com erros" : houveAviso ? "com avisos" : "ok"}`);
}

console.log("\n=== Resumo ===");
for (const l of resumoPorBase) console.log("• " + l);
console.log(`Total: ${okBases} bases ok · ${avisos} com aviso · ${erros} com erro.`);
process.exit(erros ? 1 : 0);
