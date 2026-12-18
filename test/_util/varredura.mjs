// Varreduras estáticas usadas pelos testes de invariantes (A1) e pelo catalogador.
// Só LEEM arquivos: nada aqui altera o app.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PUBLIC = resolve(RAIZ, "public");
export const SRC = resolve(RAIZ, "src");

export function listar(dir, ext) {
  const out = [];
  for (const nome of readdirSync(dir)) {
    const p = resolve(dir, nome);
    if (statSync(p).isDirectory()) out.push(...listar(p, ext));
    else if (!ext || p.endsWith(ext)) out.push(p);
  }
  return out.sort();
}
export const ler = (p) => readFileSync(p, "utf8");
export const rel = (p) => relative(RAIZ, p).split(/[\\/]/).join("/");

/* ---------- menu (nav.produtos) ---------- */
export function menuDe(html) {
  const m = /<nav class="produtos"[^>]*>([\s\S]*?)<\/nav>/.exec(html);
  if (!m) return null;
  const links = [...m[1].matchAll(/<a\s+href="([^"]+)"([^>]*)>([^<]*)<\/a>/g)].map((x) => ({
    href: x[1], atual: /aria-current="page"/.test(x[2]), texto: x[3].trim(),
  }));
  return { aria: /aria-label="([^"]*)"/.exec(html.slice(m.index, m.index + 80))?.[1] ?? null, links };
}

/* ---------- chaves de localStorage / sessionStorage ---------- */
const RE_USO = /\b(localStorage|sessionStorage)\.(getItem|setItem|removeItem)\(\s*([^,)]+)/g;
const RE_LS = /\bls\.(get|set|del)\(\s*([^,)]+)/g;
// atribuição simples de string; ignora atributos HTML (data-k="${k}") e valores com interpolação
const RE_CONST = /(?<![-\w.$])([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"([^"\n${}]*)"/g;

export function varrerChaves() {
  const arquivos = listar(PUBLIC, ".js");
  const consts = new Map(); // nome -> Set(valores) (global: constantes exportadas são importadas em outros arquivos)
  const locais = new Map(); // arquivo -> Map(nome -> valor) (vale primeiro: o mesmo nome pode existir em vários arquivos)
  for (const f of arquivos) {
    const loc = new Map(); locais.set(f, loc);
    for (const m of ler(f).matchAll(RE_CONST)) {
      loc.set(m[1], m[2]);
      if (!consts.has(m[1])) consts.set(m[1], new Set());
      consts.get(m[1]).add(m[2]);
    }
  }
  const reg = new Map(); // "tipo:chave" -> Set(arquivos)
  const dinamicas = new Map(); // "arquivo: expressão" -> true
  const anota = (tipo, expr, arq, texto) => {
    expr = expr.trim();
    let m;
    if ((m = /^"([^"]*)"$/.exec(expr))) return add(tipo + ":" + m[1], arq);
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(expr)) {
      if (locais.get(arq)?.has(expr)) return add(tipo + ":" + locais.get(arq).get(expr), arq);
      const vals = consts.get(expr);
      if (vals && vals.size === 1) return add(tipo + ":" + [...vals][0], arq);
      // parâmetro de helper (le/grava/k/chave/marca): a chave real vem de quem chama
      return void dinamicas.set(rel(arq) + " :: " + expr, true);
    }
    if ((m = /^"([^"]*)"\s*\+/.exec(expr))) return add(tipo + ":" + m[1] + "*", arq); // prefixo + variável
    dinamicas.set(rel(arq) + " :: " + expr, true);
  };
  const add = (k, arq) => { if (!reg.has(k)) reg.set(k, new Set()); reg.get(k).add(rel(arq)); };
  for (const f of arquivos) {
    const t = ler(f);
    if (rel(f).endsWith("lib/ls.js")) continue; // o próprio wrapper
    for (const m of t.matchAll(RE_USO)) anota(m[1] === "localStorage" ? "local" : "sessao", m[3], f, t);
    for (const m of t.matchAll(RE_LS)) anota("local", m[2], f, t);
  }
  const chaves = {};
  for (const k of [...reg.keys()].sort()) chaves[k] = [...reg.get(k)].sort();
  return { chaves, dinamicas: [...dinamicas.keys()].sort() };
}

/* ---------- endpoints chamados pelo front x rotas do servidor ---------- */
export function endpointsDoFront() {
  const out = new Map();
  for (const f of listar(PUBLIC, ".js")) for (const m of ler(f).matchAll(/["'`](\/api\/[a-zA-Z0-9_/-]+)/g)) {
    if (!out.has(m[1])) out.set(m[1], new Set());
    out.get(m[1]).add(rel(f));
  }
  return out;
}
export function rotasDoServidor() {
  const exatas = new Set(), prefixos = new Set();
  const arqs = [...listar(resolve(SRC, "rotas"), ".js"), resolve(SRC, "worker.js")];
  for (const f of arqs) {
    const t = ler(f);
    for (const m of t.matchAll(/rota\s*===\s*"(\/api\/[^"]+)"/g)) exatas.add(m[1]);
    for (const m of t.matchAll(/\[((?:\s*"\/api\/[^"]+",?)+)\s*\]\.includes\(rota\)/g))
      for (const x of m[1].matchAll(/"(\/api\/[^"]+)"/g)) exatas.add(x[1]);
    for (const m of t.matchAll(/rota\.startsWith\("(\/api\/[^"]+)"\)/g)) prefixos.add(m[1]);
  }
  return { exatas, prefixos };
}
