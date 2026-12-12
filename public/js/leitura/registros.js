// Registros de leitura: editar e apagar.
import { guardaPendente, salvaCache } from "./cache.js";
import { livroPor } from "./dados.js";
import { D, S, anunciar, anunciarAcao, renderizar } from "./estado.js";
import { chamar, fimGravacao, inicioGravacao } from "./sync.js";
import { campo } from "./ui.js";
import { fmt } from "../lib/datas.js";
import { confirmar, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";

const fechaSess = () => { S.editSessao = null; S.formSess = null; };
function formEditarSessao(s) {
  if (S.formSess && S.formSess.dataset.id === s.id) return S.formSess;
  const sel = h("select", { name: "livro" }, D.livros.map((l) => h("option", { value: l.id, selected: l.id === s.livro ? "" : false }, l.titulo)));
  const f = h("form", { class: "item editar", "data-id": s.id },
    campo("Livro", sel),
    h("div", { class: "linha" },
      campo("Páginas", h("input", { name: "paginas", type: "number", min: 1, max: 10000, required: true, value: s.paginas })),
      campo("Minutos", h("input", { name: "minutos", type: "number", min: 0, max: 1440, value: s.minutos || "" })),
      campo("Data", h("input", { name: "data", type: "date", required: true, value: String(s.data).slice(0, 10) }))),
    h("div", { class: "linha" },
      h("button", { class: "btn" }, "Salvar"),
      h("button", { type: "button", class: "btn sec", onclick: () => { fechaSess(); renderizar(); } }, "Cancelar"),
      h("button", { type: "button", class: "btn perigo", onclick: (e) => confirmar(e.currentTarget, () => apagarSessao(s.id)) }, "Apagar")));
  f.addEventListener("submit", (e) => salvarSessao(e, s));
  S.formSess = f;
  return f;
}
async function salvarSessao(ev, s) {
  ev.preventDefault();
  const v = new FormData(ev.target), livro = v.get("livro"), paginas = Math.round(Number(v.get("paginas"))), minutos = Number(v.get("minutos")) || 0, data = v.get("data");
  if (!(paginas > 0) || !data) return mostrarErro("Informe páginas e data.");
  const bt = ev.target.querySelectorAll("button"); bt.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    const d = await chamar("/api/sessao?id=" + s.id, { livro, paginas, minutos, data }, "PATCH");
    D.sessoes = D.sessoes.map((x) => (x.id === s.id ? { ...x, livro, paginas, minutos, data } : x));
    if (d.statusPendente) guardaPendente(livro, d.statusPendente);
    S.recarregar = true; fechaSess();
  } catch (e) { bt.forEach((b) => (b.disabled = false)); if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}
async function apagarSessao(id) {
  const idx = D.sessoes.findIndex((x) => x.id === id);
  const reg = idx >= 0 ? { ...D.sessoes[idx] } : null;
  const pos = idx >= 0 ? idx : D.sessoes.length;
  const bt = S.formSess ? S.formSess.querySelectorAll("button") : []; bt.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    await chamar("/api/sessao?id=" + id, null, "DELETE");
    D.sessoes = D.sessoes.filter((x) => x.id !== id); fechaSess();
    S.recarregar = true;
    oferecerDesfazerApagada(reg, pos);
  } catch (e) { bt.forEach((b) => (b.disabled = false)); if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}
export function listaSessoes() {
  const tit = (id) => (livroPor(id) || {}).titulo || "Livro";
  const todos = [...D.sessoes].filter((s) => !String(s.id).startsWith("tmp:")).sort((a, b) => String(b.data).localeCompare(String(a.data)));
  const limite = 30 + (S.sessPagina || 0) * 15;
  const ss = todos.slice(0, limite);
  if (!ss.length) return [h("p", { class: "vazio" }, "Nenhum registro ainda.")];
  const linhas = ss.map((s) => (S.editSessao === s.id ? formEditarSessao(s) : h("div", { class: "item sessao" },
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, tit(s.livro)),
      h("div", { class: "meta" }, fmt(String(s.data).slice(0, 10)) + (s.minutos ? " · " + s.minutos + " min" : "")),
      h("div", { class: "regua sess-b", "aria-hidden": "true" }, h("i", { style: `width:${Math.min(100, Math.round((s.paginas / D.metas.dia) * 100))}%;background:${s.paginas >= D.metas.dia ? "var(--ok)" : "var(--primary)"}` }))),
    h("div", { class: "sess-lado" }, h("b", { class: "sess-pg" }, s.paginas), h("span", { class: "meta" }, s.paginas === 1 ? "pág." : "págs."),
      h("button", { class: "btn sec peq", "aria-label": "Editar registro de " + tit(s.livro), onclick: () => { fechaSess(); S.editSessao = s.id; renderizar(); } }, "Editar")))));
  return linhas.concat(todos.length > limite
    ? [h("button", { class: "sec mais", type: "button", onclick: () => { S.sessPagina = (S.sessPagina || 0) + 1; renderizar(); } }, `Mostrar mais (${todos.length - limite})`)]
    : []);
}

// ===== Desfazer exclusão de sessão (fica só neste aparelho; expira em ~20 s) =====
const APAG_KEY = "leitura_apagada";
function gravarSnapApagada(reg, pos) {
  try {
    reg ? localStorage.setItem(APAG_KEY, JSON.stringify({ reg, pos, ts: Date.now() })) : localStorage.removeItem(APAG_KEY);
  } catch {}
}
function lerSnapApagada() {
  try { const raw = localStorage.getItem(APAG_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function checarDesfazerApagado() {
  const s = lerSnapApagada();
  if (!s || !s.reg || Date.now() - (s.ts || 0) > 25_000) { gravarSnapApagada(null, 0); return; }
  oferecerDesfazerApagada(s.reg, s.pos);
}
function oferecerDesfazerApagada(reg, pos) {
  if (!reg) return;
  gravarSnapApagada(reg, pos);
  const btn = document.createElement("button");
  btn.type = "button"; btn.textContent = "Desfazer exclusão";
  btn.addEventListener("click", () => {
    const s = lerSnapApagada();
    if (!s || !s.reg) return;
    D.sessoes.splice(Math.min(D.sessoes.length, s.pos ?? D.sessoes.length), 0, s.reg);
    gravarSnapApagada(null, 0);
    salvaCache();
    btn.remove();
    renderizar();
    anunciar("Exclusão desfeita ✅", 2600);
  });
  anunciarAcao("Registro apagado ✅ · dá para desfazer.", btn, 20_000);
}
