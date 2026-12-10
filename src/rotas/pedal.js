// Pedal: saídas de bicicleta (base própria no Notion) + metas semanais na configuração geral.
// Variável: DB_PEDAL (obrigatória para ativar /api/pedal*); opcional: DS_PEDAL (pula a busca automática).
import { PERCEPCOES_PEDAL, PD } from "../colunas.js";
import { gravaConfig, lerConfig, limpaPedal } from "../configuracao.js";
import { comCache, consultaDb, dsDe, notion, paginaDe } from "../notion.js";
import { HttpErr, corpo, dataOk, diasEntre, hojeBR, json, limpa, num, somaDias, txt } from "../util.js";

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

const dadosPedalCache = (env, fresco) => comCache("pedal", fresco, async () => {
  const desde = somaDias(hojeBR(), -400);
  return consultaDb(env, env.DB_PEDAL, { property: PD.data, date: { on_or_after: desde } });
});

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
    if (d < -400) throw new HttpErr(400, "Registros muito antigos (mais de 400 dias) ficam fora do site");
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

// Propriedades da página a partir do valor validado (nunca escreve undefined)
const propsSaida = (v) => {
  const props = {
    [PD.data]: { date: { start: v.data } },
    [PD.dist]: { number: v.distancia },
    [PD.dur]: { number: v.duracao },
  };
  if (v.tipo) props[PD.tipo] = { select: { name: v.tipo } };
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
    const props = {};
    if (v.data) props[PD.data] = { date: { start: v.data } };
    if (v.tipo) props[PD.tipo] = { select: { name: v.tipo } };
    if (v.distancia) props[PD.dist] = { number: v.distancia };
    if (v.duracao) props[PD.dur] = { number: v.duracao };
    if (v.titulo) props[PD.titulo] = { title: [{ text: { content: v.titulo } }] };
    if (v.fc != null) props[PD.fc] = { number: v.fc };
    if (v.cadencia != null) props[PD.cad] = { number: v.cadencia };
    if (v.elevacao != null) props[PD.elev] = { number: v.elevacao };
    if (v.bike) props[PD.bike] = { rich_text: [{ text: { content: v.bike } }] };
    if (v.percepcao) props[PD.perc] = { select: { name: v.percepcao } };
    if (v.notas) props[PD.notas] = { rich_text: [{ text: { content: v.notas } }] };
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
    const pd_ = limpaPedal({ semanaKm: b.semanaKm, semanaMin: b.semanaMin }, false);
    // Valor zero/vazio significa "remover a meta exclusiva" (volta a seguir a meta do Tempo)
    const limparExclusiva = b.semanaKm !== undefined && !(Number(b.semanaKm) > 0);
    if (!Object.keys(pd_).length && !limparExclusiva) throw new HttpErr(400, "Nenhuma meta válida informada");
    cfg.pedal = limparExclusiva ? {} : pd_;
    await gravaConfig(env, cfg);
    return json({ ok: true, meta: pd_ });
  }

  return undefined;
}
