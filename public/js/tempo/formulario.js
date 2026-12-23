// Formulário "Registrar tempo": registrar, editar, apagar e leitura da duração (90, 1h28, 1:28).
import { chamar } from "./api.js";
import { aviso } from "./aviso.js";
import { CATS } from "./config.js";
import { ehTmp, semNome } from "./dados.js";
import { addDias, hojeStr, rotulo } from "./datas.js";
import { S, renderizar } from "./estado.js";
import { fmt } from "./formato.js";
import { ls } from "../lib/ls.js";
import { criarRegistro, somarTempo } from "./registros.js";
import { fimGravacao, inicioGravacao, salvaCache } from "./sync.js";
import { $, confirmar } from "../lib/dom.js";

// Estado de edição sempre visível: título, faixa com o valor original, cartão destacado e linha marcada na lista
function uiEdicao(on, r) {
  $("btn-reg").closest(".card").classList.toggle("editando", on);
  $("reg-titulo").textContent = on ? "Editando registro" : "Registrar tempo";
  $("btn-reg").textContent = on ? "Salvar alterações" : "Salvar registro"; $("btn-cancel").hidden = !on;
  const i = $("reg-edit"); i.hidden = !on;
  if (on && r) i.textContent = `Valor original: ${r.categoria} · ${rotulo(r.data)} · ${r.minutos} min${r.nome ? " · " + r.nome : ""}`;
}

export function porData(id, n) { $(id).value = addDias(hojeStr(), n); }
export function usarCat(i) { $("f-cat").value = CATS[i]; sincronizaCamposLeitura(); $("f-min").focus(); }

// Converte o texto do campo "Tempo" em minutos inteiros. Aceita: 90 · 90min · 1h · 1h28 · 1h28min · 1:28 · 1,5h · 1.5h
// Devolve NaN se não reconhecer (ex.: "1h75", "abc").
function lerDuracao(txt) {
  const s = String(txt ?? "").trim().toLowerCase().replace(/\s+/g, "");
  let m;
  if (!s) return NaN;
  if ((m = s.match(/^(\d+)(?:m|min|mins|minutos?)?$/))) return +m[1];
  if ((m = s.match(/^(\d+)(?:h|hr|hrs|horas?)$/))) return +m[1] * 60;
  if ((m = s.match(/^(\d+)(?:h|hr|hrs|horas?|:)(\d{1,2})(?:m|min|mins|minutos?)?$/))) return +m[2] < 60 ? +m[1] * 60 + +m[2] : NaN;
  if ((m = s.match(/^(\d+)[.,](\d+)(?:h|hr|hrs|horas?)$/))) return Math.round(parseFloat(m[1] + "." + m[2]) * 60);
  return NaN;
}
// Mostra embaixo do campo o que foi entendido (ex.: "1h28" -> "= 88 min")
export function atualizaPrev() {
  const el = $("f-prev"), bruto = $("f-min").value.trim();
  if (!bruto) { el.textContent = ""; return; }
  const m = lerDuracao(bruto);
  if (!Number.isFinite(m)) { el.textContent = "Formato não reconhecido. Use 90, 1h28 ou 1:28."; return; }
  el.textContent = /^\d+$/.test(bruto) ? (m >= 60 ? "= " + fmt(m) : "") : `= ${m} min`;
}

export async function registrar() {
  const categoria = $("f-cat").value, minutos = lerDuracao($("f-min").value), data = $("f-data").value, nome = $("f-nome").value.trim();
  if (!(minutos > 0 || (categoria === "Tela" && minutos === 0)) || minutos > 1440 || !data) { aviso("Informe a data e o tempo (ex.: 90, 1h28 ou 1:28; de 1 min a 24h).", false); return; }
  const v = { categoria, minutos, data, nome }, id = S.editId, original = id && S.registros.find((r) => r.id === id);
  if (categoria === "Leitura") { // vinculo opcional com a estante
    const ov = $("f-livro") && $("f-livro").selectedOptions[0];
    v.livro = ov && ov.value ? ov.textContent : "";
    v.livroId = ov && ov.value ? ov.value : "";
    const pg = Number($("f-pags").value);
    v.paginas = Number.isInteger(pg) && pg > 0 && pg <= 10000 ? pg : null;
  }
  const card = $("btn-reg").closest(".card");
  ls.set("tempo_ultcat", categoria);
  card.classList.remove("falhou"); $("msg").textContent = "";
  sairEdicao(); // o formulário fica livre na hora
  try {
    if (!original) {
    const temExtras = v.categoria === "Leitura" && ((v.livro && v.livro.length) || (Number.isInteger(v.paginas) && v.paginas > 0));
    if (v.nome || temExtras) await criarRegistro(v); else await somarTempo(v);
    aviso((v.nome || temExtras) ? "Registro salvo ✅" : "Registro do dia atualizado ✅", true);
    return;
  }
    inicioGravacao();
    S.registros = S.registros.map((r) => (r.id === id ? { ...r, ...v, salvando: true } : r)); renderizar();
    try {
      const d = await chamar("/api/registro?id=" + id, v, "PATCH");
      S.registros = S.registros.map((r) => (r.id === id ? d.registro : r)); salvaCache();
      if (d.avisoLivro && sessionStorage.getItem("av_livro") !== "1") { try { sessionStorage.setItem("av_livro", "1"); } catch {} aviso(d.avisoLivro, false); }
      aviso("Alteração salva ✅", true);
    } catch (e) {
      S.registros = S.registros.map((r) => (r.id === id ? original : r));
      if (!e.login) S.recarregar = true;
      throw e;
    } finally { fimGravacao(); renderizar(); }
  } catch (e) {
    // devolve os dados ao formulário, se ele não estiver sendo usado para outra coisa
    const livre = !S.editId && !$("f-min").value && !$("f-nome").value;
    if (livre) {
      $("f-cat").value = categoria; $("f-min").value = minutos; atualizaPrev(); $("f-data").value = data; $("f-nome").value = nome;
      if (original) { S.editId = id; uiEdicao(true, original); }
      card.classList.add("falhou");
    }
    if (!e.login) aviso(`Não salvou ${minutos} min em ${categoria} (${rotulo(data)}): ${e.message}. ${livre ? "Os dados voltaram ao formulário; " : ""}confira a lista antes de tentar de novo.`, false);
  }
}

export function editar(id) {
  const r = S.registros.find((x) => x.id === id); if (!r || r.externo) return;
  if (ehTmp(r) || r.salvando) return;
  S.editId = id; $("f-cat").value = r.categoria; $("f-min").value = r.minutos; atualizaPrev(); $("f-data").value = r.data; $("f-nome").value = semNome(r) ? "" : r.nome;
  sincronizaCamposLeitura(); // mostra os campos de leitura quando for o caso
  selecionaLivroPorTitulo(r.livro || "");
  if ($("f-pags")) $("f-pags").value = r.paginas || "";
  uiEdicao(true, r); renderizar();
  $("f-min").scrollIntoView({ behavior: "smooth", block: "center" });
}
export function sairEdicao() {
  S.editId = null; uiEdicao(false);
  $("f-min").value = ""; atualizaPrev(); $("f-nome").value = ""; $("f-data").value = hojeStr();
  if ($("f-livro")) $("f-livro").value = "";
  if ($("f-pags")) $("f-pags").value = "";
}

// Campos de vinculo com a leitura (Livro + Paginas lidas): aparecem so quando a categoria e Leitura.
export function sincronizaCamposLeitura() {
  const cat = $("f-cat").value;
  const on = cat === "Leitura";
  if ($("f-livro-box")) $("f-livro-box").hidden = !on;
  if ($("f-pags-box")) $("f-pags-box").hidden = !on;
  atualizaOpcaoLivro();
}

function atualizaOpcaoLivro() {
  const livros = (S.leitura && S.leitura.livros) ? S.leitura.livros : [];
  const ordem = ["Lendo", "Quero ler", "Lido"]; // quem esta lendo vem primeiro
  const rank = (l) => { const i = ordem.indexOf(l.status); return i < 0 ? 9 : i; };
  const ordenados = [...livros].sort((a, b) => rank(a) - rank(b) || a.titulo.localeCompare(b.titulo));
  // Preenche os dois seletores: formulário e cronômetro (que antes ficava sem opções de livro)
  for (const idSel of ["f-livro", "c-livro"]) {
    const sel = $(idSel);
    if (!sel) continue;
    const atual = sel.value;
    sel.innerHTML = '<option value="">Sem vincular</option>';
    for (const l of ordenados) sel.append(new Option(l.titulo, l.id));
    if (atual && [...sel.options].some((o) => o.value === atual)) sel.value = atual;
  }
}

function selecionaLivroPorTitulo(titulo) {
  const sel = $("f-livro");
  if (!sel || !titulo) return;
  const opt = [...sel.options].find((o) => o.textContent === titulo);
  if (opt) sel.value = opt.value;
}

export async function rapido(i, n) {
  const categoria = CATS[i];
  ls.set("tempo_ultcat", categoria); $("msg").textContent = "";
  try {
    await somarTempo({ categoria, minutos: n, data: hojeStr(), nome: "" }); aviso(n === 0 ? `${categoria}: zero registrado hoje ✅` : `+${n} min em ${categoria} ✅`, true);
  } catch (e) { if (!e.login) aviso(`Não salvou +${n} min em ${categoria} (desfeito na tela): ${e.message}`, false); }
}
export function apagar(id, btn) { confirmar(btn, () => apagarReg(id), "confirmar?"); }
async function apagarReg(id) {
  const pos = S.registros.findIndex((r) => r.id === id); if (pos < 0) return;
  const removido = S.registros[pos];
  inicioGravacao();
  S.registros = S.registros.filter((r) => r.id !== id);
  if (S.editId === id) sairEdicao();
  renderizar();
  try {
    await chamar("/api/registro?id=" + id, null, "DELETE");
    salvaCache();
    gravarSnapApagado(removido, pos);
    aviso("Registro apagado ✅", true);
    oferecerDesfazerApagado();
  } catch (e) {
    S.registros.splice(pos, 0, removido);
    if (!e.login) { S.recarregar = true; aviso(`Não apagou "${removido.nome || removido.categoria}" (restaurado na tela): ${e.message}`, false); }
  } finally { fimGravacao(); renderizar(); }
}


// ===== Desfazer exclusão de registro (fica só neste aparelho; expira em ~25 s) =====
const APAGADO_KEY = "tempo_apagado";
let timerUndo = null;
const lerSnapApagado = () => ls.get(APAGADO_KEY, null);
const gravarSnapApagado = (v) => { if (v) ls.set(APAGADO_KEY, v); else ls.del(APAGADO_KEY); };
export function checarDesfazerApagado() {
  const s = lerSnapApagado();
  if (!s || !s.reg || Date.now() - (s.ts || 0) > 25_000) { gravarSnapApagado(null); return; }
  oferecerDesfazerApagado(s);
}
function oferecerDesfazerApagado(snapArg) {
  const m = $("msg"); if (!m) return;
  if (timerUndo) clearTimeout(timerUndo);
  const b = document.createElement("button");
  b.type = "button"; b.className = "sec peq"; b.textContent = "Desfazer exclusão";
  b.addEventListener("click", () => {
    const s = lerSnapApagado() || snapArg;
    const reg = s && s.reg; if (!reg) return;
    S.registros.splice(Math.min(S.registros.length, s.pos ?? S.registros.length), 0, reg);
    gravarSnapApagado(null);
    try { salvaCache(); } catch {}
    b.remove(); renderizar(); aviso("Exclusão desfeita ✅", true);
  });
  m.appendChild(document.createTextNode(" ")); m.appendChild(b);
  timerUndo = setTimeout(() => { gravarSnapApagado(null); b.remove(); }, 25_000);
}
