// Ações do usuário que gravam no servidor.
import { METAK, R } from "./config.js";
import { D, IDX, S, anunciar, anunciarAcao, renderizar } from "./estado.js";
import { chamar, op, trocaAssunto } from "./sync.js";
import { oferecerDesfazer } from "../lib/desfazer.js";
import { fmt, hojeBR } from "../lib/datas.js";
import { hm } from "../lib/formato.js";
import { mostrarErro } from "../lib/erro.js";

const CELEBROK = "estudo_celeb_dia";
// Celebra (uma vez por dia) quando o registro cruza a meta diária de estudo.
function celebrarSeCruzouMeta(data, antes, minutos) {
  try {
    if (!data || data !== hojeBR()) return;
    const meta = S.metaDia || 0;
    if (!meta) return;
    const depois = antes + minutos;
    if (!(antes < meta && depois >= meta)) return;
    let ult = "";
    try { ult = localStorage.getItem(CELEBROK) || ""; } catch {}
    if (ult === data) return;
    try { localStorage.setItem(CELEBROK, data); } catch {}
    S.avisoMetaBatida = true;
    let calmo = false;
    try { calmo = localStorage.getItem("pref_calmo") === "1"; } catch {}
    if (!calmo) { try { navigator.vibrate?.([35, 25, 45]); } catch {} }
    anunciar(calmo ? "Meta diária de estudo atingida: " + hm(depois) + " hoje." : `🎉 Meta de estudo batida! ${hm(depois)} estudados hoje.`);
  } catch {}
}

// Identifica cada lançamento: sem isto, duas sessões iguais no mesmo dia têm a mesma chave anti-duplicação
// e o servidor descarta a segunda. Os reenvios automáticos repetem o corpo, então continuam sem duplicar.
let seqTentativa = 0;
const novaTentativa = () => `${Date.now()}-${++seqTentativa}`;

export const registrarSessao = (assunto, minutos, data, tipo, nota) => op(async () => {
  const antes = IDX.dia[data] || 0; // minutos já registrados naquele dia ANTES deste lançamento
  // Integração com o Tempo (V122/V123): o servidor soma os minutos no registro "Estudo" do dia.
  let espOn = true; try { espOn = localStorage.getItem("estudo_espelho") !== "off"; } catch {}
  const r = await chamar(R + "/sessao", { assunto, minutos, data, tipo, ...(nota ? { nota } : {}), espelhar: espOn, tentativaId: novaTentativa() }, "POST");
  D.sessoes.push({ id: "tmp:" + ++S.seqTmp, assunto, data, minutos: Math.round(minutos), tipo, nota: nota || null, espelhada: espOn && minutos > 0 });
  trocaAssunto(r.assunto); S.recarregar = true;
  window.registrarMarco?.("estudo");
  const a = r.assunto || {};
  const quem = a.titulo || "";
  const detalhe = [`${Math.round(minutos)} min`, quem, a.prox ? `próxima revisão em ${fmt(a.prox)}` : ""].filter(Boolean).join(" · ");
  anunciarAcao(tipo === "Revisão" ? "Revisão registrada" : "Sessão registrada", detalhe + ".");
  if (a.prox) S.proxAviso = { titulo: quem, prox: a.prox, intervalo: (a.intervalo != null ? a.intervalo : null) };
  celebrarSeCruzouMeta(data, antes, Math.round(minutos));
  if (r.aviso) setTimeout(() => mostrarErro(r.aviso), 0); // depois do fim da gravação, que limpa avisos antigos
});
// avaliação da revisão: grava uma sessão de Revisão com a nota; o servidor calcula a data da próxima
// Fecha o painel e marca o assunto como "salvando" na hora: toques repetidos não geram outra sessão.
const revisando = new Set();
export const estaRevisando = (id) => revisando.has(id);
export const avaliarRevisao = (a, nota, min) => {
  if (revisando.has(a.id)) return false;
  revisando.add(a.id); S.avalId = null;
  const gravacao = registrarSessao(a.id, Math.max(0, Math.round(min || 0)), D.hoje, "Revisão", nota).finally(() => { revisando.delete(a.id); renderizar(); });
  renderizar();
  return gravacao;
};
export const apagarSessao = (id) => op(async () => {
  const idx = D.sessoes.findIndex((s) => s.id === id);
  const reg = idx >= 0 ? { ...D.sessoes[idx] } : null;
  const r = await chamar(R + "/sessao?id=" + id, null, "DELETE"); trocaAssunto(r.assunto); avisa(r);
  D.sessoes = D.sessoes.filter((s) => s.id !== id); S.recarregar = true;
  if (reg) oferecerDesfazer(`Sessão apagada (${hm(reg.minutos)}).`, async () => {
    try {
      avisa(await chamar(R + "/sessao", { assunto: reg.assunto, minutos: reg.minutos, data: reg.data, tipo: reg.tipo, ...(reg.nota != null ? { nota: reg.nota } : {}), espelhar: !!reg.espelhada, tentativaId: novaTentativa() }, "POST"));
      D.sessoes.push({ id: "tmp:" + ++S.seqTmp, assunto: reg.assunto, data: reg.data, minutos: reg.minutos, tipo: reg.tipo, nota: reg.nota ?? null, espelhada: !!reg.espelhada });
      S.recarregar = true;
      anunciar(`Sessão restaurada (${hm(reg.minutos)}).`);
    } catch (e) { if (!e.login) mostrarErro(e); }
  });
});
export const editarSessao = (id, campos) => op(async () => {
  const r = await chamar(R + "/sessao?id=" + id, { ...campos, tentativaId: novaTentativa() }, "PATCH");
  D.sessoes = D.sessoes.map((s) => (s.id === id ? { ...s, ...campos } : s));
  trocaAssunto(r.assunto); S.recarregar = true; avisa(r); anunciar("Sessão atualizada.");
});
const avisa = (r) => { if (r.aviso) setTimeout(() => mostrarErro(r.aviso), 0); }; // depois do fim da gravação, que limpa avisos antigos
// Duplica um assunto (mesma matéria/meta/prazo) para quem quer manter histórico separado por fase ou versão.
export const duplicarAssunto = (a) => op(async () => {
  const r = await chamar(R + "/assunto", {
    titulo: a.titulo + " (cópia)", materia: a.materia || "",
    ...(a.meta ? { meta: a.meta } : {}), ...(a.prazo ? { prazo: a.prazo } : {}),
  }, "POST");
  D.assuntos.push(r.assunto); S.recarregar = true; avisa(r);
  anunciar(`Assunto duplicado: ${r.assunto?.titulo || ""}. Abra para ajustar.`);
});
export const mudarAssunto = (id, campos) => op(async () => { const r = await chamar(R + "/assunto", { id, ...campos }, "PATCH"); trocaAssunto(r.assunto); avisa(r); anunciar(`Assunto atualizado: ${r.assunto?.titulo || ""}.`); });
export const novoAssunto = (campos) => op(async () => { const r = await chamar(R + "/assunto", campos, "POST"); D.assuntos.push(r.assunto); S.recarregar = true; avisa(r); anunciar(`Assunto criado: ${r.assunto?.titulo || ""}.`); });
// Meta por contagem: +1 / −1 aparece na hora; o servidor recebe o valor final
export const contarItem = (a, delta) => {
  const x = D.assuntos.find((y) => y.id === a.id); if (!x) return false;
  x.feitos = Math.max(0, (x.feitos || 0) + delta); renderizar();
  const n = x.feitos;
  return op(async () => { avisa(await chamar(R + "/assunto", { id: a.id, feitos: n }, "PATCH")); anunciar(`${delta > 0 ? "+" : ""}${delta} item(ns) em ${a.titulo}.`); });
};
// Metas semanais por matéria e autoavaliações: PUT { semana?, barema? } (ficam na configuração sincronizada)
export const salvarCfg = (parte) => op(async () => { await chamar(R + "/cfg", parte, "PUT"); D.cfg = { ...(D.cfg || {}), ...parte }; S.recarregar = true; anunciar("Configuração salva e sincronizada."); });
export const apagarAssunto = (id) => op(async () => {
  const idx = D.assuntos.findIndex((a) => a.id === id);
  const reg = idx >= 0 ? { ...D.assuntos[idx] } : null;
  await chamar(R + "/assunto?id=" + id, null, "DELETE");
  D.assuntos = D.assuntos.filter((a) => a.id !== id); S.recarregar = true;
  if (reg) oferecerDesfazer(`Assunto "${reg.titulo}" apagado.`, async () => {
    try {
      const r = await chamar(R + "/assunto", { titulo: reg.titulo, materia: reg.materia || "", meta: reg.meta || null, prazo: reg.prazo || null, metaItens: reg.metaItens || null, unidade: reg.unidade || null }, "POST");
      D.assuntos.push(r.assunto); S.recarregar = true;
      anunciar(`Assunto restaurado: ${reg.titulo}.`);
    } catch (e) { if (!e.login) mostrarErro(e); }
  });
});

// A meta diária é a mesma da página Tempo (configuração sincronizada, definida na página Tempo); o valor local serve só de reserva offline.
export async function carregaMeta() {
  try {
    const r = await chamar("/api/config"); const m = r.config?.metas?.["Estudo"];
    if (m > 0) { S.metaDia = m; try { localStorage.setItem(METAK, String(m)); } catch {} renderizar(); }
  } catch {}
}
// Ajuste rápido da meta diária de estudo: lê a configuração atual, muda só o campo Estudo e devolve tudo
// (a rota /api/config preserva os demais blocos quando vêm no payload). Se a rede falhar, aplica neste aparelho.
let metaSalvando = false; // evita cliques seguidos disputando a gravação
export async function ajustarMetaDia(delta) {
  if (metaSalvando) return;
  const atual = S.metaDia || 60;
  const novo = Math.min(1440, Math.max(1, Math.round(atual + delta)));
  metaSalvando = true;
  // aplica na tela imediatamente (não espera a rede) e guarda neste aparelho
  S.metaDia = novo;
  try { localStorage.setItem(METAK, String(novo)); } catch {}
  renderizar();
  anunciar(`Meta diária ajustada para ${hm(novo)}.`);
  try {
    const r = await chamar("/api/config", null, "GET");
    const cfg = (r && r.config) ? { ...r.config } : {};
    cfg.metas = { ...(cfg.metas || {}), Estudo: novo };
    await chamar("/api/config", cfg, "PUT");
  } catch (e) {
    // falha de rede: o valor já ficou aplicado localmente; nada reverte sem avisar
    if (!e.login) mostrarErro(e);
  } finally {
    metaSalvando = false;
  }
}
