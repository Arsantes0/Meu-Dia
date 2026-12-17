// Pedal: saídas de bicicleta (base própria no Notion) + metas semanais na configuração geral.
// Variável: DB_PEDAL (obrigatória para ativar /api/pedal*); opcional: DS_PEDAL (pula a busca automática).
import { PERCEPCOES_PEDAL, PD } from "../colunas.js";
import { gravaConfig, lerConfig, limpaPedal } from "../configuracao.js";
import { comCache, consultaDb, dsDe, notion, paginaDe } from "../notion.js";
import { HttpErr, corpo, dataOk, diasEntre, hojeBR, json, limpa, num, txt } from "../util.js";

const saidaDe = (p) => ({
  id: p.id,
  titulo: txt(p.properties[PD.titulo]?.title),
  data: p.properties[PD.data]?.date?.start?.slice(0, 10) || "",
  tipo: p.properties[PD.tipo]?.select?.name || "", // campo legado (opcional)
  distancia: p.properties[PD.dist]?.number ?? null,
  duracao: p.properties[PD.dur]?.number ?? null,
  fc: p.properties[PD.fc]?.number ?? null,
  cadencia: p.properties[PD.cad]?.number ?? null,
  elevacao: p.properties[PD.elev]?.number ?? null,
  bike: txt(p.properties[PD.bike]?.rich_text),
  percepcao: p.properties[PD.perc]?.select?.name || "",
  notas: txt(p.properties[PD.notas]?.rich_text),
});

export const dadosPedalCache = (env, fresco) => comCache("pedal", fresco, async () => {
  return consultaDb(env, env.DB_PEDAL); // histórico inteiro: recordes e janela "Tudo"
});

// ----- Pedal conta como Atividade física no Tempo -----
// Os registros são CALCULADOS a cada leitura (nada é gravado), então editar ou apagar o pedal reflete nas duas áreas.
// Até SOMAR_A_PARTIR (exclusive) muita gente lançava o pedal nas duas páginas: nesses dias o total é o MAIOR
// entre o lançado à mão e o pedal. A partir dele, os dois somam.
export const SOMAR_A_PARTIR = "2026-12-18";
const AF = "Atividade física";

export function registrosDePedal(paginas, desde, registros = []) {
  const jaLancado = {}; // minutos à mão de Atividade física por dia antigo, ainda não descontados
  for (const r of registros) {
    if (r.categoria === AF && !r.externo && r.data < SOMAR_A_PARTIR) jaLancado[r.data] = (jaLancado[r.data] || 0) + (r.minutos || 0);
  }
  const out = [];
  for (const s of (paginas || []).map(saidaDe)) {
    if (!s.data || !(s.duracao > 0) || (desde && s.data < desde)) continue;
    const desconto = Math.min(jaLancado[s.data] || 0, s.duracao);
    if (desconto) jaLancado[s.data] -= desconto;
    if (s.duracao === desconto) continue;
    out.push({
      id: "pedal:" + s.id, externo: true, origem: "pedal", categoria: AF, data: s.data,
      minutos: s.duracao - desconto,
      nome: "🚴 Pedal" + (s.distancia ? ` · ${String(s.distancia).replace(".", ",")} km` : ""),
    });
  }
  return out;
}

async function saidaExistente(env, id) {
  return paginaDe(env, id, await dsDe(env, env.DB_PEDAL), env.DB_PEDAL);
}

// ------- validadores (todos lançam HttpErr 400) -------
const numOp = (v, min, max, nome) => {
  if (v == null || v === "") return null;
  const n = num(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpErr(400, nome + " deve ser um número entre " + min + " e " + max);
  return Math.round(n * 100) / 100;
};

const validaSaida = (b, parcial = false) => {
  const out = {};
  if (b.data != null && b.data !== "") {
    if (!dataOk(b.data)) throw new HttpErr(400, "Data inválida (use AAAA-MM-DD)");
    const d = diasEntre(hojeBR(), b.data);
    if (d > 0) throw new HttpErr(400, "A data não pode ser futura");
    out.data = b.data;
  } else if (!parcial) throw new HttpErr(400, "Informe a data da saída");

  if (b.tipo != null && b.tipo !== "") {
    out.tipo = limpa(b.tipo, 60); // campo legado aceito; o formulário não pede mais tipo
  }
  // O tipo passou a ser opcional (v88): sem ele, a saída segue válida.

  if (b.distancia != null && b.distancia !== "") {
    out.distancia = numOp(b.distancia, 0.01, 1000, "Distância (km)");
  } else if (!parcial) throw new HttpErr(400, "Informe a distância em km");

  if (b.duracao != null && b.duracao !== "") {
    const n = num(b.duracao);
    if (!Number.isInteger(n) || n < 1 || n > 1440) throw new HttpErr(400, "Duração deve ser um número inteiro de minutos (1 a 1440)");
    out.duracao = n;
  } else if (!parcial) throw new HttpErr(400, "Informe a duração em minutos");

  out.fc = numOp(b.fc, 0, 300, "FC média (bpm)");
  out.cadencia = numOp(b.cadencia, 0, 300, "Cadência média (rpm)");
  out.elevacao = numOp(b.elevacao, 0, 9999, "Elevação (m)");

  if (b.bike != null && b.bike !== "") out.bike = limpa(b.bike, 60);

  if (b.percepcao != null && b.percepcao !== "") {
    const pv = String(b.percepcao).trim();
    if (!PERCEPCOES_PEDAL.includes(pv)) throw new HttpErr(400, "Percepção inválida (use 1 a 10)");
    out.percepcao = pv;
  }

  if (b.notas != null && b.notas !== "") out.notas = limpa(b.notas, 1000);
  if (b.titulo != null && b.titulo !== "") out.titulo = limpa(b.titulo, 120);
  return out;
};

// Propriedades da página a partir do valor validado (inclui só o que existe — vale para criar e editar)
const propsSaida = (v) => {
  const props = {};
  if (v.data) props[PD.data] = { date: { start: v.data } };
  if (v.tipo) props[PD.tipo] = { select: { name: v.tipo } };
  if (v.distancia != null) props[PD.dist] = { number: v.distancia };
  if (v.duracao != null) props[PD.dur] = { number: v.duracao };
  if (v.titulo) props[PD.titulo] = { title: [{ text: { content: v.titulo } }] };
  if (v.fc != null) props[PD.fc] = { number: v.fc };
  if (v.cadencia != null) props[PD.cad] = { number: v.cadencia };
  if (v.elevacao != null) props[PD.elev] = { number: v.elevacao };
  if (v.bike) props[PD.bike] = { rich_text: [{ text: { content: v.bike } }] };
  if (v.percepcao) props[PD.perc] = { select: { name: v.percepcao } };
  if (v.notas) props[PD.notas] = { rich_text: [{ text: { content: v.notas } }] };
  return props;
};

// Rotas do Pedal: /api/pedal (lista), /api/pedal (criar/editar/apagar), /api/pedal/meta
export async function rotasPedal(c) {
  const { req, env, url, rota, fresco } = c;
  if (rota.startsWith("/api/pedal") && !env.DB_PEDAL)
    throw new HttpErr(400, "Configure DB_PEDAL no Worker.");

  // Lista as saídas dos últimos ~400 dias + metas salvas na configuração
  if (req.method === "GET" && rota === "/api/pedal") {
    const paginas = await dadosPedalCache(env, fresco);
    const cfg = await lerConfig(env).catch(() => null);
    return json({
      hoje: hojeBR(),
      saidas: paginas.map(saidaDe).filter((x) => x.data).sort((a, b) => b.data.localeCompare(a.data)),
      meta: limpaPedal(cfg && cfg.pedal, false),
    });
  }

  // Cria uma saída
  if (req.method === "POST" && rota === "/api/pedal") {
    const b = await corpo(req);
    const v = validaSaida(b);
    const props = propsSaida(v);
    if (!props[PD.titulo]) {
      const t = (v.tipo ? v.tipo + " · " : "") + String(v.distancia).replace(".", ",") + " km";
      props[PD.titulo] = { title: [{ text: { content: t } }] };
    }
    const ds = await dsDe(env, env.DB_PEDAL);
    const r = await notion(env, "/pages", "POST", { parent: { type: "data_source_id", data_source_id: ds }, properties: props });
    return json({ ok: true, saida: saidaDe(r) });
  }

  // Edita uma saída (só os campos enviados)
  if (req.method === "PATCH" && rota === "/api/pedal") {
    const b0 = await corpo(req);
    const p = await saidaExistente(env, b0.id);
    const v = validaSaida(b0, true);
    const props = propsSaida(v);
    if (!Object.keys(props).length) throw new HttpErr(400, "Nada para alterar");
    const r = await notion(env, `/pages/${p.id}`, "PATCH", { properties: props });
    return json({ ok: true, saida: saidaDe(r) });
  }

  // Apaga (arquiva) uma saída
  if (req.method === "DELETE" && rota === "/api/pedal") {
    const p = await saidaExistente(env, url.searchParams.get("id"));
    await notion(env, `/pages/${p.id}`, "PATCH", { archived: true });
    return json({ ok: true });
  }

  // Salva as metas do pedal na configuração geral
  if (req.method === "POST" && rota === "/api/pedal/meta") {
    const b = await corpo(req);
    const cfg = (await lerConfig(env).catch(() => null)) || {};
    const cur = cfg.pedal || {};
    // V120: aceita também metas de mês e ano; o que não vier é preservado do estado atual
    const pd_ = limpaPedal({
      semanaKm: b.semanaKm !== undefined ? b.semanaKm : cur.semanaKm,
      semanaMin: b.semanaMin !== undefined ? b.semanaMin : cur.semanaMin,
      mesKm: b.mesKm !== undefined ? b.mesKm : cur.mesKm,
      anoKm: b.anoKm !== undefined ? b.anoKm : cur.anoKm,
    }, false);
    // Valor zero/vazio significa "remover a meta exclusiva" (volta a seguir a meta do Tempo)
    const limparExclusiva = b.semanaKm !== undefined && !(Number(b.semanaKm) > 0);
    if (!Object.keys(pd_).length && !limparExclusiva) throw new HttpErr(400, "Nenhuma meta válida informada");
    if (limparExclusiva) { delete pd_.semanaKm; delete pd_.semanaMin; } // metas de mês e ano continuam
    cfg.pedal = pd_;
    await gravaConfig(env, cfg);
    return json({ ok: true, meta: pd_ });
  }

  return undefined;
}
