// Histórico de eventos das tarefas: uma página por mês ("__hist__AAAA-MM") na base de tarefas.
// Cada evento é um parágrafo ACRESCENTADO à página: nada é reescrito, então duas gravações ao mesmo tempo não se apagam.
import { PT } from "./colunas.js";
import { dsDe, notion } from "./notion.js";
import { hojeBR, txt } from "./util.js";

export const HSX = "__hist__";
const LIMITE = 300;       // eventos devolvidos ao app (os mais recentes)
const MAX_LEITURAS = 20;  // teto de chamadas ao Notion por consulta
const paginas = new Map(); // mês -> id (nesta instância do Worker)

const dsTarefas = (env) => (env.DS_TAREFAS ? env.DS_TAREFAS : dsDe(env, env.DB_TAREFAS));

async function buscaPaginas(env, prefixo) {
  const r = await notion(env, `/data_sources/${await dsTarefas(env)}/query`, "POST", {
    page_size: 100, filter: { property: PT.nome, title: { starts_with: prefixo } },
  });
  return r.results || [];
}

async function paginaDoMes(env, mes) {
  if (paginas.has(mes)) return paginas.get(mes);
  let p = (await buscaPaginas(env, HSX + mes))[0];
  if (!p) p = await notion(env, "/pages", "POST", {
    parent: { type: "data_source_id", data_source_id: await dsTarefas(env) },
    properties: { [PT.nome]: { title: [{ text: { content: HSX + mes } }] } },
  });
  paginas.set(mes, p.id);
  return p.id;
}

export async function gravarEvento(env, evento) {
  const mes = hojeBR().slice(0, 7);
  const texto = JSON.stringify(evento).slice(0, 2000);
  const corpo = { children: [{ type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: texto } }] } }] };
  const id = await paginaDoMes(env, mes);
  try { await notion(env, `/blocks/${id}/children`, "PATCH", corpo); }
  catch (e) { paginas.delete(mes); await notion(env, `/blocks/${await paginaDoMes(env, mes)}/children`, "PATCH", corpo); }
}

// Registra sem atrasar a resposta e sem derrubar a ação principal se o histórico falhar
export async function registrarEvento(c, acao, tarefa, campos) {
  const evento = { t: new Date().toISOString(), a: acao, id: tarefa.id, nome: String(tarefa.nome || "").slice(0, 200), ...(campos?.length ? { d: campos } : {}) };
  const p = gravarEvento(c.env, evento).catch((e) => console.warn("[histórico] evento não gravado:", e?.message));
  if (c.ctx?.waitUntil) c.ctx.waitUntil(p); else await p;
}

// O que mudou numa edição: devolve { acao, campos } ou null quando nada mudou de fato
export function classificaEdicao(antes, novo) {
  const nomes = { nome: "nome", tipo: "tipo", prioridade: "prioridade", comodos: "cômodos", ciclo: "ciclo", repete: "repetição", venc: "vencimento", ultima: "última conclusão", status: "status" };
  const igual = (a, b) => String(a ?? "") === String(b ?? "");
  const campos = Object.keys(nomes).filter((k) => novo[k] !== undefined && !igual(antes[k], novo[k])).map((k) => nomes[k]);
  if (!campos.length) return null;
  const mudouStatus = campos.includes("status");
  const acao = mudouStatus && novo.status === "Feito" ? "concluida" : mudouStatus && antes.status === "Feito" ? "reaberta" : "editada";
  return { acao, campos };
}

// tudo = true (exportação): sem o limite de 300 eventos; o teto de leituras respeita o limite de chamadas do Worker.
export async function lerHistorico(env, tudo = false) {
  const limite = tudo ? Infinity : LIMITE, maxLeituras = tudo ? 40 : MAX_LEITURAS;
  const meses = (await buscaPaginas(env, HSX))
    .map((p) => ({ id: p.id, mes: txt(p.properties[PT.nome]?.title).slice(HSX.length) }))
    .sort((a, b) => b.mes.localeCompare(a.mes));
  const eventos = [];
  let leituras = 0, mesLido = "", incompleto = false;
  for (const m of meses) {
    if (leituras >= maxLeituras || (eventos.length >= limite && m.mes !== mesLido)) { incompleto = true; break; }
    mesLido = m.mes;
    let cursor = "";
    do {
      const r = await notion(env, `/blocks/${m.id}/children?page_size=100${cursor ? "&start_cursor=" + cursor : ""}`);
      leituras++;
      for (const b of r.results || []) {
        try {
          const e = JSON.parse((b.paragraph?.rich_text || []).map((x) => x.plain_text ?? x.text?.content ?? "").join(""));
          if (e && e.t && e.a) eventos.push(e);
        } catch { /* linha escrita à mão no Notion: ignora */ }
      }
      cursor = r.has_more ? r.next_cursor : "";
    } while (cursor && leituras < maxLeituras);
    if (cursor) incompleto = true;
  }
  const ordenados = eventos.sort((a, b) => b.t.localeCompare(a.t));
  return { eventos: tudo ? ordenados : ordenados.slice(0, LIMITE), ...(tudo && incompleto ? { incompleto: true } : {}) };
}
