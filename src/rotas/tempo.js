// Tempo: registros de tempo, visão geral (/api/tudo) e configurações.
import { CATEGORIAS, P, PL, PFX } from "../colunas.js";
import { enviaImagemNotion, gravaConfig, idConfig, lerConfig, limpaConfig, limpaEstudo, limpaLeitura, limpaPedal, limpaPeriodo, limpaSugestoes, limpaSemanas, limpaCheckins, limpaRevisoesSemanais, limpaBanco } from "../configuracao.js";
import { comCache, dsDe, dsId, notion, paginaDe } from "../notion.js";
import { HttpErr, ID_RE, corpo, dataOk, hojeBR, json, mensagemAmiga, limpa, num, semTracos, somaDias, txt } from "../util.js";
import { dadosPedalCache, registrosDePedal } from "./pedal.js";
import { ajustaStatus, dadosLeituraCache, livroDe, minPorPagina, registrosDeLeitura, sessaoDe } from "./leitura.js";

function validaRegistro(b) {
  const minutos = num(b.minutos);
  if (!CATEGORIAS.includes(b.categoria)) throw new HttpErr(400, "Categoria inválida");
  if (!Number.isFinite(minutos) || minutos < 0 || (minutos === 0 && b.categoria !== "Tela") || minutos > 1440) throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
  if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
  const paginas = b.paginas == null || b.paginas === "" ? undefined : num(b.paginas);
  if (paginas !== undefined && (!Number.isFinite(paginas) || paginas < 0 || paginas > 10000)) throw new HttpErr(400, "Páginas deve ser um número entre 0 e 10000");
  return {
    categoria: b.categoria, minutos, data: b.data, nome: limpa(b.nome),
    livro: limpa(b.livro), livroId: limpa(b.livroId), paginas: Number.isFinite(paginas) ? Math.round(paginas) : undefined,
    temLivro: "livro" in b, temPaginas: "paginas" in b,
  };
}

// Registro "sem nome" do dia (título automático "Categoria AAAA-MM-DD"): é nele que os minutos se acumulam.
// Garante que todas as categorias existam como opções da coluna "Categoria" na base.
// Sem isso, gravar uma categoria ainda não existente (ex.: Assistir) falha no Notion e chega ao site como erro 500.
let catsOk = false;
async function garantirCategorias(env) {
  if (catsOk) return true;
  try {
    const ds = await dsId(env);
    const db = await notion(env, `/data_sources/${ds}`);
    const opts = Array.isArray(db.properties?.[P.categoria]?.select?.options) ? db.properties[P.categoria].select.options : [];
    const nomes = new Set(opts.map((o) => o && o.name));
    const faltam = CATEGORIAS.filter((c) => !nomes.has(c));
    if (faltam.length) {
      await notion(env, `/data_sources/${ds}`, "PATCH", {
        properties: { [P.categoria]: { select: { options: [...opts, ...faltam.map((name) => ({ name }))] } } },
      });
    }
    catsOk = true;
    return true;
  } catch (e) {
    console.warn("[tempo] opções da coluna Categoria indisponíveis:", e && e.message ? e.message : String(e));
    return false;
  }
}

async function registroDoDia(env, categoria, data) {
  // Filtra por data + título automático (sem depender do select): assim funciona mesmo com opção recém-criada.
  const q = await notion(env, `/data_sources/${await dsId(env)}/query`, "POST", { page_size: 1, filter: { and: [
    { property: P.data, date: { equals: data } },
    { property: P.titulo, title: { equals: `${categoria} ${data}` } } ] } });
  return q.results[0] || null;
}

// Soma (delta > 0) ou desconta (delta < 0) minutos no registro do dia. Cria o registro ao somar num dia vazio
// e o arquiva quando o desconto zera o total.
export async function ajustaRegistroDoDia(env, categoria, data, delta) {
  const atual = await registroDoDia(env, categoria, data);
  if (!atual) {
    if (delta <= 0) return;
    await notion(env, "/pages", "POST", {
      parent: { type: "data_source_id", data_source_id: await dsId(env) },
      properties: {
        [P.titulo]: { title: [{ text: { content: `${categoria} ${data}` } }] },
        [P.categoria]: { select: { name: categoria } },
        [P.data]: { date: { start: data } },
        [P.minutos]: { number: delta },
      },
    });
    return;
  }
  const total = lerPagina(atual).minutos + delta;
  if (total > 1440) throw new HttpErr(400, "O total do dia passaria de 1440 minutos");
  await notion(env, `/pages/${atual.id}`, "PATCH", total > 0 ? { properties: { [P.minutos]: { number: total } } } : { archived: true });
}

async function registroDe(env, id) {
  const p = await paginaDe(env, id, await dsId(env), env.DB_TEMPO);
  if (txt(p.properties[P.titulo]?.title).startsWith(PFX)) throw new HttpErr(403, "A linha de configuração não pode ser alterada por aqui");
  return p;
}

const listaCache = (env, desde, fresco) =>
  comCache("reg:" + (desde || ""), fresco, () => listaRegistros(env, desde)).then((l) => [...l]); // cópia: quem chama acrescenta itens

function lerPagina(p) {
  const pr = p.properties;
  return {
    id: p.id,
    nome: txt(pr[P.titulo]?.title),
    categoria: pr[P.categoria]?.select?.name || "",
    data: pr[P.data]?.date?.start?.slice(0, 10) || "",
    minutos: pr[P.minutos]?.number ?? 0,
    livro: txt(pr[P.livro]?.rich_text),
    paginas: pr[P.paginas]?.number ?? 0,
  };
}

// Lista os registros da base principal (sem a linha de configuração)
async function listaRegistros(env, desde) {
  const registros = [], ds = await dsId(env);
  let cursor;
  do {
    /** @type {any[]} */
const fs = [{ property: P.titulo, title: { does_not_contain: PFX } }];
    if (desde) fs.push({ property: P.data, date: { on_or_after: desde } });
    const body = { page_size: 100, sorts: [{ property: P.data, direction: "descending" }], filter: { and: fs } };
    if (cursor) body.start_cursor = cursor;
    const r = await notion(env, `/data_sources/${ds}/query`, "POST", body);
    registros.push(...r.results.map(lerPagina));
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return registros;
}

// Colunas opcionais de vínculo com a leitura ("Livro" e "Páginas lidas"). São criadas automaticamente na
// primeira vez que precisam ser gravadas; sem permissão para alterar a base, ficam ignoradas sem quebrar nada.
let colsTempoOk = null; // vira true quando a checagem/criação funciona (cache por instância do Worker)
async function extrasAtivos(env) {
  if (colsTempoOk === true) return true;
  try {
    const ds = await dsId(env);
    const db = await notion(env, `/data_sources/${ds}`);
    const props = db.properties || {};
    const faltam = [];
    if (!props[P.livro]) faltam.push([P.livro, { type: "rich_text" }]);
    if (!props[P.paginas]) faltam.push([P.paginas, { type: "number" }]);
    if (faltam.length) {
      await notion(env, `/data_sources/${ds}`, "PATCH", { properties: Object.fromEntries(faltam) });
    }
    colsTempoOk = true;
    return true;
  } catch (e) {
    console.warn("[tempo] colunas opcionais (Livro/Páginas lidas) indisponíveis:", e && e.message ? e.message : String(e));
    return false;
  }
}
const extrasCriar = (v, ativos) => { // na criação, só valores preenchidos
  const p = {};
  if (!ativos) return p;
  if (v.livro) p[P.livro] = { rich_text: [{ text: { content: v.livro } }] };
  if (Number.isFinite(v.paginas) && v.paginas > 0) p[P.paginas] = { number: Math.round(v.paginas) };
  return p;
};
const extrasAtualizar = (v, ativos) => { // na edição, também limpa campos vazios
  const p = {};
  if (!ativos) return p;
  if (v.temLivro) p[P.livro] = v.livro ? { rich_text: [{ text: { content: v.livro } }] } : { rich_text: [] };
  if (v.temPaginas) p[P.paginas] = Number.isFinite(v.paginas) && v.paginas > 0 ? { number: Math.round(v.paginas) } : null;
  return p;
};

// Vínculo real com a Leitura: quando um registro de "Leitura" traz um livro identificado (id válido),
// cria a sessão correspondente na base da Leitura e atualiza o status do livro pela mesma lógica da página
// (evita ficar só no Tempo enquanto a estante fica desatualizada). Só na CRIAÇÃO — editar depois não mexe
// nas sessões, para não duplicar. Sem id identificável, o registro fica apenas no Tempo.
async function sincronizarSessaoLeitura(env, v, reg) {
  if (v.categoria !== "Leitura") return {};
  if (!env.DB_LEITURA_SESSOES) return {};
  if (!v.livroId || typeof v.livroId !== "string" || !ID_RE.test(v.livroId)) {
    // Sem livro escolhido na lista não há nada a vincular; se tinha nome mas sem id válido (app desatualizado), avisa.
    if (!v.livro) return {};
    return { avisoLivro: "O tempo foi salvo, mas sem vínculo com a estante (selecione o livro de novo na lista)." };
  }
  const paginas = Math.max(0, Math.round(Number(v.paginas) || 0));
  try {
    const sessao = await notion(env, "/pages", "POST", {
      parent: { type: "data_source_id", data_source_id: await dsDe(env, env.DB_LEITURA_SESSOES) },
      properties: {
        [PL.sessTitulo]: { title: [{ text: { content: "tempo:" + reg.id } }] },
        [PL.livro]: { relation: [{ id: v.livroId }] },
        [PL.data]: { date: { start: reg.data } },
        [PL.paginas]: { number: paginas },
        [PL.minutos]: { number: reg.minutos },
      },
    });
    const st = await ajustaStatus(env, v.livroId, sessao.id, paginas);
    if (st && st.statusPendente) {
      return { avisoLivro: "O tempo e a leitura foram salvos, mas o status do livro ficou pendente (" + (st.statusErro || "tente de novo em instantes") + ")." };
    }
    return {};
  } catch (e) {
    return { avisoLivro: "O tempo foi salvo, mas o vínculo com a estante falhou: " + mensagemAmiga(e) };
  }
}

// Rotas do Tempo: /api/tudo, /api/data, /api/registro*, /api/config e /api/schema
export async function rotasTempo(c) {
  const { req, env, url, rota, fresco } = c;
  // Tudo de uma vez: registros + configuração + estante e sessões (cada base é consultada uma única vez)
  if (req.method === "GET" && rota === "/api/tudo") {
    const desde = url.searchParams.get("desde");
    if (desde && !dataOk(desde)) throw new HttpErr(400, "Parâmetro 'desde' inválido");
    const temL = !!(env.DB_LEITURA_SESSOES && env.DB_LEITURA_LIVROS);
    const [registros, config, lei, pedal] = await Promise.all([
      listaCache(env, desde, fresco),
      lerConfig(env).catch(() => null),
      env.DB_LEITURA_SESSOES ? dadosLeituraCache(env, fresco).then((d) => ({ d })).catch((e) => ({ erro: mensagemAmiga(e) })) : Promise.resolve({ erro: "Configure DB_LEITURA_SESSOES e DB_LEITURA_LIVROS no Worker." }),
      env.DB_PEDAL ? dadosPedalCache(env, fresco).catch(() => null) : null,
    ]);
    const out = { registros, config, minPorPagina: minPorPagina(env) };
    if (lei.erro) out.leitura = { erro: lei.erro };
    else {
      registros.push(...registrosDeLeitura(env, lei.d, desde, registros));
      if (temL) { out.livros = lei.d.livros.map(livroDe); out.sessoes = lei.d.sess.map(sessaoDe).filter((x) => x.data && x.livro); }
      else out.leitura = { erro: "Configure DB_LEITURA_SESSOES e DB_LEITURA_LIVROS no Worker." };
    }
    registros.push(...registrosDePedal(pedal, desde, registros));
    return json(out);
  }

  // Lista os registros a partir de ?desde=AAAA-MM-DD (mantida por compatibilidade)
  if (req.method === "GET" && rota === "/api/data") {
    const desde = url.searchParams.get("desde");
    if (desde && !dataOk(desde)) throw new HttpErr(400, "Parâmetro 'desde' inválido");
    const registros = await listaCache(env, desde, fresco);
    let erro;
    try { registros.push(...registrosDeLeitura(env, await dadosLeituraCache(env, fresco), desde, registros)); } catch (e) { erro = mensagemAmiga(e); }
    if (env.DB_PEDAL) registros.push(...registrosDePedal(await dadosPedalCache(env, fresco).catch(() => null), desde, registros));
    return json({ registros, leitura: erro ? { erro } : undefined });
  }

  // Cria um registro de tempo
  if (req.method === "POST" && rota === "/api/registro") {
    const b0 = await corpo(req), v = validaRegistro(b0);
    await garantirCategorias(env); // categoria nova na base? cria a opção antes de gravar
    // somar: sem nome e já existe registro do mesmo dia e categoria => soma os minutos nele
    if (b0.somar === true && !v.nome) {
      const existente = await registroDoDia(env, v.categoria, v.data);
      if (existente) {
        const total = lerPagina(existente).minutos + v.minutos;
        if (total > 1440) throw new HttpErr(400, "O total do dia passaria de 1440 minutos");
        const pg = await notion(env, `/pages/${existente.id}`, "PATCH", { properties: { [P.minutos]: { number: total } } });
        return json({ registro: lerPagina(pg), somado: true });
      }
    }
    const ativos = await extrasAtivos(env);
    const page = await notion(env, "/pages", "POST", {
      parent: { type: "data_source_id", data_source_id: await dsId(env) },
      properties: {
        [P.titulo]: { title: [{ text: { content: v.nome || `${v.categoria} ${v.data}` } }] },
        [P.categoria]: { select: { name: v.categoria } },
        [P.data]: { date: { start: v.data } },
        [P.minutos]: { number: v.minutos },
        ...extrasCriar(v, ativos),
      },
    });
    const reg = lerPagina(page);
    const ext = await sincronizarSessaoLeitura(env, v, reg);
    const out = Object.assign({ registro: reg }, ext);
    if (v.temLivro && v.livro && !ativos) out.avisoLivro = "O tempo foi salvo, mas o vínculo com o livro não (coluna 'Livro' indisponível na base).";
    return json(out);
  }

  // Apaga (arquiva) um registro: DELETE /api/registro?id=...
  if (req.method === "DELETE" && rota === "/api/registro") {
    const p = await registroDe(env, url.searchParams.get("id"));
    await notion(env, `/pages/${p.id}`, "PATCH", { archived: true });
    return json({ ok: true });
  }

  // Soma minutos a um registro existente: POST /api/registro/somar { id, minutos }
  if (req.method === "POST" && rota === "/api/registro/somar") {
    const b = await corpo(req), add = num(b.minutos);
    if (!Number.isFinite(add) || add < 0 || add > 1440) throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
    const p = await registroDe(env, b.id);
    if (add === 0 && lerPagina(p).categoria !== "Tela") throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
    const total = lerPagina(p).minutos + add;
    if (total > 1440) throw new HttpErr(400, "O total do dia passaria de 1440 minutos");
    const pg = await notion(env, `/pages/${p.id}`, "PATCH", { properties: { [P.minutos]: { number: total } } });
    return json({ registro: lerPagina(pg) });
  }

  // Unifica registros sem nome da mesma data e categoria: POST /api/registro/mesclar
  // (limite de chamadas por requisição: o site repete enquanto "restantes" > 0)
  if (req.method === "POST" && rota === "/api/registro/mesclar") {
    const regs = await listaRegistros(env, somaDias(hojeBR(), -400));
    const grupos = new Map();
    for (const r of regs) {
      if (!r.data || !CATEGORIAS.includes(r.categoria) || r.livro || r.nome !== `${r.categoria} ${r.data}`) continue;
      const k = r.data + "|" + r.categoria;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(r);
    }
    const ORC = 35;
    let orcamento = ORC, arquivados = 0, restantes = 0, ignorados = 0;
    for (const g of grupos.values()) {
      if (g.length < 2) continue;
      const total = g.reduce((a, r) => a + r.minutos, 0);
      if (total > 1440) { ignorados++; continue; }
      if (g.length > orcamento && orcamento < ORC) { restantes++; continue; }
      const [manter, ...resto] = g;
      await notion(env, `/pages/${manter.id}`, "PATCH", { properties: { [P.minutos]: { number: total } } });
      let jaSomado = 0;
      try {
        for (const r of resto) { await notion(env, `/pages/${r.id}`, "PATCH", { archived: true }); jaSomado += r.minutos; arquivados++; }
      } catch (e) {
        // falhou no meio: o registro mantido fica só com o que já foi absorvido, para não duplicar minutos
        await notion(env, `/pages/${manter.id}`, "PATCH", { properties: { [P.minutos]: { number: manter.minutos + jaSomado } } }).catch(() => {});
        throw e;
      }
      orcamento -= g.length;
    }
    return json({ ok: true, arquivados, restantes, ignorados });
  }

  // Edita um registro: PATCH /api/registro?id=...
  if (req.method === "PATCH" && rota === "/api/registro") {
    const p0 = await registroDe(env, url.searchParams.get("id"));
    const v = validaRegistro(await corpo(req));
    const page = await notion(env, `/pages/${p0.id}`, "PATCH", {
      properties: {
        [P.titulo]: { title: [{ text: { content: v.nome || `${v.categoria} ${v.data}` } }] },
        [P.categoria]: { select: { name: v.categoria } },
        [P.data]: { date: { start: v.data } },
        [P.minutos]: { number: v.minutos },
        ...extrasAtualizar(v, await extrasAtivos(env)),
      },
    });
    return json({ registro: lerPagina(page) });
  }

  // Lê as configurações (metas, folgas): GET /api/config
  if (req.method === "GET" && rota === "/api/config") return json({ config: await lerConfig(env) });

  // Salva as configurações: PUT /api/config
  // O site de tempo não conhece as metas de leitura (nem a meta diária de páginas): o que já está salvo é mantido.
  if (req.method === "PUT" && rota === "/api/config") {
    const b = await corpo(req), novo = limpaConfig(b);
    const atual = await lerConfig(env);
    if (atual) {
      if (b.pag === undefined && Number.isInteger(atual.pag) && atual.pag >= 1 && atual.pag <= 10000) novo.pag = atual.pag;
      if (b.leitura === undefined) { const l = limpaLeitura(atual.leitura, false); if (Object.keys(l).length) novo.leitura = l; }
      if (b.estudo === undefined) { const e = limpaEstudo(atual.estudo, false); if (Object.keys(e).length) novo.estudo = e; }
      if (b.periodo === undefined) { const pe = limpaPeriodo(atual.periodo, false); if (Object.keys(pe).length) novo.periodo = pe; }
      if (b.banco === undefined) { const bh = limpaBanco(atual.banco); if (bh.desde) novo.banco = bh; }
      if (b.pedal === undefined) { const pd = limpaPedal(atual.pedal, false); if (Object.keys(pd).length) novo.pedal = pd; }
      if (b.sugestoes === undefined) { const sg = limpaSugestoes(atual.sugestoes, false); if (sg.length) novo.sugestoes = sg; }
      if (b.semanas === undefined) { const sv = limpaSemanas(atual.semanas, false); if (Object.keys(sv).length) novo.semanas = sv; }
      if (b.checkins === undefined) { const ck = limpaCheckins(atual.checkins, false); if (Object.keys(ck).length) novo.checkins = ck; }
      if (b.revisoesSemanais === undefined) { const rs = limpaRevisoesSemanais(atual.revisoesSemanais, false); if (Object.keys(rs).length) novo.revisoesSemanais = rs; }
    }
    delete novo.portais; // o navegador não sobrescreve os portais por aqui
    if (atual?.portais) novo.portais = atual.portais;
    await gravaConfig(env, novo);
    return json({ ok: true });
  }

  // Prints das sugestões do site: ficam como blocos de imagem na página de configuração (linha "__config__").
  // GET ?id=<bloco> devolve a imagem · PUT { imagem: "data:image/jpeg;base64,..." } anexa e devolve { id } · DELETE ?id=<bloco> remove.
  if (rota === "/api/sugestao/imagem") {
    const cfg = await idConfig(env);
    const doBloco = async (id) => {
      if (!ID_RE.test(id || "")) throw new HttpErr(400, "ID inválido");
      const b = await notion(env, `/blocks/${id}`);
      if (b.type !== "image" || b.archived || b.in_trash || semTracos(b.parent?.page_id) !== semTracos(cfg)) throw new HttpErr(404, "Imagem não encontrada");
      return b;
    };
    if (req.method === "GET") {
      const b = await doBloco(url.searchParams.get("id")), u = b.image?.file?.url || b.image?.external?.url;
      if (!u) throw new HttpErr(404, "Imagem não encontrada");
      const r = await fetch(u, { signal: AbortSignal.timeout(15000) }), ct = r.headers.get("Content-Type") || "";
      if (!r.ok || !/^image\/(jpeg|png|webp|gif)/.test(ct)) throw new HttpErr(502, "Não foi possível obter a imagem");
      return new Response(r.body, { headers: { "Content-Type": ct, "Cache-Control": "private, max-age=2592000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" } });
    }
    if (req.method === "PUT") {
      const b = await corpo(req), up = await enviaImagemNotion(env, b.imagem, "print");
      const r = await notion(env, `/blocks/${cfg}/children`, "PATCH", { children: [{ type: "image", image: { type: "file_upload", file_upload: { id: up } } }] });
      const bloco = (r.results || []).find((x) => x.type === "image") || (r.results || [])[0];
      if (!bloco) throw new HttpErr(502, "Não foi possível anexar a imagem");
      return json({ ok: true, id: bloco.id });
    }
    if (req.method === "DELETE") {
      const b = await doBloco(url.searchParams.get("id"));
      await notion(env, `/blocks/${b.id}`, "DELETE");
      return json({ ok: true });
    }
    throw new HttpErr(405, "Método não permitido");
  }

  // Ajuda a descobrir os nomes reais das colunas: GET /api/schema
  if (req.method === "GET" && rota === "/api/schema") {
    const db = await notion(env, `/data_sources/${await dsId(env)}`);
    const colunas = {};
    for (const [nome, v] of Object.entries(db.properties)) {
      colunas[nome] = v.type + (v.select ? " [" + v.select.options.map((o) => o.name).join(" / ") + "]" : "");
    }
    return json({ colunas });
  }
  return null;
}
