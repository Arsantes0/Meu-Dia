// Placar diário das Tarefas (meta dos 70%): guardado na linha especial "__placar__" da própria base de tarefas.
// Assim o histórico de dias atravessa aparelhos; as consultas de tarefas filtram essa linha para ela não aparecer como tarefa.
import { PT } from "./colunas.js";
import { dsDe, notion } from "./notion.js";
import { titulosDe } from "./configuracao.js";
import { ID_RE, dataOk, num, txt } from "./util.js";

export const PLX = "__placar__"; // prefixo da linha especial na base de tarefas

const MAX_PLACAR = 17000; // o Notion limita cada trecho de título; folga abaixo de 18.000
const DIAS_MAX = 500;     // corte de segurança (o app mantém 400 dias)
let placarId = null;      // id da página (evita consulta repetida na mesma instância)

const dsTarefas = (env) => (env.DS_TAREFAS ? env.DS_TAREFAS : dsDe(env, env.DB_TAREFAS));

async function achaPlacarPagina(env) {
  const ds = await dsTarefas(env);
  const r = await notion(env, `/data_sources/${ds}/query`, "POST", {
    page_size: 1,
    filter: { property: PT.nome, title: { starts_with: PLX } },
  });
  return r.results?.[0] || null;
}

/** Lê o placar salvo (null quando não existe ainda). */
export async function lerPlacar(env) {
  const p = await achaPlacarPagina(env);
  if (!p) return null;
  const bruto = String(txt(p.properties[PT.nome]?.title) || "");
  if (!bruto.startsWith(PLX)) return null;
  try { return JSON.parse(bruto.slice(PLX.length)); } catch { return null; }
}

/** Valida e grava o placar (cria a linha se ainda não existe). Devolve quantos dias antigos foram cortados. */
export async function gravarPlacar(env, entrada) {
  const bruto = entrada && typeof entrada.dias === "object" && !Array.isArray(entrada.dias) ? entrada.dias : {};
  const dias = {};
  let n = 0;
  for (const [d, v] of Object.entries(bruto)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !v || typeof v !== "object") continue;
    const f = Math.max(0, Math.round(num(v.f)));
    const t = Math.max(0, Math.round(num(v.t)));
    if (!Number.isFinite(f) || !Number.isFinite(t) || f > 10000 || t > 10000) continue;
    const x = Array.isArray(v.x)
      ? [...new Set(v.x.map((i) => String(i)).filter((s) => ID_RE.test(s)))].slice(0, 300)
      : [];
    dias[d] = { f, t, ...(x.length ? { x } : {}) };
    if (++n > DIAS_MAX) break;
  }
  const desde = entrada && dataOk(entrada.desde) ? entrada.desde : null;
  const obj = { v: 1, desde, dias };
  let str = PLX + JSON.stringify(obj);
  let cortados = 0;
  if (str.length > MAX_PLACAR) { // corta os dias mais antigos até caber (sempre deixa um mínimo recente)
    const chaves = Object.keys(dias).sort();
    while (str.length > MAX_PLACAR && chaves.length > 60) {
      delete dias[chaves.shift()];
      cortados++;
      obj.dias = dias;
      str = PLX + JSON.stringify(obj);
    }
  }
  const propriedades = { [PT.nome]: { title: titulosDe(str) } };
  let id = placarId;
  if (!id) {
    const p = await achaPlacarPagina(env);
    id = p ? p.id : null;
  }
  if (id) {
    try {
      await notion(env, `/pages/${id}`, "PATCH", { properties: propriedades });
    } catch (e) {
      placarId = null;
      throw e;
    }
  } else {
    const p = await notion(env, "/pages", "POST", {
      parent: { type: "data_source_id", data_source_id: await dsTarefas(env) },
      properties: propriedades,
    });
    placarId = p.id;
  }
  return { ok: true, cortados, chars: str.length };
}
