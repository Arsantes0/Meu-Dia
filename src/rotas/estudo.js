// Estudo: assuntos, sessões de estudo e agendamento das revisões (a regra fica em public/js/estudo/revisao.js).
import { INTERVALOS, NOTAS_VALIDAS, agendaRevisao, proxRevisao, refazAgenda } from "../../public/js/estudo/revisao.js";
import { PE, STATUS_ESTUDO, TIPOS_ESTUDO } from "../colunas.js";
import { gravaConfig, lerConfig, limpaConfig, limpaEstudo } from "../configuracao.js";
import { comCache, consultaDb, dsDe, notion, paginaDe } from "../notion.js";
import { ajustaRegistroDoDia } from "./tempo.js";
import { HttpErr, corpo, dataOk, diasEntre, hojeBR, json, mensagemAmiga, limpa, num, somaDias, txt } from "../util.js";

const assuntoDe = (p) => ({
  id: p.id,
  titulo: txt(p.properties[PE.titulo]?.title),
  materia: p.properties[PE.materia]?.select?.name || "",
  status: p.properties[PE.status]?.select?.name || "A estudar",
  meta: p.properties[PE.meta]?.number ?? null,
  prazo: p.properties[PE.prazo]?.date?.start?.slice(0, 10) || null,
  prox: p.properties[PE.prox]?.date?.start?.slice(0, 10) || null,
  revs: p.properties[PE.revs]?.number || 0,
  intervalo: p.properties[PE.intervalo]?.number ?? null,   // último intervalo agendado (dias)
  facil: p.properties[PE.facil]?.number ?? null,           // fator de facilidade (cresce com acertos, cai com erros)
  metaItens: p.properties[PE.metaItens]?.number ?? null,   // meta por contagem (ex.: 30 fichamentos)
  feitos: p.properties[PE.feitos]?.number || 0,            // itens já feitos
  unidade: txt(p.properties[PE.unidade]?.rich_text),       // nome do item (ex.: fichamentos)
});

// Sessão cujos minutos foram somados no Tempo leva esta marca no título (o site não exibe o título da sessão).
const MARCA_TEMPO = " · no Tempo";
const espelhada = (p) => txt(p.properties[PE.sTitulo]?.title).endsWith(MARCA_TEMPO);
// Leva ao Tempo a mudança de uma sessão já marcada; devolve um aviso se não der.
async function ajustaTempo(env, mudancas) {
  try {
    for (const [data, delta] of mudancas) if (data && delta) await ajustaRegistroDoDia(env, "Estudo", data, delta);
    return null;
  } catch (e) { return "A sessão foi salva, mas o tempo na página Tempo não foi atualizado (" + mensagemAmiga(e) + "). Confira o registro de Estudo do dia."; }
}

const sessEstudoDe = (p) => ({
  id: p.id,
  assunto: p.properties[PE.sAssunto]?.relation?.[0]?.id,
  data: p.properties[PE.sData]?.date?.start?.slice(0, 10),
  minutos: p.properties[PE.sMin]?.number || 0,
  tipo: p.properties[PE.sTipo]?.select?.name || "Estudo",
  nota: p.properties[PE.sNota]?.number ?? null,            // desempenho na revisão: 1 Errei, 2 Difícil, 3 Bom, 4 Fácil
  espelhada: espelhada(p),                                 // minutos somados no registro "Estudo" do Tempo
});

const dadosEstudoCache = (env, fresco) => comCache("estudo", fresco, async () => {
  const [a, s, c] = await Promise.all([
    consultaDb(env, env.DB_ESTUDO_ASSUNTOS),
    consultaDb(env, env.DB_ESTUDO_SESSOES), // histórico inteiro: metas por assunto e "Tudo" dependem dele
    lerConfig(env).catch(() => null), // metas semanais e autoavaliações; se falhar, o resto da página funciona
  ]);
  return { a, s, c };
});

const opcDia = (v, nome) => { if (v == null || v === "") return null; if (!dataOk(v)) throw new HttpErr(400, nome + " inválido (use AAAA-MM-DD)"); return v; };

const opcMeta = (v) => { if (v == null || v === "") return null; const n = num(v); if (!Number.isFinite(n) || n <= 0 || n > 100000) throw new HttpErr(400, "Meta em minutos inválida"); return Math.round(n); };

// Grava propriedades; se a base do Notion ainda não tem as colunas opcionais, grava o resto e avisa
const OPC_ASSUNTO = [PE.intervalo, PE.facil, PE.metaItens, PE.feitos, PE.unidade], OPC_SESSAO = [PE.sNota];

const AVISO_PROPS = 'Algumas colunas opcionais não existem no Notion e não foram gravadas. Crie na base Assuntos: "Intervalo (dias)", "Facilidade", "Meta (itens)" e "Itens feitos" (Número) e "Unidade" (Texto); na base Sessões: "Desempenho" (Número).';

const opcItens = (v) => { if (v == null || v === "") return null; const n = num(v); if (!Number.isInteger(n) || n <= 0 || n > 100000) throw new HttpErr(400, "Meta de itens inválida"); return n; };
const lerFeitos = (v) => { const n = num(v); if (!Number.isInteger(n) || n < 0 || n > 100000) throw new HttpErr(400, "Itens feitos inválido"); return n; };
const textoNotion = (s) => (s ? [{ text: { content: s } }] : []);

async function gravaOpc(props, opc, enviar) {
  try { return { r: await enviar(props), perdeu: false }; }
  catch (e) {
    if (!/is not a property that exists|property.*(does not exist|not found)/i.test(e.message) || !opc.some((k) => k in props)) throw e;
    return { r: await enviar(Object.fromEntries(Object.entries(props).filter(([k]) => !opc.includes(k)))), perdeu: true };
  }
}

const lerNota = (v) => { if (v == null || v === "") return null; const n = Math.round(num(v)); if (!NOTAS_VALIDAS.includes(n)) throw new HttpErr(400, "Desempenho inválido (1 a 4)"); return n; };

// Depois de editar ou apagar uma revisão, recalcula contagem e próxima data do assunto.
// "mudada" é a sessão como ficou (null = apagada).
async function refazAssunto(env, antes, mudada) {
  try {
    const atual = assuntoDe(await assuntoValido(env, antes.assunto));
    const outras = (await consultaDb(env, env.DB_ESTUDO_SESSOES)).map(sessEstudoDe).filter((s) => s.assunto === antes.assunto && s.id !== antes.id && s.data);
    const ag = refazAgenda(mudada ? [...outras, mudada] : outras);
    const props = { [PE.revs]: { number: ag ? ag.revs : 0 }, [PE.intervalo]: { number: ag ? ag.intervalo : 1 }, [PE.facil]: { number: ag ? ag.facil : null } };
    if (atual.status !== "Dominado") props[PE.prox] = { date: { start: ag ? ag.prox : antes.data } };
    const g = await gravaOpc(props, OPC_ASSUNTO, (pr) => notion(env, `/pages/${atual.id}`, "PATCH", { properties: pr }));
    return { assunto: assuntoDe(g.r) };
  } catch (e) { return { aviso: "A sessão foi alterada, mas a próxima revisão do assunto não foi recalculada (" + mensagemAmiga(e) + ")." }; }
}

async function assuntoValido(env, id) {
  return paginaDe(env, id, await dsDe(env, env.DB_ESTUDO_ASSUNTOS), env.DB_ESTUDO_ASSUNTOS);
}

// Rotas do Estudo: /api/estudo, /assunto e /sessao
export async function rotasEstudo(c) {
  const { req, env, url, rota, fresco } = c;
  // ----- Estudo (site em /estudo) -----
  if (rota.startsWith("/api/estudo") && !(env.DB_ESTUDO_ASSUNTOS && env.DB_ESTUDO_SESSOES))
    throw new HttpErr(400, "Configure DB_ESTUDO_ASSUNTOS e DB_ESTUDO_SESSOES no Worker.");

  if (req.method === "GET" && rota === "/api/estudo") {
    const d = await dadosEstudoCache(env, fresco);
    return json({ hoje: hojeBR(), assuntos: d.a.map(assuntoDe).filter((x) => x.titulo), sessoes: d.s.map(sessEstudoDe).filter((x) => x.data && x.assunto), cfg: limpaEstudo(d.c && d.c.estudo, false) });
  }
  if (req.method === "POST" && rota === "/api/estudo/assunto") {
    const b = await corpo(req), titulo = limpa(b.titulo), materia = limpa(b.materia, 60);
    if (!titulo) throw new HttpErr(400, "Informe o nome do assunto");
    const props = { [PE.titulo]: { title: [{ text: { content: titulo } }] }, [PE.status]: { select: { name: "A estudar" } }, [PE.revs]: { number: 0 } };
    if (materia) props[PE.materia] = { select: { name: materia.replace(/,/g, " ") } };
    const meta = opcMeta(b.meta), prazo = opcDia(b.prazo, "Prazo");
    if (meta) props[PE.meta] = { number: meta };
    if (prazo) props[PE.prazo] = { date: { start: prazo } };
    const mItens = opcItens(b.metaItens), unidade = limpa(b.unidade, 30);
    if (mItens) { props[PE.metaItens] = { number: mItens }; if (unidade) props[PE.unidade] = { rich_text: textoNotion(unidade) }; }
    const parent = { type: "data_source_id", data_source_id: await dsDe(env, env.DB_ESTUDO_ASSUNTOS) };
    const { r: p, perdeu } = await gravaOpc(props, OPC_ASSUNTO, (pr) => notion(env, "/pages", "POST", { parent, properties: pr }));
    return json({ ok: true, assunto: assuntoDe(p), ...(perdeu ? { aviso: AVISO_PROPS } : {}) });
  }
  if (req.method === "PATCH" && rota === "/api/estudo/assunto") {
    const b = await corpo(req), atual = assuntoDe(await assuntoValido(env, b.id)), props = {}, hoje = hojeBR();
    if (b.titulo !== undefined) { const t = limpa(b.titulo); if (!t) throw new HttpErr(400, "Informe o nome do assunto"); props[PE.titulo] = { title: [{ text: { content: t } }] }; }
    if (b.materia !== undefined) { const m = limpa(b.materia, 60).replace(/,/g, " "); props[PE.materia] = { select: m ? { name: m } : null }; }
    if (b.status !== undefined) {
      if (!STATUS_ESTUDO.includes(b.status)) throw new HttpErr(400, "Status inválido");
      props[PE.status] = { select: { name: b.status } };
      if (b.status === "Dominado") props[PE.prox] = { date: null };
    }
    if (b.meta !== undefined) { const m = opcMeta(b.meta); props[PE.meta] = { number: m }; }
    if (b.prazo !== undefined) { const d = opcDia(b.prazo, "Prazo"); props[PE.prazo] = { date: d ? { start: d } : null }; }
    if (b.metaItens !== undefined) props[PE.metaItens] = { number: opcItens(b.metaItens) };
    if (b.feitos !== undefined) props[PE.feitos] = { number: lerFeitos(b.feitos) };
    if (b.unidade !== undefined) props[PE.unidade] = { rich_text: textoNotion(limpa(b.unidade, 30)) };
    if (b.prox !== undefined) {
      const d = opcDia(b.prox, "Data da revisão"); props[PE.prox] = { date: d ? { start: d } : null };
      if (d) props[PE.intervalo] = { number: Math.max(1, diasEntre(hoje, d)) };                           // data escolhida à mão vira o intervalo atual
    }
    if (b.acao === "agendar") {                                                                         // marca a próxima revisão pelo intervalo
      const iv = atual.intervalo > 0 ? atual.intervalo : INTERVALOS[Math.min(atual.revs, INTERVALOS.length - 1)];
      props[PE.prox] = { date: { start: somaDias(hoje, iv) } }; props[PE.intervalo] = { number: iv };
    }
    if (b.acao === "revisar") {                                                                         // revisão feita hoje (sem tempo): vale a nota, padrão Bom
      const ag = agendaRevisao(atual, hoje, lerNota(b.nota) ?? 3);
      props[PE.revs] = { number: atual.revs + 1 };
      props[PE.prox] = { date: { start: ag.prox } }; props[PE.intervalo] = { number: ag.intervalo }; props[PE.facil] = { number: ag.facil };
      if (atual.status !== "Dominado") props[PE.status] = { select: { name: "Revisando" } };
    }
    if (!Object.keys(props).length) throw new HttpErr(400, "Nada para atualizar");
    const { r, perdeu } = await gravaOpc(props, OPC_ASSUNTO, (pr) => notion(env, `/pages/${atual.id}`, "PATCH", { properties: pr }));
    return json({ ok: true, assunto: assuntoDe(r), ...(perdeu ? { aviso: AVISO_PROPS } : {}) });
  }
  // Metas semanais por matéria e autoavaliações do anteprojeto (ficam na linha de configuração): PUT { semana?, barema? }
  if (req.method === "PUT" && rota === "/api/estudo/cfg") {
    const b = await corpo(req), atual = limpaConfig((await lerConfig(env)) || {}), base = { ...(atual.estudo || {}) };
    if (b.semana !== undefined) base.semana = b.semana;
    if (b.barema !== undefined) base.barema = b.barema;
    if (b.mestrado !== undefined) base.mestrado = b.mestrado;
    const est = limpaEstudo(base), cfg = { ...atual };
    if (Object.keys(est).length) cfg.estudo = est; else delete cfg.estudo;
    await gravaConfig(env, cfg);
    return json({ ok: true, cfg: est });
  }
  if (req.method === "DELETE" && rota === "/api/estudo/assunto") {
    const p = await assuntoValido(env, url.searchParams.get("id"));
    await notion(env, `/pages/${p.id}`, "PATCH", { archived: true });
    return json({ ok: true });
  }
  if (req.method === "POST" && rota === "/api/estudo/sessao") {
    const b = await corpo(req), minutos = num(b.minutos), tipo = b.tipo || "Estudo";
    if (!TIPOS_ESTUDO.includes(tipo)) throw new HttpErr(400, "Tipo inválido");
    const nota = tipo === "Revisão" ? lerNota(b.nota) : null;
    // revisão avaliada pode ficar sem tempo (0 min); o resto exige 1 a 1440 minutos
    if (!Number.isFinite(minutos) || minutos > 1440 || (minutos <= 0 && !(nota !== null && minutos === 0))) throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
    if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
    const atual = assuntoDe(await assuntoValido(env, b.assunto));
    const sessProps = {
      [PE.sTitulo]: { title: [{ text: { content: atual.titulo.slice(0, 100) } }] },
      [PE.sAssunto]: { relation: [{ id: atual.id }] },
      [PE.sData]: { date: { start: b.data } },
      [PE.sMin]: { number: Math.round(minutos) },
      [PE.sTipo]: { select: { name: tipo } },
    };
    if (nota !== null) sessProps[PE.sNota] = { number: nota };
    const parent = { type: "data_source_id", data_source_id: await dsDe(env, env.DB_ESTUDO_SESSOES) };
    const gs = await gravaOpc(sessProps, OPC_SESSAO, (pr) => notion(env, "/pages", "POST", { parent, properties: pr }));
    // a sessão já está gravada; o ajuste do assunto é um bônus: se falhar, o site só recarrega
    let assunto = null, perdeu = gs.perdeu;
    try {
      const props = {}; let mudou = false;
      if (tipo === "Revisão") {
        const ag = agendaRevisao(atual, b.data, nota ?? 3);
        props[PE.revs] = { number: atual.revs + 1 }; props[PE.prox] = { date: { start: ag.prox } };
        props[PE.intervalo] = { number: ag.intervalo }; props[PE.facil] = { number: ag.facil };
        if (atual.status !== "Dominado") props[PE.status] = { select: { name: "Revisando" } };
        mudou = true;
      } else {
        if (atual.status === "A estudar") { props[PE.status] = { select: { name: "Estudando" } }; mudou = true; }
        if (!atual.prox && atual.revs === 0 && atual.status !== "Dominado") { props[PE.prox] = { date: { start: proxRevisao(b.data, 0) } }; props[PE.intervalo] = { number: 1 }; mudou = true; }
      }
      if (mudou) { const ga = await gravaOpc(props, OPC_ASSUNTO, (pr) => notion(env, `/pages/${atual.id}`, "PATCH", { properties: pr })); assunto = assuntoDe(ga.r); perdeu = perdeu || ga.perdeu; }
    } catch {}
    let avisoTempo = null;
    if (b.espelhar === true && Math.round(minutos) > 0) {
      try {
        await ajustaRegistroDoDia(env, "Estudo", b.data, Math.round(minutos));
        await notion(env, `/pages/${gs.r.id}`, "PATCH", { properties: { [PE.sTitulo]: { title: [{ text: { content: atual.titulo.slice(0, 100 - MARCA_TEMPO.length) + MARCA_TEMPO } }] } } });
      } catch (e) { avisoTempo = "A sessão foi salva, mas a integração com o Tempo falhou (" + mensagemAmiga(e) + "). Confira o registro de Estudo do dia."; }
    }
    const aviso = [perdeu ? AVISO_PROPS : null, avisoTempo].filter(Boolean).join(" ");
    return json({ ok: true, assunto, ...(aviso ? { aviso } : {}) });
  }
  if ((req.method === "PATCH" || req.method === "DELETE") && rota === "/api/estudo/sessao") {
    const p = await paginaDe(env, url.searchParams.get("id"), await dsDe(env, env.DB_ESTUDO_SESSOES), env.DB_ESTUDO_SESSOES);
    const antes = sessEstudoDe(p);
    if (req.method === "DELETE") {
      await notion(env, `/pages/${p.id}`, "PATCH", { archived: true });
      const tempo = antes.espelhada ? await ajustaTempo(env, [[antes.data, -antes.minutos]]) : null;
      const ref = antes.tipo === "Revisão" ? await refazAssunto(env, antes, null) : {};
      const aviso = [tempo, ref.aviso].filter(Boolean).join(" ");
      return json({ ok: true, ...(ref.assunto ? { assunto: ref.assunto } : {}), ...(aviso ? { aviso } : {}) });
    }
    const b = await corpo(req), minutos = num(b.minutos);
    const nota = antes.tipo === "Revisão" ? (lerNota(b.nota) ?? antes.nota) : null;
    if (!Number.isFinite(minutos) || minutos > 1440 || (minutos <= 0 && !(nota !== null && minutos === 0))) throw new HttpErr(400, "Minutos deve ser um número entre 1 e 1440");
    if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
    const props = { [PE.sMin]: { number: Math.round(minutos) }, [PE.sData]: { date: { start: b.data } }, ...(nota !== null ? { [PE.sNota]: { number: nota } } : {}) };
    const g = await gravaOpc(props, OPC_SESSAO, (pr) => notion(env, `/pages/${p.id}`, "PATCH", { properties: pr }));
    const tempo = antes.espelhada ? await ajustaTempo(env, [[antes.data, -antes.minutos], [b.data, Math.round(minutos)]]) : null;
    const mudouAgenda = antes.tipo === "Revisão" && (b.data !== antes.data || nota !== antes.nota);
    const ref = mudouAgenda ? await refazAssunto(env, antes, { ...antes, data: b.data, nota }) : {};
    const aviso = [g.perdeu ? AVISO_PROPS : null, tempo, ref.aviso].filter(Boolean).join(" ");
    return json({ ok: true, ...(ref.assunto ? { assunto: ref.assunto } : {}), ...(aviso ? { aviso } : {}) });
  }
  return null;
}
