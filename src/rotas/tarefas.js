// Tarefas: base unificada de tarefas domésticas e pessoais.
import { PRIORIDADES, PT, STATUS_T } from "../colunas.js";
import { comCache, dsDe, notion, paginaDe } from "../notion.js";
import { cicloDeRegra, normalizaRegra, proximaDe } from "../../public/js/lib/repeticao.js";
import { HttpErr, ID_RE, corpo, dataOk, hojeBR, json, limpa, semTracos, somaDias, txt } from "../util.js";
import { lerDias, mesclarDias, textoDias } from "../../public/js/lib/rotina-dias.js";
import { PLX, gravarPlacar, lerPlacar } from "../placar.js";
import { USX, gravarUso, lerUso } from "../uso.js";
import { HSX, classificaEdicao, lerHistorico, registrarEvento } from "../historico.js";

const dsTarefas = (env) => (env.DS_TAREFAS ? env.DS_TAREFAS : dsDe(env, env.DB_TAREFAS));

async function consultaTarefas(env) {
  const out = [], ds = await dsTarefas(env);
  let cursor;
  do {
    // As linhas "__placar__", "__uso__" e "__hist__" não são tarefas: ficam fora da lista que alimenta o app
    const body = { page_size: 100, filter: { and: [PLX, USX, HSX].map((x) => ({ property: PT.nome, title: { does_not_contain: x } })) } };
    if (cursor) body.start_cursor = cursor;
    const r = await notion(env, `/data_sources/${ds}/query`, "POST", body);
    out.push(...r.results);
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return out;
}

// Só aceita páginas que realmente pertencem à base de tarefas
const tarefaDe = async (env, id) => paginaDe(env, id, await dsTarefas(env), env.DB_TAREFAS);

function lerTarefa(pg) {
  const p = pg.properties;
  return {
    id: pg.id,
    nome: txt(p[PT.nome]?.title),
    tipo: p[PT.tipo]?.select?.name || "",
    comodos: (p[PT.comodo]?.multi_select || []).map((o) => o.name),
    prioridade: p[PT.prioridade]?.select?.name || "",
    ciclo: p[PT.ciclo]?.number ?? null,
    // repetição por dia da semana (ex.: "S1:1,4"); null = sem regra; ausente quando a coluna "Repetição" (tipo Texto) não existe
    repete: p[PT.repete]?.type === "rich_text" ? txt(p[PT.repete].rich_text) || null : undefined,
    ultima: p[PT.ultima]?.date?.start?.slice(0, 10) || null,
    venc: p[PT.venc]?.date?.start?.slice(0, 10) || null,
    status: p[PT.status]?.status?.name || "",
    // ausente quando a coluna "Meu dia" (tipo Data) ainda não existe no Notion
    meuDia: p[PT.meuDia] && p[PT.meuDia].date !== undefined ? p[PT.meuDia].date?.start?.slice(0, 10) || null : undefined,
    // posição manual no Meu dia; ausente quando a coluna "Ordem do dia" (tipo Número) ainda não existe no Notion
    ordem: p[PT.ordem]?.type === "number" ? p[PT.ordem].number : undefined,
    // posição na trilha "Minha rotina" (vale todos os dias); ausente quando a coluna "Ordem da rotina" (tipo Número) não existe
    rotina: p[PT.rotina]?.type === "number" ? p[PT.rotina].number : undefined,
    // posição na rotina de cada dia da semana, ex.: {"1":0,"3":2}; ausente quando a coluna "Ordem da rotina (dias)" (tipo Texto) não existe
    rotinaDias: p[PT.rotinaDias]?.type === "rich_text" ? lerDias(txt(p[PT.rotinaDias].rich_text)) : undefined,
  };
}

// undefined = não mexe; null = limpa o campo
function propsTarefa(t) {
  const props = {};
  if (t.nome !== undefined) props[PT.nome] = { title: [{ text: { content: t.nome } }] };
  if (t.tipo !== undefined) props[PT.tipo] = { select: t.tipo ? { name: t.tipo } : null };
  if (t.prioridade !== undefined) props[PT.prioridade] = { select: t.prioridade ? { name: t.prioridade } : null };
  if (t.comodos !== undefined) props[PT.comodo] = { multi_select: t.comodos.map((name) => ({ name })) };
  if (t.ciclo !== undefined) props[PT.ciclo] = { number: t.ciclo };
  if (t.repete !== undefined) props[PT.repete] = { rich_text: t.repete ? [{ text: { content: t.repete } }] : [] };
  if (t.status) props[PT.status] = { status: { name: t.status } };
  if (t.ultima !== undefined) props[PT.ultima] = { date: t.ultima ? { start: t.ultima } : null };
  if (t.venc !== undefined) props[PT.venc] = { date: t.venc ? { start: t.venc } : null };
  if (t.meuDia !== undefined) props[PT.meuDia] = { date: t.meuDia ? { start: t.meuDia } : null };
  if (t.ordem !== undefined) props[PT.ordem] = { number: t.ordem };
  if (t.rotina !== undefined) props[PT.rotina] = { number: t.rotina };
  if (t.rotinaDias !== undefined) { const x = textoDias(t.rotinaDias); props[PT.rotinaDias] = { rich_text: x ? [{ text: { content: x } }] : [] }; }
  return props;
}

// Confere se uma coluna existe lendo o schema do data source (uma chamada, guardada na memória da instância)
const colunasDaFonte = new Map();
async function garantirColuna(env, ds, nome, tipo = "Número") { // ds = ID do data source (já resolvido por dsTarefas)
  const chave = ds + "|" + nome;
  if (!colunasDaFonte.has(chave)) {
    const fonte = await notion(env, `/data_sources/${ds}`);
    colunasDaFonte.set(chave, !!fonte.properties && Object.prototype.hasOwnProperty.call(fonte.properties, nome));
  }
  if (!colunasDaFonte.get(chave)) throw new HttpErr(400, 'Crie no Notion a coluna "' + nome + '", do tipo ' + tipo + '.');
}

// Rotas das Tarefas: /api/tarefas/*
export async function rotasTarefas(c_) {
  const { req, env, url, rota, fresco } = c_;
  // ----- Tarefas (site em /tarefas) -----
  if (rota.startsWith("/api/tarefas/")) {
    if (!(env.DB_TAREFAS || env.DS_TAREFAS)) throw new HttpErr(400, "Configure DB_TAREFAS no Worker.");
    const sub = rota.slice("/api/tarefas".length);

    // Lê a base inteira
    if (req.method === "GET" && sub === "/dados") return json({ hoje: hojeBR(), tarefas: (await comCache("tarefas", fresco, () => consultaTarefas(env))).map(lerTarefa) });

    // Ajuda a descobrir os nomes reais das colunas: GET /api/tarefas/schema
    if (req.method === "GET" && sub === "/schema") {
      const ds = await notion(env, `/data_sources/${await dsTarefas(env)}`);
      const colunas = {};
      for (const [nome, v] of Object.entries(ds.properties)) {
        const op = (v.select || v.multi_select)?.options?.map((o) => o.name).join(" / ");
        colunas[nome] = v.type + (op ? " [" + op + "]" : "");
      }
      return json({ colunas });
    }

    // Placar diário (meta dos 70%): fica na linha especial "__placar__" desta base.
    // GET devolve { placar: { v, desde, dias } | null }; POST grava o placar enviado pelo aparelho.
    if (req.method === "GET" && sub === "/placar") {
      return json({ placar: await lerPlacar(env) });
    }
    if (req.method === "POST" && sub === "/placar") {
      return json(await gravarPlacar(env, await corpo(req)));
    }

    // Registro por hora (Faixa do Dia), sincronizado entre aparelhos
    if (req.method === "GET" && sub === "/uso") return json(await lerUso(env));
    if (req.method === "POST" && sub === "/uso") return json(await gravarUso(env, await corpo(req)));

    // Histórico de eventos (criação, conclusão, reabertura, edição e exclusão)
    if (req.method === "GET" && sub === "/historico") return json(await lerHistorico(env, new URL(req.url).searchParams.get("tudo") === "1"));

    // Concluir: recorrente => Última conclusão = hoje e Vencimento = hoje + Ciclo; única => Feito
    if (req.method === "POST" && sub === "/concluir") {
      const c = await corpo(req);
      const antes = lerTarefa(await tarefaDe(env, c.id));
      const hoje = hojeBR();
      // por dia da semana: conta a partir de hoje (ou do vencimento, se foi concluída antes da hora)
      const base = antes.venc && antes.venc > hoje ? antes.venc : hoje;
      const novo = antes.repete ? { ultima: hoje, venc: proximaDe(antes, base), status: "A fazer" }
        : antes.ciclo > 0
        ? { ultima: hoje, venc: somaDias(hoje, antes.ciclo), status: "A fazer" }
        : { ultima: hoje, status: "Feito" };
      const pg = await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa(novo) });
      await registrarEvento(c_, "concluida", antes);
      return json({ tarefa: lerTarefa(pg), anterior: { ultima: antes.ultima, venc: antes.venc, status: antes.status } });
    }

    // Desfazer: devolve os valores de antes da conclusão
    if (req.method === "POST" && sub === "/restaurar") {
      const c = await corpo(req);
      const ok = (d) => d === null || dataOk(d);
      if (!STATUS_T.includes(c.status) || !ok(c.ultima) || !ok(c.venc)) throw new HttpErr(400, "Dados inválidos");
      const antes = lerTarefa(await tarefaDe(env, c.id));
      await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa({ ultima: c.ultima, venc: c.venc, status: c.status }) });
      await registrarEvento(c_, "reaberta", antes);
      return json({ ok: true });
    }

    // Criar tarefa
    if (req.method === "POST" && sub === "/criar") {
      const c = await corpo(req);
      const nome = limpa(c.nome);
      if (!nome) throw new HttpErr(400, "Falta o nome da tarefa");
      if (c.status && c.status !== "A fazer" && c.status !== "Feito") throw new HttpErr(400, "Status inválido");
      if (c.prioridade && !PRIORIDADES.includes(c.prioridade)) throw new HttpErr(400, "Prioridade inválida");
      if (c.tipo && (typeof c.tipo !== "string" || c.tipo.length > 40)) throw new HttpErr(400, "Tipo inválido");
      const lista = c.comodos ?? [];
      if (!Array.isArray(lista) || lista.length > 10 || lista.some((x) => typeof x !== "string" || x.length > 40)) throw new HttpErr(400, "Cômodos inválidos");
      const comodos = [...new Set(lista.map((x) => x.replace(/,/g, " ").trim()).filter(Boolean))];
      let ciclo = c.ciclo ? Math.round(Number(c.ciclo)) : null, repete;
      if (ciclo !== null && !(ciclo >= 1 && ciclo <= 3650)) throw new HttpErr(400, "Ciclo inválido");
      if (c.repete) {
        repete = normalizaRegra(c.repete);
        if (!repete) throw new HttpErr(400, "Repetição inválida");
        await garantirColuna(env, await dsTarefas(env), PT.repete, "Texto");
        ciclo = cicloDeRegra(repete);
      }
      if (c.venc && !dataOk(c.venc)) throw new HttpErr(400, "Data inválida");
      if (c.ultima && (!dataOk(c.ultima) || c.ultima > hojeBR())) throw new HttpErr(400, "Última conclusão inválida");
      const pg = await notion(env, "/pages", "POST", {
        parent: { type: "data_source_id", data_source_id: await dsTarefas(env) },
        properties: propsTarefa({ nome, tipo: c.tipo, comodos, prioridade: c.prioridade, ciclo, repete, venc: c.venc || undefined, ultima: c.ultima || undefined, status: c.status === "Feito" ? "Feito" : "A fazer", meuDia: c.meuDia === true ? hojeBR() : undefined }),
      });
      await registrarEvento(c_, "criada", lerTarefa(pg));
      return json({ tarefa: lerTarefa(pg) });
    }

    // Meu dia: marca com a data de hoje; no dia seguinte a marca deixa de valer sozinha
    if (req.method === "POST" && sub === "/meudia") {
      const c = await corpo(req);
      if (typeof c.incluir !== "boolean") throw new HttpErr(400, "Dados inválidos");
      const antes = lerTarefa(await tarefaDe(env, c.id));
      if (antes.meuDia === undefined) throw new HttpErr(400, 'Crie no Notion a coluna "Meu dia", do tipo Data.');
      const pg = await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa({ meuDia: c.incluir ? hojeBR() : null, ordem: antes.ordem === undefined ? undefined : null }) });
      return json({ tarefa: lerTarefa(pg) });
    }

    // Ordem manual do Meu dia: grava a posição (0, 1, 2…) das tarefas de hoje. Com {ops:[{id,pos}]} vem
    // só o que mudou (calculado pelo cliente) e aplicamos direto, sem reler a base; {ids:[...]} segue
    // aceito por compatibilidade (aí sim varre a base para descobrir o que mudou).
    if (req.method === "POST" && sub === "/ordemdia") {
      const c = await corpo(req);
      const MAX = 100;
      let fila = []; // [id, pos]
      if (c.ops !== undefined) {
        const ops = c.ops;
        if (!Array.isArray(ops) || ops.length > MAX || ops.some((o) => !o || typeof o.id !== "string" || !ID_RE.test(o.id) || !Number.isInteger(o.pos) || o.pos < 0)) throw new HttpErr(400, "Dados inválidos");
        await garantirColuna(env, await dsTarefas(env), PT.ordem);
        const uniq = new Map(); // última posição ganha, caso venham itens repetidos
        for (const o of ops) uniq.set(o.id, o.pos);
        fila = [...uniq.entries()];
      } else if (Array.isArray(c.ids)) {
        if (c.ids.length > MAX || c.ids.some((x) => typeof x !== "string")) throw new HttpErr(400, "Dados inválidos");
        const ids = c.ids.filter((x) => ID_RE.test(x));
        const hoje = hojeBR();
        const todas = (await consultaTarefas(env)).map(lerTarefa);
        if (todas.length && todas.every((t) => t.ordem === undefined)) throw new HttpErr(400, 'Crie no Notion a coluna "Ordem do dia", do tipo Número.');
        const porId = new Map(todas.map((t) => [semTracos(t.id), t]));
        ids.forEach((id, i) => { const t = porId.get(semTracos(id)); if (t && t.meuDia === hoje && t.ordem !== i) fila.push([t.id, i]); });
      } else throw new HttpErr(400, "Dados inválidos");
      for (let k = 0; k < fila.length; k += 3) // poucas por vez, por causa do limite de requisições do Notion
        await Promise.all(fila.slice(k, k + 3).map(([id, i]) => notion(env, `/pages/${id}`, "PATCH", { properties: propsTarefa({ ordem: i }) })));
      return json({ ok: true, gravadas: fila.length });
    }

    // Trilha "Minha rotina": grava a posição (0, 1, 2…) de cada tarefa, na ordem recebida.
    // Aceita {ops:[{id,pos}]} (ordem geral, não depende do dia), {ops:[{id,pos,dia}]} (posição só no dia da semana `dia`, 0–6)
    // — delta calculado pelo cliente, aplicado direto — ou {ids:[...]} (ordem geral) por compatibilidade.
    if (req.method === "POST" && sub === "/rotinaordem") {
      const c = await corpo(req);
      const MAX = 300;
      let fila = [];     // ordem geral: [id, pos]
      let porDia = [];   // por dia da semana: [id, [{dia,pos}…]]
      if (c.ops !== undefined) {
        const ops = c.ops;
        if (!Array.isArray(ops) || ops.length > MAX || ops.some((o) => !o || typeof o.id !== "string" || !ID_RE.test(o.id) || !Number.isInteger(o.pos) || o.pos < 0 || (o.dia !== undefined && !(Number.isInteger(o.dia) && o.dia >= 0 && o.dia <= 6)))) throw new HttpErr(400, "Dados inválidos");
        const geral = ops.filter((o) => o.dia === undefined), dias = ops.filter((o) => o.dia !== undefined);
        const ds = await dsTarefas(env);
        if (geral.length) await garantirColuna(env, ds, PT.rotina);
        if (dias.length) await garantirColuna(env, ds, PT.rotinaDias, "Texto");
        const uniq = new Map(); // última posição ganha, caso venham itens repetidos
        for (const o of geral) uniq.set(o.id, o.pos);
        fila = [...uniq.entries()];
        if (dias.length) {
          const atuais = new Map((await consultaTarefas(env)).map(lerTarefa).map((t) => [semTracos(t.id), t.rotinaDias || {}]));
          const g = new Map(); // id -> (dia -> pos), a última posição de cada dia ganha
          for (const o of dias) { if (!g.has(o.id)) g.set(o.id, new Map()); g.get(o.id).set(o.dia, o.pos); }
          porDia = [...g.entries()].map(([id, m]) => [id, mesclarDias(atuais.get(semTracos(id)), [...m.entries()].map(([dia, pos]) => ({ dia, pos })))]);
        }
      } else if (Array.isArray(c.ids)) {
        if (c.ids.length > MAX || c.ids.some((x) => typeof x !== "string")) throw new HttpErr(400, "Dados inválidos");
        const ids = c.ids.filter((x) => ID_RE.test(x));
        const todas = (await consultaTarefas(env)).map(lerTarefa);
        if (todas.length && todas.every((t) => t.rotina === undefined)) throw new HttpErr(400, 'Crie no Notion a coluna "Ordem da rotina", do tipo Número.');
        const porId = new Map(todas.map((t) => [semTracos(t.id), t]));
        ids.forEach((id, i) => { const t = porId.get(semTracos(id)); if (t && t.rotina !== i) fila.push([t.id, i]); }); // só o que mudou
      } else throw new HttpErr(400, "Dados inválidos");
      const patches = [...fila.map(([id, i]) => [id, { rotina: i }]), ...porDia.map(([id, d]) => [id, { rotinaDias: d }])];
      for (let k = 0; k < patches.length; k += 3) // poucas por vez, por causa do limite de requisições do Notion
        await Promise.all(patches.slice(k, k + 3).map(([id, novo]) => notion(env, `/pages/${id}`, "PATCH", { properties: propsTarefa(novo) })));
      return json({ ok: true, gravadas: patches.length });
    }

    // Pular: adia uma repetida para a próxima vez, sem registrar conclusão
    if (req.method === "POST" && sub === "/pular") {
      const c = await corpo(req);
      const antes = lerTarefa(await tarefaDe(env, c.id));
      if (!(antes.ciclo > 0)) throw new HttpErr(400, "Só dá para pular tarefas que se repetem");
      const hoje = hojeBR();
      // atrasada ou de hoje: conta a partir de hoje; futura: pula a ocorrência marcada
      const base = antes.venc && antes.venc > hoje ? antes.venc : hoje;
      const novo = { venc: proximaDe(antes, base), status: "A fazer", meuDia: antes.meuDia === undefined ? undefined : null };
      const pg = await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa(novo) });
      await registrarEvento(c_, "editada", antes, ["pulada"]);
      return json({ tarefa: lerTarefa(pg) });
    }

    // Editar: só mexe nos campos enviados (vazio limpa tipo, prioridade, ciclo e datas)
    if (req.method === "POST" && sub === "/editar") {
      const c = await corpo(req);
      const antes = lerTarefa(await tarefaDe(env, c.id));
      const novo = {};
      if (c.nome !== undefined) { const nome = limpa(c.nome); if (!nome) throw new HttpErr(400, "Falta o nome da tarefa"); novo.nome = nome; }
      if (c.tipo !== undefined) { if (typeof c.tipo !== "string" || c.tipo.length > 40) throw new HttpErr(400, "Tipo inválido"); novo.tipo = c.tipo.trim(); }
      if (c.prioridade !== undefined) { if (c.prioridade && !PRIORIDADES.includes(c.prioridade)) throw new HttpErr(400, "Prioridade inválida"); novo.prioridade = c.prioridade || ""; }
      if (c.comodos !== undefined) {
        if (!Array.isArray(c.comodos) || c.comodos.length > 10 || c.comodos.some((x) => typeof x !== "string" || x.length > 40)) throw new HttpErr(400, "Cômodos inválidos");
        novo.comodos = [...new Set(c.comodos.map((x) => x.replace(/,/g, " ").trim()).filter(Boolean))];
      }
      if (c.repete !== undefined && c.repete !== null && c.repete !== "") {
        // regra por dia da semana: o ciclo (intervalo médio) acompanha e vale no lugar do que vier em c.ciclo
        const r = normalizaRegra(c.repete);
        if (!r) throw new HttpErr(400, "Repetição inválida");
        if (antes.repete === undefined) throw new HttpErr(400, 'Crie no Notion a coluna "' + PT.repete + '", do tipo Texto.');
        novo.repete = r; novo.ciclo = cicloDeRegra(r);
      } else {
        if (c.repete !== undefined && antes.repete !== undefined) novo.repete = ""; // limpa a regra
        if (c.ciclo !== undefined) {
        if (c.ciclo === null || c.ciclo === "") novo.ciclo = null;
        else { const n = Math.round(Number(c.ciclo)); if (!(n >= 1 && n <= 3650)) throw new HttpErr(400, "Ciclo inválido"); novo.ciclo = n; }
        }
      }
      for (const k of ["venc", "ultima"]) {
        if (c[k] === undefined) continue;
        if (c[k] === null || c[k] === "") novo[k] = null;
        else if (!dataOk(c[k])) throw new HttpErr(400, "Data inválida");
        else novo[k] = c[k];
      }
      if (c.status !== undefined) { if (!STATUS_T.includes(c.status)) throw new HttpErr(400, "Status inválido"); novo.status = c.status; }
      if (!Object.keys(novo).length) throw new HttpErr(400, "Nada para atualizar");
      const pg = await notion(env, `/pages/${c.id}`, "PATCH", { properties: propsTarefa(novo) });
      const mud = classificaEdicao(antes, novo);
      if (mud) await registrarEvento(c_, mud.acao, lerTarefa(pg), mud.campos);
      return json({ tarefa: lerTarefa(pg) });
    }

    // Excluir: arquiva a página (dá para restaurar pela lixeira do Notion)
    if (req.method === "POST" && sub === "/excluir") {
      const c = await corpo(req);
      const antes = lerTarefa(await tarefaDe(env, c.id));
      await notion(env, `/pages/${c.id}`, "PATCH", { archived: true });
      await registrarEvento(c_, "excluida", antes);
      return json({ ok: true });
    }

    throw new HttpErr(404, "Rota não encontrada");
  }
  return null;
}
