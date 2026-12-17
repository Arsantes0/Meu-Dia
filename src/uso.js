// Registro por hora (Faixa do Dia): linha especial "__uso__" da base de tarefas, no mesmo esquema do "__placar__".
// Gravar sempre FUNDE com o que já está salvo; nenhum aparelho sobrescreve o outro.
import { PT } from "./colunas.js";
import { dsDe, notion } from "./notion.js";
import { titulosDe } from "./configuracao.js";
import { txt } from "./util.js";
import { fundir } from "../public/js/lib/uso-merge.js";

export const USX = "__uso__";
const MAX_USO = 17000; // o Notion limita o tamanho do título; dias mais antigos saem primeiro

const dsTarefas = (env) => (env.DS_TAREFAS ? env.DS_TAREFAS : dsDe(env, env.DB_TAREFAS));

async function acha(env) {
  const r = await notion(env, `/data_sources/${await dsTarefas(env)}/query`, "POST", {
    page_size: 1, filter: { property: PT.nome, title: { starts_with: USX } },
  });
  return r.results?.[0] || null;
}

const diasDe = (p) => {
  if (!p) return {};
  try { return JSON.parse(txt(p.properties[PT.nome]?.title).slice(USX.length)).dias || {}; } catch { return {}; }
};

export async function lerUso(env) {
  return { dias: diasDe(await acha(env)) };
}

export async function gravarUso(env, entrada) {
  const pagina = await acha(env);
  const dias = fundir(diasDe(pagina), entrada?.dias);
  const chaves = Object.keys(dias).sort().slice(-120);
  const texto = () => USX + JSON.stringify({ v: 1, dias: Object.fromEntries(chaves.map((d) => [d, dias[d]])) });
  let str = texto();
  while (str.length > MAX_USO && chaves.length > 14) { chaves.shift(); str = texto(); }
  const properties = { [PT.nome]: { title: titulosDe(str) } };
  if (pagina) await notion(env, `/pages/${pagina.id}`, "PATCH", { properties });
  else await notion(env, "/pages", "POST", { parent: { type: "data_source_id", data_source_id: await dsTarefas(env) }, properties });
  return { ok: true };
}
