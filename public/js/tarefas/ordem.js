// Ordem do Meu dia: critérios automáticos, ordem manual (▲ ▼) e arrastar para reordenar.
import { salvaCache } from "./cache.js";
import { LS_MAN, LS_ORD, LS_ROT, MODOS_ORDEM, R } from "./config.js";
import { noMeuDia, porId } from "./dados.js";
import { D, S, renderizar } from "./estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "./sync.js";
import { criteriosPara, deltaOps, mesclarOrdem, montarComparador } from "./ordem-core.js";
import { h } from "../lib/dom.js";
import { diaDaSemana, idsDoDia, ordemEfetiva } from "../lib/rotina-dias.js";
import { ls } from "../lib/ls.js";

const salvaModo = () => { S.modoEscolhido = true; try { localStorage.setItem(LS_ORD, S.modoOrdem); } catch {} };
// a ordem manual vale só para o dia em que foi feita (o Meu dia recomeça vazio no dia seguinte).
// Com a coluna "Ordem do dia" (Número) no Notion ela é guardada lá e vale em todos os aparelhos;
// sem a coluna, fica só neste aparelho (localStorage).
const ordemNoNotion = () => D.tarefas.some((t) => t.ordem !== undefined);
export const ordemSalva = () => {
  if (ordemNoNotion()) return D.tarefas.filter((t) => noMeuDia(t) && t.ordem != null).sort((a, b) => a.ordem - b.ordem).map((t) => t.id);
  const o = ls.get(LS_MAN, null);
  return o && o.hoje === D.hoje && Array.isArray(o.ids) ? o.ids : [];
};

// Trilha/rotina: sequência própria de cada dia da semana (segunda tem a sua, terça a dela…).
// Um dia que ainda não foi reordenado herda a ordem geral (a trilha antiga, que valia para todos os dias).
// Ordem geral: coluna "Ordem da rotina" (Número) no Notion; por dia da semana: coluna "Ordem da rotina (dias)" (Texto).
// Sem a coluna, a ordem fica só neste aparelho (localStorage).
const rotinaNoNotion = () => D.tarefas.some((t) => t.rotina !== undefined);
const rotinaLocal = () => {
  const o = ls.get(LS_ROT, null);
  return Array.isArray(o?.ids) ? o.ids : [];
};
const rotinaGeral = () => rotinaNoNotion()
  ? D.tarefas.filter((t) => t.rotina != null).sort((a, b) => a.rotina - b.rotina).map((t) => t.id)
  : rotinaLocal();
const NOMES_DIA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const nomeDiaRotina = () => NOMES_DIA[diaDaSemana(D.hoje)];
const diasNoNotion = () => D.tarefas.some((t) => t.rotinaDias !== undefined);
const diaLocal = () => { const a = ls.get(LS_ROT, null)?.dias?.[diaDaSemana(D.hoje)]; return Array.isArray(a) ? a : []; };
const rotinaDoDia = () => (diasNoNotion() ? idsDoDia(D.tarefas, diaDaSemana(D.hoje)) : diaLocal());
const rotinaSalva = () => ordemEfetiva(rotinaDoDia(), rotinaGeral());
// Itens por requisição nos endpoints de ordem. O Worker grava 3 por vez no Notion; lotes pequenos terminam
// bem antes do limite de espera do navegador (20 s) e dos limites de subrequisições do Worker.
const OPS_MAX_ORD = 15, OPS_MAX_ROT = 15;
async function sincRotina(ops) {                  // junta o que ainda não foi enviado (a última posição de cada item/dia ganha); uma requisição por vez
  const m = new Map(); for (const x of [...(S.rotinaFila || []), ...ops]) m.set(x.id + "|" + (x.dia ?? "g"), x);
  S.rotinaFila = [...m.values()];
  if (S.rotinaEnviando) return;
  S.rotinaEnviando = true; inicioGravacao();
  try { while (S.rotinaFila) { const x = S.rotinaFila; S.rotinaFila = null;
    for (let k = 0; k < x.length; k += OPS_MAX_ROT) await chamar(R + "/rotinaordem", { ops: x.slice(k, k + OPS_MAX_ROT) }); } }
  catch (e) { S.rotinaFila = null; falhaGravacao("salvar a trilha Minha rotina", e); }
  finally { S.rotinaEnviando = false; fimGravacao(); }
}
function gravaRotina(ids, adiar = false) {
  ids = [...new Set(ids.filter((id) => !String(id).startsWith("tmp:")))];
  if (!rotinaNoNotion()) { ls.set(LS_ROT, { ...(ls.get(LS_ROT, null) || {}), ids }); return; }
  const ops = deltaOps(D.tarefas, ids, "rotina");            // só o que mudou contra o snapshot local
  ids.forEach((id, i) => { const t = porId(id); if (t) t.rotina = i; }); // posição otimista: já vale para o próximo clique
  salvaCache();
  if (adiar) setTimeout(() => sincRotina(ops), 0); else sincRotina(ops); // adiar: chamado durante o desenho da tela
}
// Grava a ordem de hoje só para este dia da semana (as outras segundas, terças… ficam como estão).
function gravaRotinaDia(visiveis) {
  visiveis = [...new Set(visiveis.filter((id) => !String(id).startsWith("tmp:")))];
  const dia = diaDaSemana(D.hoje), ids = mesclarOrdem(rotinaDoDia(), visiveis); // as visíveis ocupam os lugares que já tinham no dia; as demais ficam
  if (!diasNoNotion()) { ls.set(LS_ROT, (() => { const o = ls.get(LS_ROT, null) || {}; return { ...o, dias: { ...(o.dias || {}), [dia]: ids } }; })()); return; }
  const ops = deltaOps(D.tarefas.map((t) => ({ id: t.id, p: t.rotinaDias?.[dia] })), ids, "p").map((x) => ({ ...x, dia }));
  ids.forEach((id, i) => { const t = porId(id); if (t) t.rotinaDias = { ...(t.rotinaDias || {}), [dia]: i }; }); // posição otimista
  salvaCache(); sincRotina(ops);
}
// Reordena só as tarefas visíveis dentro da trilha: as que não estão no Meu dia de hoje mantêm o seu lugar.
export function sincronizaRotina(idsVisiveis) {
  let cur = rotinaGeral(), mudou = false;
  if (rotinaNoNotion() && !cur.length) {                    // primeira vez com a coluna: leva para o Notion a trilha que estava neste aparelho
    const existentes = new Set(D.tarefas.map((t) => t.id));
    cur = rotinaLocal().filter((id) => existentes.has(id)); mudou = cur.length > 0;
  }
  const novos = idsVisiveis.filter((id) => !cur.includes(id));
  if (novos.length) { cur = [...cur, ...novos]; mudou = true; }
  if (mudou) gravaRotina(cur, true);           // a ordem geral (reserva dos dias ainda não reordenados) também recebe as tarefas novas
  return ordemEfetiva(rotinaDoDia(), cur);
}
async function sincOrdem(ops) {                     // envia só a última ordem pedida, uma requisição por vez
  S.ordemFila = ops;
  if (S.ordemEnviando) return;
  S.ordemEnviando = true; inicioGravacao();
  try { while (S.ordemFila) { const x = S.ordemFila; S.ordemFila = null;
    for (let k = 0; k < x.length; k += OPS_MAX_ORD) await chamar(R + "/ordemdia", { ops: x.slice(k, k + OPS_MAX_ORD) }); } }
  catch (e) { S.ordemFila = null; falhaGravacao("salvar a ordem do Meu dia", e); }
  finally { S.ordemEnviando = false; fimGravacao(); }
}
function gravaOrdem(ids) {
  ids = ids.filter((id) => !String(id).startsWith("tmp:"));
  if (S.modoOrdem === "rotina") { gravaRotinaDia(ids); return; } // a trilha é própria de cada dia da semana
  if (ordemNoNotion()) {
    const ops = deltaOps(D.tarefas, ids, "ordem");
    ids.forEach((id, i) => { const t = porId(id); if (t) t.ordem = i; }); // posição otimista
    salvaCache(); sincOrdem(ops);
  } else { ls.set(LS_MAN, { hoje: D.hoje, ids }); }
}

// concluídas sempre por último; depois o critério escolhido, com desempates
export function comparador(feita) {
  const man = ordemSalva(), pos = (t) => { const i = man.indexOf(t.id); return i < 0 ? 1e9 : i; };
  const rot = rotinaSalva(), posR = (t) => { const i = rot.indexOf(t.id); return i < 0 ? 1e9 : i; };
  return montarComparador(feita, criteriosPara(S.modoOrdem, { posManual: pos, posRotina: posR }));
}
function escolheOrdem(v) {
  if (v === "manual" && !ordemSalva().length) gravaOrdem(S.ultimaIds); // primeira vez: parte da ordem que está na tela
  if (v === "rotina" && !rotinaGeral().length && !(rotinaNoNotion() && rotinaLocal().length)) gravaRotina(S.ultimaIds.slice()); // semente: ordem atual da tela (com trilha antiga neste aparelho, sincronizaRotina a leva ao Notion)
  S.modoOrdem = v; salvaModo(); renderizar();
}
function fixarOrdem() { gravaOrdem(S.ultimaIds); S.modoOrdem = "manual"; salvaModo(); renderizar(); }
function mover(id, delta) {
  const ids = S.ultimaIds.slice(), i = ids.indexOf(id), j = i + delta;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  gravaOrdem(ids); renderizar();
  // o botão é recriado: devolve o foco a ele (ou ao oposto, se chegou ao fim da lista)
  const b = document.querySelector('[data-mv="' + id + ':' + delta + '"]:not([disabled])') || document.querySelector('[data-mv="' + id + ':' + (-delta) + '"]:not([disabled])');
  if (b) b.focus();
}
export function botoesMover(t) {
  const i = S.ultimaIds.indexOf(t.id);
  const b = (delta, txt, rot) => h("button", { type: "button", class: "btn sec peq", "data-mv": t.id + ":" + delta,
    disabled: t.pend || i + delta < 0 || i + delta >= S.ultimaIds.length ? "" : false, "aria-label": rot + ": " + t.nome, onclick: () => mover(t.id, delta) }, txt);
  return h("div", { class: "mover" }, b(-1, "▲", "Mover para cima"), b(1, "▼", "Mover para baixo"));
}
export function alcaArrastar(t) {
  const a = h("div", { class: "alca", role: "presentation", title: "Arrastar para reordenar", "aria-hidden": "true" }, "⠿");
  a.addEventListener("pointerdown", (ev) => iniciaArraste(ev, a.closest(".item")));
  a.addEventListener("contextmenu", (e) => e.preventDefault());
  return a;
}
function iniciaArraste(ev, item) {
  if (!item || S.arrastando || (ev.pointerType === "mouse" && ev.button !== 0)) return;
  ev.preventDefault();
  const caixa = item.parentElement, lista = [...caixa.querySelectorAll(":scope > [data-arr]")], i0 = lista.indexOf(item);
  if (i0 < 0) return;
  const y0 = ev.clientY, sc0 = window.scrollY, id = ev.pointerId;
  const rs = lista.map((el) => el.getBoundingClientRect());
  const centros = rs.map((r) => r.top + sc0 + r.height / 2);        // em coordenadas do documento
  const desloca = rs[i0].height + (parseFloat(getComputedStyle(item).marginBottom) || 0);
  let y = y0, alvo = i0, raf = 0;
  S.arrastando = true; item.classList.add("arrastado"); document.body.classList.add("arrastando");

  let ultY = NaN, ultSc = NaN, tBorda = 0, tAnt = 0, resto = 0;
  const atualiza = () => {
    if (y === ultY && window.scrollY === ultSc) return;               // nada mudou: não refaz o layout
    ultY = y; ultSc = window.scrollY;
    const dy = y - y0 + (window.scrollY - sc0);
    item.style.transform = "translateY(" + dy + "px)";
    const c = centros[i0] + dy;
    alvo = 0; lista.forEach((_, j) => { if (j !== i0 && centros[j] < c) alvo++; });
    lista.forEach((el, j) => {
      if (j === i0) return;
      const d = i0 < alvo && j > i0 && j <= alvo ? -desloca : i0 > alvo && j >= alvo && j < i0 ? desloca : 0;
      el.style.transform = d ? "translateY(" + d + "px)" : "";
    });
  };
  const loop = (agora) => {                                          // rola a página ao arrastar perto da borda
    const dt = Math.min(0.05, tAnt ? (agora - tAnt) / 1000 : 0.016); tAnt = agora;   // independe da taxa de quadros
    const borda = Math.min(170, Math.max(90, innerHeight * 0.22));     // zona de rolagem maior
    const prof = y < borda ? Math.min(1.4, (borda - y) / borda) : y > innerHeight - borda ? Math.min(1.4, (y - (innerHeight - borda)) / borda) : 0;
    if (prof) {
      tBorda = Math.min(1.2, tBorda + dt);                             // acelera enquanto o dedo fica na borda
      const vel = (350 + 2600 * prof) * (1 + 1.6 * (tBorda / 1.2));    // px/s (até ~11 mil px/s no extremo)
      resto += (y < borda ? -1 : 1) * vel * dt;
      const px = Math.trunc(resto); resto -= px;
      if (px) window.scrollBy({ top: px, left: 0, behavior: "instant" });   // sem o scroll-behavior:smooth do CSS, que deixava a rolagem lenta
    } else { tBorda = 0; resto = 0; }
    atualiza(); raf = requestAnimationFrame(loop);
  };
  const mover = (e) => { if (e.pointerId === id) { y = e.clientY; if (e.pointerType === "mouse" && e.buttons === 0) fim(e, false); } };
  const soltou = (e) => { if (e.pointerId === id) fim(e, false); };
  const cancelou = (e) => { if (e.pointerId === id) fim(e, true); };
  const fim = (e, cancela) => {
    if (!S.arrastando) return;
    S.arrastando = false; cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltou);
    window.removeEventListener("pointercancel", cancelou); window.removeEventListener("blur", sair);
    lista.forEach((el) => { el.style.transform = ""; });
    item.classList.remove("arrastado"); document.body.classList.remove("arrastando");
    if (!cancela && alvo !== i0) {
      const ids = lista.map((el) => el.dataset.arr); ids.splice(alvo, 0, ids.splice(i0, 1)[0]);
      gravaOrdem(ids); S.ultimaIds = ids; if (S.modoOrdem !== "rotina") { S.modoOrdem = "manual"; salvaModo(); }
    }
    renderizar();
  };
  const sair = () => fim(null, true);
  window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltou);
  window.addEventListener("pointercancel", cancelou); window.addEventListener("blur", sair);
  raf = requestAnimationFrame(loop);
}
export function barraOrdem(n, opcoes = {}) {
  if (n < 2) return null;
  const lista = opcoes.somente ? MODOS_ORDEM.filter(([v]) => opcoes.somente.includes(v)) : MODOS_ORDEM;
  return h("div", {},
    h("div", { class: "filtro" }, "Ordenar por"),
    h("div", { class: "chips", role: "group", "aria-label": "Ordenar o Meu dia" },
      lista.map(([v, t]) => h("button", { type: "button", class: "chip", "aria-pressed": String(v === S.modoOrdem), onclick: () => escolheOrdem(v) }, t))),
    S.modoOrdem === "manual"
      ? h("div", { class: "meta", style: "margin:-6px 0 12px" }, "Arraste pela alça ⠿ (ou use ▲ e ▼) para mover. A ordem manual vale só para hoje" + (ordemNoNotion() ? " e é salva em todos os seus aparelhos." : ' e fica neste aparelho. Para valer em todos, crie no Notion a coluna "Ordem do dia", do tipo Número.'))
      : S.modoOrdem === "rotina"
        ? h("div", { class: "meta", style: "margin:-6px 0 12px" }, "Cada dia da semana tem a sua sequência: o que você ordenar hoje (" + nomeDiaRotina() + ") vale só para as próximas " + nomeDiaRotina() + "s" + (diasNoNotion() ? " e é salvo em todos os seus aparelhos." : ' e fica neste aparelho. Para valer em todos, crie no Notion a coluna "Ordem da rotina (dias)", do tipo Texto.') + " Um dia que você ainda não ordenou usa a ordem geral. Arraste pela alça ⠿ para ajustar — a primeira tarefa é a próxima.")
        : h("div", { style: "margin:-6px 0 12px" }, h("button", { type: "button", class: "btn sec peq", onclick: fixarOrdem }, "Usar esta ordem como manual"), h("span", { class: "meta" }, "  ou arraste uma tarefa pela alça ⠿")));
}
