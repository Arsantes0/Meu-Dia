// Ordem do Meu dia: critérios automáticos, ordem manual (▲ ▼) e arrastar para reordenar.
import { salvaCache } from "./cache.js";
import { LS_MAN, LS_ORD, LS_ROT, MODOS_ORDEM, R } from "./config.js";
import { noMeuDia } from "./dados.js";
import { D, S, renderizar } from "./estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "./sync.js";
import { h } from "../lib/dom.js";

const salvaModo = () => { S.modoEscolhido = true; try { localStorage.setItem(LS_ORD, S.modoOrdem); } catch {} };
// a ordem manual vale só para o dia em que foi feita (o Meu dia recomeça vazio no dia seguinte).
// Com a coluna "Ordem do dia" (Número) no Notion ela é guardada lá e vale em todos os aparelhos;
// sem a coluna, fica só neste aparelho (localStorage).
const ordemNoNotion = () => D.tarefas.some((t) => t.ordem !== undefined);
export const ordemSalva = () => {
  if (ordemNoNotion()) return D.tarefas.filter((t) => noMeuDia(t) && t.ordem != null).sort((a, b) => a.ordem - b.ordem).map((t) => t.id);
  try { const o = JSON.parse(localStorage.getItem(LS_MAN)); return o && o.hoje === D.hoje && Array.isArray(o.ids) ? o.ids : []; } catch { return []; }
};

// Trilha/rotina: sequência fixa que vale todos os dias.
// Com a coluna "Ordem da rotina" (Número) no Notion ela é guardada lá e vale em todos os aparelhos;
// sem a coluna, fica só neste aparelho (localStorage).
const rotinaNoNotion = () => D.tarefas.some((t) => t.rotina !== undefined);
const rotinaLocal = () => {
  try { const o = JSON.parse(localStorage.getItem(LS_ROT)); return Array.isArray(o?.ids) ? o.ids : []; } catch { return []; }
};
export const rotinaSalva = () => rotinaNoNotion()
  ? D.tarefas.filter((t) => t.rotina != null).sort((a, b) => a.rotina - b.rotina).map((t) => t.id)
  : rotinaLocal();
async function sincRotina(ids) {                  // envia só a última trilha pedida, uma requisição por vez
  S.rotinaFila = ids;
  if (S.rotinaEnviando) return;
  S.rotinaEnviando = true; inicioGravacao();
  try { while (S.rotinaFila) { const x = S.rotinaFila; S.rotinaFila = null; await chamar(R + "/rotinaordem", { ids: x }); } }
  catch (e) { S.rotinaFila = null; falhaGravacao("salvar a trilha Minha rotina", e); }
  finally { S.rotinaEnviando = false; fimGravacao(); }
}
export function gravaRotina(ids, adiar = false) {
  ids = [...new Set(ids.filter((id) => !String(id).startsWith("tmp:")))];
  if (!rotinaNoNotion()) { try { localStorage.setItem(LS_ROT, JSON.stringify({ ids })); } catch {} return; }
  D.tarefas.forEach((t) => { const i = ids.indexOf(t.id); if (i >= 0 && t.rotina !== undefined) t.rotina = i; });
  salvaCache();
  if (adiar) setTimeout(() => sincRotina(ids), 0); else sincRotina(ids); // adiar: chamado durante o desenho da tela
}
// Reordena só as tarefas visíveis dentro da trilha: as que não estão no Meu dia de hoje mantêm o seu lugar.
function mesclaRotina(visiveis) {
  const cur = rotinaSalva(), naTrilha = new Set(cur);
  const fila = visiveis.filter((id) => naTrilha.has(id)), vis = new Set(fila);
  const out = cur.map((id) => (vis.has(id) ? fila.shift() : id));   // as visíveis ocupam, na nova ordem, os lugares que já tinham
  return [...out, ...visiveis.filter((id) => !naTrilha.has(id))];
}
export function sincronizaRotina(idsVisiveis) {
  let cur = rotinaSalva(), mudou = false;
  if (rotinaNoNotion() && !cur.length) {                    // primeira vez com a coluna: leva para o Notion a trilha que estava neste aparelho
    const existentes = new Set(D.tarefas.map((t) => t.id));
    cur = rotinaLocal().filter((id) => existentes.has(id)); mudou = cur.length > 0;
  }
  const novos = idsVisiveis.filter((id) => !cur.includes(id));
  if (novos.length) { cur = [...cur, ...novos]; mudou = true; }
  if (mudou) gravaRotina(cur, true);
  return cur;
}
async function sincOrdem(ids) {                    // envia só a última ordem pedida, uma requisição por vez
  S.ordemFila = ids;
  if (S.ordemEnviando) return;
  S.ordemEnviando = true; inicioGravacao();
  try { while (S.ordemFila) { const x = S.ordemFila; S.ordemFila = null; await chamar(R + "/ordemdia", { ids: x }); } }
  catch (e) { S.ordemFila = null; falhaGravacao("salvar a ordem do Meu dia", e); }
  finally { S.ordemEnviando = false; fimGravacao(); }
}
function gravaOrdem(ids) {
  ids = ids.filter((id) => !String(id).startsWith("tmp:"));
  if (S.modoOrdem === "rotina") { gravaRotina(mesclaRotina(ids)); return; } // a trilha não é diária
  if (ordemNoNotion()) {
    D.tarefas.forEach((t) => { const i = ids.indexOf(t.id); if (i >= 0 && t.ordem !== undefined) t.ordem = i; });
    salvaCache(); sincOrdem(ids);
  } else { try { localStorage.setItem(LS_MAN, JSON.stringify({ hoje: D.hoje, ids })); } catch {} }
}

// concluídas sempre por último; depois o critério escolhido, com desempates
export function comparador(feita, ordem) {
  const prio = (a, b) => (ordem[a.prioridade] ?? 3) - (ordem[b.prioridade] ?? 3);
  const venc = (a, b) => (a.venc || "9999-99-99").localeCompare(b.venc || "9999-99-99"); // mais atrasadas primeiro; sem data por último
  const nome = (a, b) => a.nome.localeCompare(b.nome, "pt-BR");
  const tipo = (a, b) => (a.tipo ? 0 : 1) - (b.tipo ? 0 : 1) || a.tipo.localeCompare(b.tipo, "pt-BR");
  const man = ordemSalva(), pos = (t) => { const i = man.indexOf(t.id); return i < 0 ? 1e9 : i; };
  const rot = rotinaSalva(), posR = (t) => { const i = rot.indexOf(t.id); return i < 0 ? 1e9 : i; };
  const criterios = {
    prioridade: [prio, venc, nome], venc: [venc, prio, nome],
    tipo: [tipo, prio, venc, nome], nome: [nome], manual: [(a, b) => pos(a) - pos(b), prio, venc, nome],
    rotina: [(a, b) => posR(a) - posR(b), prio, venc, nome],
  }[S.modoOrdem] || [prio, venc, nome];
  return (a, b) => {
    const f = feita(a) - feita(b); if (f) return f;
    for (const c of criterios) { const r = c(a, b); if (r) return r; }
    return 0;
  };
}
function escolheOrdem(v) {
  if (v === "manual" && !ordemSalva().length) gravaOrdem(S.ultimaIds); // primeira vez: parte da ordem que está na tela
  if (v === "rotina" && !rotinaSalva().length && !(rotinaNoNotion() && rotinaLocal().length)) gravaRotina(S.ultimaIds.slice()); // semente: ordem atual da tela (com trilha antiga neste aparelho, sincronizaRotina a leva ao Notion)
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

  const atualiza = () => {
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
  const loop = () => {                                               // rola a página ao arrastar perto da borda
    const borda = 80, max = 18;
    const v = y < borda ? -Math.ceil(max * Math.min(1, (borda - y) / borda)) : y > innerHeight - borda ? Math.ceil(max * Math.min(1, (y - (innerHeight - borda)) / borda)) : 0;
    if (v) window.scrollBy(0, v);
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
        ? h("div", { class: "meta", style: "margin:-6px 0 12px" }, "A sua sequência fica gravada e vale todos os dias" + (rotinaNoNotion() ? " e é salva em todos os seus aparelhos." : ' e fica neste aparelho. Para valer em todos, crie no Notion a coluna "Ordem da rotina", do tipo Número.') + " Use ▲ e ▼ (ou arraste pela alça ⠿) para ajustar — a primeira tarefa é a próxima.")
        : h("div", { style: "margin:-6px 0 12px" }, h("button", { type: "button", class: "btn sec peq", onclick: fixarOrdem }, "Usar esta ordem como manual"), h("span", { class: "meta" }, "  ou arraste uma tarefa pela alça ⠿")));
}
