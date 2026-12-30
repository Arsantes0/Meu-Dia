// Leitura: livros, sessões de leitura, metas e capas.
import { P, PL, STATUS_LIVRO } from "../colunas.js";
import { gravaConfig, lerConfig, limpaConfig, limpaLeitura, metasDe } from "../configuracao.js";
import { NV, comCache, consultaDb, dsDe, dsId, notion, paginaDe } from "../notion.js";
import { HttpErr, ID_RE, corpo, dataOk, hojeBR, json, mensagemAmiga, limpa, num, semTracos, somaDias, txt } from "../util.js";

// ----- Capa do livro: guardada como capa (cover) da página do livro no Notion -----
const capaUrl = (p) => p.cover?.file?.url || p.cover?.external?.url || null;

// versão estável da capa (muda só quando a imagem muda; a URL assinada do Notion expira e muda sempre)
const capaVer = (p) => {
  const u = capaUrl(p); if (!u) return null;
  let s; try { s = new URL(u).pathname; } catch { s = u; }
  let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

async function enviaCapa(env, id, imagem) {
  if (imagem === null) return capaVer(await notion(env, `/pages/${id}`, "PATCH", { cover: null }));
  if (typeof imagem !== "string" || imagem.length > 1_000_000) throw new HttpErr(400, "Imagem inválida ou grande demais");
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(imagem);
  if (!m) throw new HttpErr(400, "Formato de imagem inválido (use JPEG, PNG ou WebP)");
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), ext = m[1] === "image/jpeg" ? "jpg" : m[1].slice(6);
  const up = await notion(env, "/file_uploads", "POST", { filename: `capa.${ext}`, content_type: m[1] });
  const fd = new FormData(); fd.append("file", new Blob([bytes], { type: m[1] }), `capa.${ext}`);
  const r = await fetch(`https://api.notion.com/v1/file_uploads/${up.id}/send`, {
    method: "POST", headers: { Authorization: "Bearer " + env.NOTION_TOKEN, "Notion-Version": NV }, body: fd, signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.message || "Falha ao enviar a imagem ao Notion (" + r.status + ")"); }
  return capaVer(await notion(env, `/pages/${id}`, "PATCH", { cover: { type: "file_upload", file_upload: { id: up.id } } }));
}

export const livroDe = (p) => ({
  capa: capaVer(p),
  id: p.id,
  titulo: txt(p.properties[PL.livroTitulo]?.title),
  autor: txt(p.properties[PL.autor]?.rich_text),
  paginas: p.properties[PL.totalPag]?.number || 0,
  status: p.properties[PL.status]?.select?.name || "Quero ler",
  nota: p.properties[PL.nota]?.number ?? null,
});

export const sessaoDe = (p) => ({
  id: p.id,
  livro: p.properties[PL.livro]?.relation?.[0]?.id,
  data: p.properties[PL.data]?.date?.start?.slice(0, 10),
  paginas: p.properties[PL.paginas]?.number || 0,
  minutos: p.properties[PL.minutos]?.number || 0,
});

// Busca livros e sessões uma única vez (usado por /api/tudo, /api/data e /api/leitura)
export const dadosLeituraCache = (env, fresco) => comCache("leitura", fresco, () => dadosLeitura(env));

async function dadosLeitura(env) {
  if (!env.DB_LEITURA_SESSOES) return null;
  const [livros, sess] = await Promise.all([
    env.DB_LEITURA_LIVROS ? consultaDb(env, env.DB_LEITURA_LIVROS) : [],
    consultaDb(env, env.DB_LEITURA_SESSOES),
  ]);
  return { livros, sess };
}

// Sessões viram registros de tempo da categoria Leitura. Sessões só com páginas (minutos = 0)
// entram com minutos ESTIMADOS (ritmo médio min/página do próprio histórico; padrão MIN_POR_PAGINA ou 2).
// Ritmo médio (min/página) das sessões que têm os dois números; sem histórico, usa MIN_POR_PAGINA ou 2
export const minPorPagina = (env) => (Number(env.MIN_POR_PAGINA) > 0 ? Number(env.MIN_POR_PAGINA) : 2);

// Depois de salvar uma sessão, ajusta o status do livro aqui no servidor (uma só chamada para o site).
// A sessão já foi gravada: se o ajuste falhar, devolvemos o status pretendido para o site tentar de novo.
export async function ajustaStatus(env, livroId, sessaoId, paginas) {
  let novo = null;
  try {
    const livro = livroDe(await paginaDe(env, livroId, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS));
    const outras = await consultaDb(env, env.DB_LEITURA_SESSOES, { property: PL.livro, relation: { contains: livroId } });
    // a sessão recém-criada pode ou não aparecer na consulta: somamos as demais e acrescentamos a nova
    const lidas = paginas + outras.filter((p) => semTracos(p.id) !== semTracos(sessaoId)).reduce((a, p) => a + sessaoDe(p).paginas, 0);
    novo = livro.paginas > 0 && lidas >= livro.paginas ? "Lido" : livro.status === "Quero ler" ? "Lendo" : livro.status;
    if (novo !== livro.status) await notion(env, `/pages/${livroId}`, "PATCH", { properties: { [PL.status]: { select: { name: novo } } } });
    return { status: novo };
  } catch (e) {
    return { statusPendente: novo, statusErro: mensagemAmiga(e) };
  }
}

// Um registro de Leitura feito no Tempo com livro também cria uma sessão no diário. Essa sessão NÃO pode
// virar um segundo registro de tempo, senão os mesmos minutos contam duas vezes.
// Sessões novas levam o título "tempo:<id do registro>"; as antigas são reconhecidas por data + minutos + livro.
function semEspelhos(lista, registros, titulos) {
  const semTr = (id) => String(id).replace(/-/g, "");
  const doTempo = registros.filter((r) => !r.externo && r.categoria === "Leitura");
  const ids = new Set(doTempo.map((r) => semTr(r.id)));
  const usados = new Set(), fora = new Set();
  for (const s of lista) {
    const id = semTr(s.origem);
    if (id && ids.has(id)) { usados.add(id); fora.add(s.id); }
  }
  for (const s of lista) {
    if (s.origem || !(s.min > 0)) continue;
    const par = doTempo.find((r) => !usados.has(semTr(r.id)) && r.livro && r.data === s.data && r.minutos === s.min && r.livro === limpa(titulos[s.livro]));
    if (par) { usados.add(semTr(par.id)); fora.add(s.id); }
  }
  return lista.filter((s) => !fora.has(s.id));
}

export function registrosDeLeitura(env, dados, desde, registros = []) {
  if (!dados) return [];
  const titulos = {};
  for (const l of dados.livros) titulos[l.id] = txt(l.properties[PL.livroTitulo]?.title);
  const lista = dados.sess.map((p) => {
    const pr = p.properties;
    const marca = /^tempo:(.+)$/.exec(txt(pr[PL.sessTitulo]?.title));
    return { id: p.id, origem: marca ? marca[1] : "", livro: pr[PL.livro]?.relation?.[0]?.id, data: pr[PL.data]?.date?.start?.slice(0, 10) || "",
      pag: pr[PL.paginas]?.number || 0, min: pr[PL.minutos]?.number || 0 };
  });
  let sm = 0, sp = 0;
  for (const s of lista) if (s.min > 0 && s.pag > 0) { sm += s.min; sp += s.pag; }
  const minPag = sp > 0 ? sm / sp : minPorPagina(env);
  return semEspelhos(lista, registros, titulos).filter((s) => s.data && (!desde || s.data >= desde) && (s.min > 0 || s.pag > 0)).map((s) => {
    const estimado = !(s.min > 0);
    return {
      id: "diario:" + s.id, externo: true, categoria: "Leitura", estimado,
      nome: "📚 " + (titulos[s.livro] || "Leitura") + (s.pag ? ` · ${s.pag} p` : ""),
      data: s.data,
      minutos: estimado ? Math.max(1, Math.round(s.pag * minPag)) : s.min,
    };
  });
}

// Antes de renomear ou excluir um livro, cuida do que se liga a ele PELO TÍTULO:
// 1) sessões antigas criadas pelo Tempo (sem "tempo:<id>") ganham a marca, para não contarem em dobro;
// 2) ao renomear, os registros do Tempo passam a ter o título novo, em lotes (o site repete enquanto "restantes" > 0).
const LOTE_TITULO = 30;
async function ajustaVinculos(env, id, antigo, novo) {
  if (!env.DB_TEMPO || !antigo) return 0;
  const ds = await dsId(env);
  if (!(await notion(env, `/data_sources/${ds}`)).properties?.[P.livro]) return 0;
  const regs = [];
  let cursor;
  do {
    const r = await notion(env, `/data_sources/${ds}/query`, "POST", { page_size: 100, filter: { property: P.livro, rich_text: { equals: antigo } }, ...(cursor ? { start_cursor: cursor } : {}) });
    regs.push(...r.results);
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  if (!regs.length) return 0;
  const sess = await consultaDb(env, env.DB_LEITURA_SESSOES, { property: PL.livro, relation: { contains: id } });
  const marcados = new Set(sess.map((s) => /^tempo:(.+)$/.exec(txt(s.properties[PL.sessTitulo]?.title))?.[1]).filter(Boolean).map(semTracos));
  let orcamento = LOTE_TITULO;
  for (const s of sess) {
    const min = s.properties[PL.minutos]?.number || 0;
    if (txt(s.properties[PL.sessTitulo]?.title).startsWith("tempo:") || !(min > 0)) continue;
    const par = regs.find((g) => !marcados.has(semTracos(g.id)) && g.properties[P.data]?.date?.start?.slice(0, 10) === s.properties[PL.data]?.date?.start?.slice(0, 10) && g.properties[P.minutos]?.number === min);
    if (!par) continue;
    if (!orcamento) return regs.length;
    await notion(env, `/pages/${s.id}`, "PATCH", { properties: { [PL.sessTitulo]: { title: [{ text: { content: "tempo:" + par.id } }] } } });
    marcados.add(semTracos(par.id)); orcamento--;
  }
  if (novo === null) return 0; // exclusão: os registros do Tempo guardam o título como histórico
  const lote = regs.slice(0, orcamento);
  for (const g of lote) await notion(env, `/pages/${g.id}`, "PATCH", { properties: { [P.livro]: { rich_text: [{ text: { content: novo } }] } } });
  return regs.length - lote.length;
}

// Rotas da Leitura: estante, sessões, metas e capas
export async function rotasLeitura(c) {
  const { req, env, url, rota, fresco } = c;
  // ----- Leitura: estante e sessões (substitui o Worker do Diário de leitura) -----
  if (["/api/leitura", "/api/sessao", "/api/livro", "/api/livro/capa", "/api/capa"].includes(rota) && !(env.DB_LEITURA_SESSOES && env.DB_LEITURA_LIVROS))
    throw new HttpErr(400, "Configure DB_LEITURA_SESSOES e DB_LEITURA_LIVROS no Worker.");

  if (req.method === "GET" && rota === "/api/leitura") {
    const [d, cfg] = await Promise.all([dadosLeituraCache(env, fresco), lerConfig(env).catch(() => null)]);
    return json({
      hoje: hojeBR(), livros: d.livros.map(livroDe), sessoes: d.sess.map(sessaoDe).filter((x) => x.data && x.livro),
      metas: metasDe(cfg), minPorPagina: minPorPagina(env),
    });
  }
  // Metas de leitura: PUT { dia?, mes?, ano?, livro?: { id, inicio, fim } } (fim: null remove a meta do livro; mes/ano: null remove)
  if (req.method === "PUT" && rota === "/api/leitura/metas") {
    const b = await corpo(req);
    const cfg = limpaConfig((await lerConfig(env)) || {}); // lê o que já existe para mexer só no que foi enviado
    const lei = { ...(cfg.leitura || {}), livros: { ...((cfg.leitura && cfg.leitura.livros) || {}) } };
    let mudou = false;
    if (b.dia !== undefined) {
      const n = num(b.dia);
      if (!Number.isInteger(n) || n < 1 || n > 10000) throw new HttpErr(400, "Meta diária inválida (de 1 a 10000 páginas)");
      lei.dia = n; cfg.pag = n; mudou = true;
    }
    for (const [k, nome] of [["mes", "mensal"], ["ano", "anual"]]) {
      if (b[k] === undefined) continue;
      if (b[k] === null || b[k] === "") delete lei[k];
      else {
        const n = num(b[k]);
        if (!Number.isInteger(n) || n < 1 || n > 1000000) throw new HttpErr(400, "Meta " + nome + " inválida");
        lei[k] = n;
      }
      mudou = true;
    }
    if (b.livro !== undefined) {
      const lv = b.livro;
      if (!lv || typeof lv !== "object" || !ID_RE.test(lv.id || "")) throw new HttpErr(400, "Livro inválido");
      if (lv.fim === null) delete lei.livros[lv.id];
      else {
        if (!dataOk(lv.inicio) || !dataOk(lv.fim) || lv.fim < lv.inicio) throw new HttpErr(400, "Datas da meta inválidas (use AAAA-MM-DD; o prazo não pode ser antes do início)");
        if (!env.DB_LEITURA_LIVROS) throw new HttpErr(400, "Configure DB_LEITURA_LIVROS no Worker.");
        await paginaDe(env, lv.id, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS); // só livros da estante
        const ant = lei.livros[lv.id] || {};
        // não enviado = mantém o ritmo salvo; null, "" ou 0 = remove
        const semRitmo = lv.paginasDia === null || lv.paginasDia === "" || lv.paginasDia === 0;
        const pd = lv.paginasDia === undefined ? (ant.paginasDia ?? null) : semRitmo ? null : num(lv.paginasDia);
        if (pd !== null && (!Number.isInteger(pd) || pd < 1 || pd > 1000)) throw new HttpErr(400, "Ritmo em páginas/dia inválido (de 1 a 1000)");
        lei.livros[lv.id] = { inicio: lv.inicio, fim: lv.fim, ...(pd ? { paginasDia: pd } : {}) };
      }
      mudou = true;
    }
    if (!mudou) throw new HttpErr(400, "Nada para atualizar");
    const corte = somaDias(hojeBR(), -730); // prazos encerrados há mais de 2 anos saem (mantém a configuração pequena)
    for (const [id, m] of Object.entries(lei.livros)) if (m.fim < corte) delete lei.livros[id];
    const limpa2 = limpaLeitura(lei);
    if (Object.keys(limpa2).length) cfg.leitura = limpa2; else delete cfg.leitura;
    await gravaConfig(env, cfg);
    return json({ ok: true, metas: metasDe(cfg) });
  }
  if (req.method === "POST" && rota === "/api/sessao") {
    const b = await corpo(req), paginas = num(b.paginas), minutos = b.minutos == null || b.minutos === "" ? 0 : num(b.minutos);
    if (!ID_RE.test(b.livro || "")) throw new HttpErr(400, "Livro inválido");
    if (!Number.isFinite(paginas) || paginas <= 0 || paginas > 10000) throw new HttpErr(400, "Páginas deve ser um número maior que zero");
    if (!Number.isFinite(minutos) || minutos < 0 || minutos > 1440) throw new HttpErr(400, "Minutos inválidos");
    if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
    const sessao = await notion(env, "/pages", "POST", {
      parent: { type: "data_source_id", data_source_id: await dsDe(env, env.DB_LEITURA_SESSOES) },
      properties: {
        [PL.sessTitulo]: { title: [{ text: { content: b.data } }] },
        [PL.livro]: { relation: [{ id: b.livro }] },
        [PL.data]: { date: { start: b.data } },
        [PL.paginas]: { number: paginas },
        [PL.minutos]: { number: minutos },
      },
    });
    return json({ ok: true, ...(await ajustaStatus(env, b.livro, sessao.id, paginas)) });
  }
  if (req.method === "POST" && rota === "/api/livro") {
    const b = await corpo(req), paginas = num(b.paginas), titulo = limpa(b.titulo);
    if (!titulo) throw new HttpErr(400, "Informe o título");
    if (!Number.isFinite(paginas) || paginas <= 0 || paginas > 10000) throw new HttpErr(400, "Total de páginas inválido");
    const nova = await notion(env, "/pages", "POST", {
      parent: { type: "data_source_id", data_source_id: await dsDe(env, env.DB_LEITURA_LIVROS) },
      properties: {
        [PL.livroTitulo]: { title: [{ text: { content: titulo } }] },
        [PL.autor]: { rich_text: [{ text: { content: limpa(b.autor) } }] },
        [PL.totalPag]: { number: Math.round(paginas) },
        [PL.status]: { select: { name: "Quero ler" } },
      },
    });
    // capa opcional: se falhar, o livro já foi criado e o aviso volta na resposta
    if (b.imagem) { try { await enviaCapa(env, nova.id, b.imagem); } catch (e) { return json({ ok: true, capaErro: mensagemAmiga(e, "Não foi possível enviar a capa") }); } }
    return json({ ok: true });
  }
  if (req.method === "PATCH" && rota === "/api/livro") {
    const b = await corpo(req);
    const props = {};
    if (b.status != null) {
      if (!STATUS_LIVRO.includes(b.status)) throw new HttpErr(400, "Status inválido");
      props[PL.status] = { select: { name: b.status } };
    }
    if (b.nota != null) {
      const n = num(b.nota);
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new HttpErr(400, "Nota inválida");
      props[PL.nota] = { number: n };
    }
    if (b.titulo !== undefined) {
      if (!limpa(b.titulo)) throw new HttpErr(400, "Informe o título");
      props[PL.livroTitulo] = { title: [{ text: { content: limpa(b.titulo) } }] };
    }
    if (b.autor !== undefined) props[PL.autor] = { rich_text: [{ text: { content: limpa(b.autor) } }] };
    if (b.paginas !== undefined) {
      const n = num(b.paginas);
      if (!Number.isFinite(n) || n <= 0 || n > 10000) throw new HttpErr(400, "Total de páginas inválido");
      props[PL.totalPag] = { number: Math.round(n) };
    }
    if (!Object.keys(props).length) throw new HttpErr(400, "Nada para atualizar");
    const atual = livroDe(await paginaDe(env, b.id, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS)); // só consulta o Notion depois de validar
    const titulo = b.titulo === undefined ? null : limpa(b.titulo);
    if (titulo && titulo !== atual.titulo) {
      const outros = (await consultaDb(env, env.DB_LEITURA_LIVROS)).map(livroDe).filter((l) => semTracos(l.id) !== semTracos(b.id));
      if (outros.some((l) => limpa(l.titulo) === titulo)) throw new HttpErr(400, "Já existe um livro com esse título");
      // com outro livro de mesmo título antigo não dá para saber de quem é cada registro: não mexe neles
      if (!outros.some((l) => limpa(l.titulo) === limpa(atual.titulo))) {
        const restantes = await ajustaVinculos(env, b.id, limpa(atual.titulo), titulo);
        if (restantes) return json({ ok: true, restantes });
      }
    }
    await notion(env, `/pages/${b.id}`, "PATCH", { properties: props });
    return json({ ok: true });
  }
  // Excluir livro: DELETE /api/livro?id=... (vai para a lixeira do Notion; as sessões de leitura ficam)
  if (req.method === "DELETE" && rota === "/api/livro") {
    const id = url.searchParams.get("id");
    const atual = livroDe(await paginaDe(env, id, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS));
    const restantes = await ajustaVinculos(env, id, limpa(atual.titulo), null);
    if (restantes) return json({ ok: true, restantes });
    await notion(env, `/pages/${id}`, "PATCH", { archived: true });
    return json({ ok: true });
  }

  // Capa do livro: GET devolve a imagem (com cache longo; ?v= muda quando a capa muda)
  if (req.method === "GET" && rota === "/api/capa") {
    const p = await paginaDe(env, url.searchParams.get("id"), await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS);
    const u = capaUrl(p); if (!u) throw new HttpErr(404, "Livro sem capa");
    const r = await fetch(u, { signal: AbortSignal.timeout(15000) }), ct = r.headers.get("Content-Type") || "";
    if (!r.ok || !/^image\/(jpeg|png|webp|gif)/.test(ct)) throw new HttpErr(502, "Não foi possível obter a capa");
    return new Response(r.body, { headers: { "Content-Type": ct, "Cache-Control": "private, max-age=2592000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" } });
  }
  // PUT { id, imagem: "data:image/jpeg;base64,..." } envia/troca a capa; imagem: null remove
  if (req.method === "PUT" && rota === "/api/livro/capa") {
    const b = await corpo(req);
    if (!("imagem" in b)) throw new HttpErr(400, "Informe a imagem (ou null para remover)");
    await paginaDe(env, b.id, await dsDe(env, env.DB_LEITURA_LIVROS), env.DB_LEITURA_LIVROS);
    return json({ ok: true, capa: await enviaCapa(env, b.id, b.imagem) });
  }

  if ((req.method === "PATCH" || req.method === "DELETE") && rota === "/api/sessao") {
    const p = await paginaDe(env, url.searchParams.get("id"), await dsDe(env, env.DB_LEITURA_SESSOES), env.DB_LEITURA_SESSOES);
    if (req.method === "DELETE") {
      await notion(env, `/pages/${p.id}`, "PATCH", { archived: true });
      return json({ ok: true });
    }
    const b = await corpo(req), paginas = num(b.paginas), minutos = b.minutos == null || b.minutos === "" ? 0 : num(b.minutos);
    if (!ID_RE.test(b.livro || "")) throw new HttpErr(400, "Livro inválido");
    if (!Number.isFinite(paginas) || paginas <= 0 || paginas > 10000) throw new HttpErr(400, "Páginas deve ser um número maior que zero");
    if (!Number.isFinite(minutos) || minutos < 0 || minutos > 1440) throw new HttpErr(400, "Minutos inválidos");
    if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
    await notion(env, `/pages/${p.id}`, "PATCH", { properties: {
      // mantém o vínculo "tempo:<id>" de sessões criadas pelo Tempo (ver semEspelhos)
      ...(txt(p.properties[PL.sessTitulo]?.title).startsWith("tempo:") ? {} : { [PL.sessTitulo]: { title: [{ text: { content: b.data } }] } }),
      [PL.livro]: { relation: [{ id: b.livro }] },
      [PL.data]: { date: { start: b.data } },
      [PL.paginas]: { number: paginas },
      [PL.minutos]: { number: minutos },
    } });
    return json({ ok: true, ...(await ajustaStatus(env, b.livro, p.id, paginas)) });
  }
  return null;
}
