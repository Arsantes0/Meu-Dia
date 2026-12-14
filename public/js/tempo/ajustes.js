// Aba Ajustes: metas, exceções por dia da semana e sincronização da configuração.
import { chamar } from "./api.js";
import { aviso } from "./aviso.js";
import { CATS, COR, METAS_PADRAO, NOMES_DIA, PROD } from "./config.js";
import { S, renderizar } from "./estado.js";
import { fmt } from "./formato.js";
import { ls } from "../lib/ls.js";
import { cfgPayload } from "./metas.js";
import { $ } from "../lib/dom.js";
import { porDia, soma } from "./dados.js";
import { addDias, hojeStr, rotulo } from "./datas.js";

export function aplicarConfig(c) {
  if (!c) return;
  S.metas = { ...METAS_PADRAO, ...c.metas }; S.diasMeta = c.dias || {}; S.tol = c.tol || 0; S.freq = c.freq || {}; S.semanas = c.semanas || {}; S.periodo = c.periodo || {}; const dia = c.leitura?.dia || c.pag; if (dia > 0) { S.metaPag = dia; ls.set("tempo_metapag", S.metaPag); }
  ls.set("tempo_metas", S.metas); ls.set("tempo_dias", S.diasMeta); ls.set("tempo_tol", S.tol); ls.set("tempo_freq", S.freq); ls.set("tempo_semanas", S.semanas); ls.set("tempo_periodo", S.periodo); montarAjustes();
}
// Texto de apoio de cada meta e visibilidade das exceções por dia (não se aplicam a metas semanais)
// O modo "semana livre" vale enquanto o bloco de minutos da semana estiver aberto (e não pelo valor digitado,
// que fica vazio por instantes ao editar). Sem o bloco na tela, cai no que está salvo.
function modoLivre(i) {
  const fb = document.getElementById("livre-" + i);
  if (fb) return !fb.hidden;
  return (S.semanas?.[CATS[i]] || 0) > 0;
}
export function textoMeta(i) {
  const c = CATS[i], rawM = $("m" + i)?.value ?? "", m = parseMinutos(rawM) || 0, f = c === "Tela" ? 0 : Number($("f" + i)?.value) || 0;
  const prod = c !== "Tela";
  const slEl = $("sl" + i);
  const livre = prod && modoLivre(i);
  const lv = livre && slEl ? (parseMinutos(slEl.value) || 0) : 0;
  if (livre && lv > 0) { S.freq[c] = 0; S.semanas[c] = lv; } // espelha no estado enquanto digita
  const txt = c === "Tela" ? (m > 0 ? `${fmt(m)} como limite máx.` : "—")
    : livre ? (lv > 0 ? `semana livre · alvo de ${fmt(lv)} na semana` : "semana livre · informe os minutos da semana")
    : (m > 0 ? (f ? `mín. ${fmt(m)} por vez · ${f}× por semana` : `${fmt(m)} por dia`) : "—");
  const mf = $("mf" + i); if (mf) mf.textContent = txt;
  const pv = $("pv" + i);
  const basePrev = livre ? (lv > 0 ? `= ${fmt(lv)} por semana — distribuição livre, sem exigência por dia` : "Informe os minutos da semana para ver a prévia.")
    : !m ? "Informe os minutos para ver a prévia."
    : (c === "Tela" ? `= limite de ${fmt(m)} por dia` : (f > 0 ? `= ${fmt(m * f)} por semana (${f}× ${fmt(m)})` : `= ${fmt(m * 7)} por semana (${fmt(m)} por dia)`));
  const lido = /\d\s*[hH:]/.test(rawM) ? parseMinutos(rawM) : null;
  if (pv) pv.textContent = basePrev + (lido != null ? ` · “${rawM.trim()}” = ${lido} min` : "");
  const dc = $("dc" + i); if (dc) dc.hidden = f > 0 || livre;
  const box = document.getElementById("ritmo-" + i);
  if (box) box.querySelectorAll("[data-ritmo]").forEach((b) => {
    const r = b.dataset.ritmo;
    const ativo = r === "f" ? livre : r === "0" ? (f === 0 && !livre) : (f > 0);
    b.setAttribute("aria-pressed", String(ativo));
  });
  const fr = document.getElementById("freq-" + i);
  if (fr) { fr.hidden = f === 0; fr.querySelectorAll(".chip-n").forEach((ch) => ch.setAttribute("aria-pressed", String(f > 0 && Number(ch.dataset.freq) === f))); }
  const fb = document.getElementById("livre-" + i);
  if (fb) fb.hidden = !livre;
}
export function montarAjustes() {
  const abertasAntes = new Set([...document.querySelectorAll("#metas details.meta-guia[open]")].map((d) => d.dataset.i));
  $("metas").innerHTML = CATS.map((c, i) => {
    const prod = c !== "Tela";
    const f = S.freq[c] || 0;
    const livre = (S.semanas?.[c] || 0) > 0;
    const ritmos = prod ? `<div class="pills" id="ritmo-${i}" role="group" aria-label="${c}: tipo de meta">
        <button type="button" class="pill-r" data-ac="metaRitmo" data-a="${i},d" data-ritmo="0" aria-pressed="${f === 0}">Todo dia</button>
        <button type="button" class="pill-r" data-ac="metaRitmo" data-a="${i},w" data-ritmo="w" aria-pressed="${f > 0}">Por vezes na semana</button>
        <button type="button" class="pill-r" data-ac="metaRitmo" data-a="${i},f" data-ritmo="f" aria-pressed="${livre}">Semana livre</button>
      </div>` : `<div class="guia-hint">Limite máximo diário — vale todos os dias da semana.</div>`;
    const frequencia = prod ? `<div class="guia-sub" id="freq-${i}"${f === 0 ? " hidden" : ""}><span class="guia-hint">Quantas vezes por semana?</span>
        <div class="chips-freq">${[1, 2, 3, 4, 5, 6].map((n) => `<button type="button" class="chip-n" data-ac="metaRitmo" data-a="${i},${n}" data-freq="${n}" aria-pressed="${f === n}">${n}×</button>`).join("")}</div></div>` : "";
    const flexao = prod ? `<div class="guia-sub" id="livre-${i}"${livre ? "" : " hidden"}><span class="guia-hint">Minutos no total da semana (distribua como quiser)?</span>
        <input id="sl${i}" type="text" value="${S.semanas?.[c] || ""}" placeholder="ex.: 180 ou 3h" autocomplete="off" spellcheck="false" aria-label="${c}: minutos na semana (semana livre)"><div class="guia-hint">Aceita horas — ex.: <b>3h</b> = 180 min.</div></div>` : "";
    const passoRitmo = prod ? `<div class="guia-passo"><span class="guia-q">1 · Com que ritmo?</span>${ritmos}${frequencia}${flexao}</div>`
      : `<div class="guia-passo"><span class="guia-q">Qual o limite diário de Tela?</span>${ritmos}</div>`;
    return `<details class="meta-guia" data-i="${i}"${abertasAntes.has(String(i)) ? " open" : ""}>
      <summary><i class="dot" data-bg="${COR[c]}"></i>${prod ? c : "Tela (limite máx.)"}<span class="meta-f" id="mf${i}"></span></summary>
      <div class="guia-b">
        ${passoRitmo}
        ${sugestaoBlocoHtml(i)}
        <div class="guia-passo"><span class="guia-q">${prod ? "2" : "1"} · Quantos minutos por vez?</span>
          <input id="m${i}" type="text" value="${S.metas[c]}" placeholder="ex.: 45 ou 1h20" autocomplete="off" spellcheck="false" aria-label="${c}: minutos">
          <div class="guia-hint">Aceita horas — ex.: <b>1h20</b> = 80 min.</div>
          <div class="quick">${[15, 30, 45, 60, 90].map((v) => `<button type="button" class="sec" data-ac="metaMin" data-a="${i},${v}">${v} min</button>`).join("")}</div>
        </div>
        <div class="guia-prev" id="pv${i}"></div>
        <select id="f${i}" hidden aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${f === n ? " selected" : ""}></option>`)}</select>
      </div></details>`;
  }).join("");
  $("dias").innerHTML = PROD.map((c, i) => `<div class="dias-c" id="dc${i}"${(S.freq[c] || 0) > 0 ? " hidden" : ""}><div class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</div><div class="dias-l">` +
    [1, 2, 3, 4, 5, 6, 0].map((w) => { const v = S.diasMeta[c]?.[w]; return `<label class="dia-cel${v === 0 ? " folga" : ""}"><span class="mut">${["D", "S", "T", "Q", "Q", "S", "S"][w]}</span><input id="d${i}_${w}" type="number" min="0" placeholder="${S.metas[c]}" aria-label="${c}, ${NOMES_DIA[w]}" value="${v == null ? "" : v}"></label>`; }).join("") + `</div></div>`).join("") +
    `<div class="dias-leg mut"><span><i class="dot pr"></i>número = meta própria</span><span><i class="dot vz"></i>vazio = usa a meta</span><span><i class="dot fo"></i>0 = folga</span></div>`;
  $("periodo").innerHTML = PROD.map((c, i) => `<div class="meta-c"><label for="pm${i}"><i class="dot" data-bg="${COR[c]}"></i>${c}</label>
    <input id="pm${i}" type="number" min="1" inputmode="numeric" placeholder="Mês: automático" aria-label="${c}: meta do mês em minutos" value="${S.periodo?.[c]?.mes || ""}">
    <input id="pa${i}" type="number" min="1" inputmode="numeric" placeholder="Ano: automático" aria-label="${c}: meta do ano em minutos" class="u-mt6" value="${S.periodo?.[c]?.ano || ""}"></div>`).join("");
  $("tol").value = String(S.tol);
  CATS.forEach((_, i) => textoMeta(i));
}
export async function salvarMetas() {
  CATS.forEach((c, i) => { S.metas[c] = Math.max(1, parseMinutos($("m" + i).value) || METAS_PADRAO[c]); });
  PROD.forEach((c, i) => { S.diasMeta[c] = [0, 1, 2, 3, 4, 5, 6].map((w) => { const v = $(`d${i}_${w}`).value; return v === "" ? null : Math.max(0, Number(v) || 0); }); });
  S.periodo = {};
  PROD.forEach((c, i) => {
    const mes = Math.round(Number($(`pm${i}`).value)) || 0, ano = Math.round(Number($(`pa${i}`).value)) || 0, o = {};
    if (mes >= 1) o.mes = Math.min(44640, mes); if (ano >= 1) o.ano = Math.min(525600, ano);
    if (Object.keys(o).length) S.periodo[c] = o;
  });
  S.tol = Number($("tol").value) || 0;
  PROD.forEach((c, i) => {
    S.freq[c] = Math.min(6, Math.max(0, Math.round(Number($("f" + i).value) || 0)));
    const slv = Math.max(0, Math.round(parseMinutos($("sl" + i)?.value) || 0));
    if (slv > 0) S.freq[c] = 0; // modos exclusivos: semana livre elimina a frequência
    S.semanas[c] = slv;
  });
  ls.set("tempo_metas", S.metas); ls.set("tempo_dias", S.diasMeta); ls.set("tempo_tol", S.tol); ls.set("tempo_freq", S.freq); ls.set("tempo_semanas", S.semanas); ls.set("tempo_periodo", S.periodo); renderizar();
  try { await chamar("/api/config", cfgPayload(), "PUT"); aviso("Metas salvas e sincronizadas ✅", true); }
  catch (e) { if (!e.login) aviso("Salvas só neste aparelho: " + e.message, false); }
}

// ===== Modo guiado das metas (botões do formulário) =====
export function escolherRitmo(i, nRaw) {
  const c = CATS[i]; if (!c) return;
  const atual = S.freq[c] || 0;
  let v;
  if (nRaw === "d") v = 0;
  else if (nRaw === "w") v = atual > 0 ? atual : 3;
  else if (nRaw === "f") {
    v = 0;
    const inp = $("sl" + i);
    if (inp) inp.value = String((S.semanas?.[c] || 0) > 0 ? S.semanas[c] : 120);
  }
  else v = Math.min(6, Math.max(1, Number(nRaw) || 3));
  const blocoLivre = document.getElementById("livre-" + i); if (blocoLivre) blocoLivre.hidden = nRaw !== "f";
  const sel = $("f" + i); if (sel) sel.value = String(v);
  if (nRaw !== "f") { const inp = $("sl" + i); if (inp) inp.value = ""; }
  // Espelha o formato escolhido direto no estado (antes só refletia ao salvar):
  // assim "Usar como meta" aplica imediatamente no formato que está na tela.
  if (nRaw === "f") {
    S.freq[c] = 0;
    S.semanas[c] = Math.max(0, parseInt($("sl" + i)?.value ?? "0", 10) || 0);
  } else { S.freq[c] = v; S.semanas[c] = ""; }
  textoMeta(i);
  atualizarBlocoSug(i);
}
export function definirMinutos(i, v) {
  const inp = $("m" + i); if (!inp) return;
  inp.value = v;
  inp.dispatchEvent(new Event("input", { bubbles: true }));
  inp.focus();
}

// Refresca o bloco de sugestão de uma categoria (chamado quando o ritmo/formato muda)
function atualizarBlocoSug(i) {
  const el = document.querySelector('.sg-bloco[data-sg="' + i + '"]');
  if (!el) return;
  el.outerHTML = sugestaoBlocoHtml(i);
}

// Aceita minutos puros ("90") ou horas+minutos ("1h20", "1:20", "1h"). Devolve null se inválido.
export function parseMinutos(raw) {
  const s = String(raw ?? "").trim().replace(/\s+/g, "");
  if (!s) return null;
  let m;
  if ((m = /^(\d{1,4})(?:min)?$/i.exec(s))) { const n = Number(m[1]); return n > 0 ? n : null; }
  if ((m = /^(\d{1,3})[:h](\d{1,2})(?:min)?$/i.exec(s))) return Number(m[1]) * 60 + Number(m[2]);
  if ((m = /^(\d{1,3})[:h]$/i.exec(s))) return Number(m[1]) * 60;
  return null;
}
// Progressão guardada neste aparelho: { [categoria]: { passos: [min/semana...], etapa: quantas já aplicadas } }
const PLANO_K = "tempo_plano";
const lerPlanos = () => { try { const o = ls.get(PLANO_K, {}); return o && typeof o === "object" ? o : {}; } catch { return {}; } };
const gravarPlanos = (o) => { try { ls.set(PLANO_K, o); } catch {} };
export function reiniciarPlano(i) {
  const c = PROD[i]; if (!c) return;
  const o = lerPlanos(); delete o[c]; gravarPlanos(o);
  atualizarBlocoSug(i);
  aviso("Progressão reiniciada: a próxima aplicação volta à primeira etapa.", true);
}
function planoProgressao(sem) {
  if (sem < 60) return null;
  const alvo = Math.ceil(sem / 5) * 5;
  const inicio = Math.max(10, Math.floor((alvo * 0.6) / 5) * 5);
  const inc = Math.max(5, Math.ceil(((alvo - inicio) / 3) / 5) * 5);
  const passos = [inicio, Math.min(inicio + inc, alvo), Math.min(inicio + 2 * inc, alvo), alvo];
  return [...new Set(passos)].map(String);
}
// ===== Sugestão de metas baseada nas últimas 4 semanas (aba Ajustes) =====
const DESEMPENHO_DIAS = 28;

function desempenho4Sem(cat) {
  const mp = porDia(), hoje = hojeStr(), de = addDias(hoje, -(DESEMPENHO_DIAS - 1));
  let total = 0, diasCom = 0;
  for (let d = de; d <= hoje; d = addDias(d, 1)) {
    const v = mp[d]?.[cat] || 0;
    if (v > 0) diasCom++;
    total += v;
  }
  return { total, diasCom, mediaDia: total / DESEMPENHO_DIAS, ok: diasCom >= 5 && total > 0 };
}

// Tela: a média considera só os dias com registro (dia sem lançamento não é "zero de tela")
function limiteTela(sg) {
  const media = Math.round(sg.total / sg.diasCom);
  const atual = Math.max(5, Math.ceil(media / 5) * 5);
  const alvo = Math.min(atual, Math.max(5, Math.floor((media * 0.9) / 5) * 5));
  return { media, atual, alvo };
}

function sugestaoBlocoHtml(i) {
  const c = CATS[i]; if (!c) return "";
  const sg = desempenho4Sem(c);
  if (!sg.ok) return `<div class="guia-passo sg-bloco" data-sg="${i}"><span class="guia-q">Sugestão das últimas 4 semanas</span><div class="mut">Pouco histórico ainda — registre seus dias e a sugestão aparece aqui.</div></div>`;
  if (c === "Tela") {
    // V120: para a Tela a sugestão é um LIMITE com redução gradual (não uma meta de acúmulo).
    const { media, atual, alvo } = limiteTela(sg);
    const inc = Math.max(5, Math.ceil(Math.abs(atual - alvo) / 3 / 5) * 5 || 5);
    const passos = [];
    for (let k = 0; k <= 3; k++) { const v = Math.max(alvo, atual - inc * k); if (!passos.length || passos[passos.length - 1] !== v) passos.push(v); }
    const base = `${fmt(sg.total)} registrados em <b>${sg.diasCom} de ${DESEMPENHO_DIAS} dias</b> (${rotulo(addDias(hojeStr(), -(DESEMPENHO_DIAS - 1)))}–${rotulo(hojeStr())}) — média de ~${media} min por dia registrado.`;
    return `<div class="guia-passo sg-bloco" data-sg="${i}"><span class="guia-q">Sugestão das últimas 4 semanas</span><div class="mut">${base}</div><div class="mut">Proposta de teto <b>decrescente</b>: <b>${passos.join(" → ")}</b> min por dia ao longo de 4 semanas — reduza um degrau por semana até estabilizar no limite sugerido.</div><div class="quick"><button type="button" class="sec" data-ac="telaLimit" data-a="${i}">Usar como limite</button></div></div>`;
  }
  const sem = Math.round(sg.mediaDia * 7);
  const hoje = hojeStr(), de = addDias(hoje, -(DESEMPENHO_DIAS - 1));
  const base = `${fmt(sg.total)} registrados em <b>${sg.diasCom} de ${DESEMPENHO_DIAS} dias</b> (${rotulo(de)}–${rotulo(hoje)}) — média de ~${Math.round(sg.mediaDia)} min/dia.`;
  const salvo = lerPlanos()[c];
  const plano = salvo?.passos?.length ? salvo.passos.map(String) : planoProgressao(sem);
  const feitas = salvo?.passos?.length ? Math.min(salvo.etapa || 0, plano.length) : 0;
  const prox = plano ? Math.min(feitas, plano.length - 1) : 0;
  const planoTxt = plano
    ? ` Plano de progressão: <b>${plano.map((v, k) => (k === prox ? `<u>${v}</u>` : v)).join(" → ")}</b> min por semana ao longo de ${plano.length} semanas — começa pela etapa mais leve e sobe um degrau por semana até a meta cheia.${feitas ? ` Etapas já aplicadas: ${feitas} de ${plano.length}.` : ""}`
    : ` Meta leve — pode começar direto pelo valor cheio e ajustar o ritmo depois de duas semanas.`;
  const rotuloModo = modoLivre(i) ? "alvo da semana (livre)" : ((S.freq?.[c] || 0) > 0 ? "meta (" + S.freq[c] + "× por semana)" : "meta diária");
  const rotuloBotao = !plano ? `Usar como ${rotuloModo}`
    : feitas >= plano.length ? `Manter etapa final (${plano[plano.length - 1]} min/sem)`
    : feitas === 0 ? `Começar pela etapa 1 de ${plano.length} (${plano[0]} min/sem)`
    : `Avançar para a etapa ${feitas + 1} de ${plano.length} (${plano[feitas]} min/sem)`;
  const reiniciar = feitas ? `<button type="button" class="sec" data-ac="planoReiniciar" data-a="${i}">Recomeçar progressão</button>` : "";
  return `<div class="guia-passo sg-bloco" data-sg="${i}"><span class="guia-q">Sugestão das últimas 4 semanas</span><div class="mut">${base}</div><div class="mut">No ritmo atual: ≈ <b>${fmt(sem)}</b> por semana.${planoTxt}</div><div class="quick"><button type="button" class="sec" data-ac="usarSug" data-a="${i}">${rotuloBotao}</button>${reiniciar}</div></div>`;
}

export function usarSugestaoMeta(i) {
  const c = PROD[i]; if (!c) return;
  const sg = desempenho4Sem(c); if (!sg.ok) return;
  const freq = S.freq?.[c] || 0;
  const livre = modoLivre(i);
  const mult5 = (x) => Math.max(5, Math.round(x / 5) * 5);
  let semanal = sg.mediaDia * 7, etapaTxt = "";
  // Com plano de progressão, aplica a etapa da vez (a primeira é a mais baixa), não a meta cheia.
  const planos = lerPlanos();
  const salvo = planos[c];
  const passos = salvo?.passos?.length ? salvo.passos.map(Number) : (planoProgressao(Math.round(semanal)) || []).map(Number);
  if (passos.length) {
    const idx = Math.min(salvo?.passos?.length ? (salvo.etapa || 0) : 0, passos.length - 1);
    semanal = passos[idx];
    planos[c] = { passos, etapa: Math.min(idx + 1, passos.length) }; gravarPlanos(planos);
    etapaTxt = ` (etapa ${idx + 1} de ${passos.length}${idx < passos.length - 1 ? `; próxima: ${passos[idx + 1]} min/sem` : "; etapa final"})`;
  }
  if (livre) {
    const el = $("sl" + i); if (!el) return;
    const v = mult5(semanal);
    el.value = String(v);
    // Espelha no estado (como escolherRitmo): o indicador e qualquer redesenho usam o valor novo
    S.freq[c] = 0; S.semanas[c] = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    textoMeta(i);
    aviso(`Sugestão aplicada como alvo da semana livre: ${fmt(v)}${etapaTxt} — ajuste fino se quiser e salve.`, true);
  } else {
    const porVez = freq > 0 ? mult5(semanal / freq) : mult5(semanal / 7);
    const el = $("m" + i); if (!el) return;
    el.value = String(porVez);
    S.metas[c] = porVez;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    textoMeta(i);
    aviso(`Sugestão aplicada no formato escolhido: ${fmt(porVez)} ${freq > 0 ? `por vez (${freq}× na semana)` : "por dia"}${etapaTxt} — ajuste fino se quiser e salve.`, true);
  }
  atualizarBlocoSug(i);
}

// V120/V122: aplica o limite sugerido para a Tela e SALVA direto na configuração (não depende de clicar em “Salvar metas”).
export async function aplicarLimiteTela(i) {
  const c = CATS[i]; if (!c || c !== "Tela") return;
  const sg = desempenho4Sem(c); if (!sg.ok) return;
  const { media, alvo } = limiteTela(sg);
  const el = $("m" + i); if (!el) return;
  el.value = String(alvo);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.focus();
  try { textoMeta(i); } catch {} // reflete na hora no resumo da categoria
  S.metas[c] = alvo;
  ls.set("tempo_metas", S.metas); // cópia do aparelho: reabrir sem conexão mantém o limite novo
  let salvo = false;
  try {
    const r = await chamar("/api/config", null, "GET");
    const cfg = { ...(r && r.config ? r.config : {}) };
    cfg.metas = { ...(cfg.metas || {}), [c]: alvo };
    await chamar("/api/config", cfg, "PUT");
    salvo = true;
  } catch { /* offline ou servidor indisponível: segue só neste aparelho */ }
  aviso(`${salvo ? "Limite sugerido aplicado e salvo ✅: " : "Limite aplicado nesta tela (não consegui salvar agora): "}${alvo} min/dia para a Tela — média atual ~${media} min/dia registrado. Pode regular fino e “Salvar metas” depois.`, true);
}

