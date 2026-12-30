// Aba Livros: estante, status, meta por livro e novo livro.
import { tiraPendente } from "../cache.js";
import { capaSrc, escolherCapa, gravaCapa, reduzImagem } from "../capa.js";
import { R, STATUS } from "../config.js";
import { lidasDoLivro, livroPor, paginasPorDia } from "../dados.js";
import { D, S, anunciar, renderizar } from "../estado.js";
import { estadoPlano, plano } from "../plano.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "../sync.js";
import { campo, pag, regua, ritmoVisual } from "../ui.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { $, confirmar, detalhes, h } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { plural } from "../../lib/formato.js";

export const fecharEdicao = () => { S.editLivro = null; S.editDados = false; S.formAtual = null; };

// Abre o formulário "+ Registrar leitura" já apontando para este livro ("retomar": registrar a página atual em um toque).
export function retomarLeitura(id) {
  S.aba = "progresso";
  S.registroAberto = true;
  renderizar();
  const novo = $("novo");
  if (!novo) return;
  const sel = novo.elements.livro;
  if (sel) sel.value = id;
  const dt = novo.elements.data;
  if (dt) dt.value = D.hoje;
  document.getElementById("reg-abrir")?.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => { try { novo.elements.valor?.focus(); } catch {} });
}

function formMeta(l) {
  if (S.formAtual?.dataset.id === l.id) return S.formAtual;
  const m = D.metas.livros[l.id];
  const ini = h("input", { name: "inicio", type: "date", value: m?.inicio || D.hoje, required: true });
  const fim = h("input", { name: "fim", type: "date", value: m?.fim || "", required: true });
  const ritmo = h("input", { name: "paginasDia", type: "number", min: 1, max: 1000, step: 1, inputmode: "numeric", placeholder: "opcional", value: m?.paginasDia || "" });
  // V122: prévia ao vivo do término previsto conforme o ritmo digitado no formulário.
  const previa = h("div", { class: "meta" }, "");
  const atualizaPrevia = () => {
    const total = Number(l.paginas) || 0;
    const pld = Math.max(0, Math.min(1000, Math.round(Number(ritmo.value) || 0)));
    if (!pld) { previa.textContent = "Sem ritmo definido — é opcional."; return; }
    const falta = Math.max(0, total - lidasDoLivro(l)); // mesma conta do cartão do livro
    if (falta <= 0) { previa.textContent = "Este livro já foi lido por inteiro 🎉"; return; }
    const n = Math.ceil(falta / pld);
    previa.textContent = `≈ ${pld} pág/dia → término previsto por volta de ${fmt(somaDias(D.hoje, n))} (≈ ${plural(n, "dia", "dias")}).`;
  };
  ritmo.addEventListener("input", atualizaPrevia);
  atualizaPrevia();
  const sugestoes = h("div", { class: "chips mini", role: "group", "aria-label": "Prazos sugeridos" },
    [["1 semana", 7], ["2 semanas", 14], ["1 mês", 30], ["2 meses", 60]].map(([t, n]) => h("button", { type: "button", class: "chip", onclick: () => { fim.value = somaDias(D.hoje, n); } }, t)));
  const f = h("form", { class: "item editar", "data-id": l.id },
    h("div", { class: "nome" }, "Meta de leitura: " + l.titulo),
    h("div", { class: "linha" }, campo("Começa em", ini), campo("Terminar até", fim)),
    sugestoes,
    h("div", { class: "linha" }, campo("Ritmo desejado (páginas/dia)", ritmo)),
    previa,
    h("div", { class: "meta" }, `O livro tem ${pag(l.paginas)}. As páginas lidas antes da data de início não entram no ritmo.`),
    h("div", { class: "linha" },
      h("button", { class: "btn" }, "Salvar meta"),
      h("button", { type: "button", class: "btn sec", onclick: () => { fecharEdicao(); renderizar(); } }, "Cancelar"),
      m ? h("button", { type: "button", class: "btn perigo", onclick: (e) => confirmar(e.currentTarget, () => removerMeta(l.id)) }, "Remover meta") : null));
  f.addEventListener("submit", (e) => salvarMetaLivro(e, l.id));
  S.formAtual = f;
  return f;
}
async function gravaMetaLivro(id, livro, botoes) {
  botoes.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    const r = await chamar(R + "/metas", { livro: { id, ...livro } }, "PUT");
    D.metas = r.metas; if (S.editLivro === id) fecharEdicao();
    const titulo = (livroPor(id) || {}).titulo || "livro";
    if (livro.fim == null) anunciar(`Meta removida de ${titulo}.`);
    else anunciar(`Meta salva: ${titulo} até ${fmt(livro.fim)}.`);
  } catch (e) { botoes.forEach((b) => (b.disabled = false)); if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}
function salvarMetaLivro(ev, id) {
  ev.preventDefault();
  const v = new FormData(ev.target), inicio = v.get("inicio"), fim = v.get("fim");
  if (!inicio || !fim) return mostrarErro("Informe a data de início e o prazo.");
  if (fim < inicio) return mostrarErro("O prazo não pode ser antes do início.");
  if (fim < D.hoje) return mostrarErro("O prazo não pode estar no passado.");
  const paginasDia = Number(v.get("paginasDia")) || 0; // 0 = sem ritmo
  if (paginasDia && !(Number.isInteger(paginasDia) && paginasDia >= 1 && paginasDia <= 1000)) return mostrarErro("O ritmo deve ser de 1 a 1000 páginas/dia.");
  return gravaMetaLivro(id, { inicio, fim, paginasDia }, ev.target.querySelectorAll("button"));
}
const removerMeta = (id) => gravaMetaLivro(id, { fim: null }, S.formAtual ? S.formAtual.querySelectorAll("button") : []);

async function mudarStatus(id, status) {
  const l = livroPor(id); if (!l || l.status === status) return;
  const antes = l.status;
  tiraPendente(id);
  inicioGravacao(); D.livros = D.livros.map((x) => (x.id === id ? { ...x, status } : x)); renderizar();
  try { await chamar("/api/livro", { id, status }, "PATCH"); anunciar(`Status atualizado: ${l.titulo} → ${status}.`); }
  catch (e) { D.livros = D.livros.map((x) => (x.id === id ? { ...x, status: antes } : x)); falhaGravacao(`mudar o status de "${l.titulo}"`, e); }
  finally { fimGravacao(); }
}

function formDados(l) {
  if (S.formAtual?.dataset.id === l.id) return S.formAtual;
  const f = h("form", { class: "item editar", "data-id": l.id },
    h("div", { class: "nome" }, "Editar livro"),
    h("div", { class: "linha" }, campo("Título", h("input", { name: "titulo", value: l.titulo, maxlength: 200, required: true }))),
    h("div", { class: "linha" }, campo("Autor", h("input", { name: "autor", value: l.autor || "", maxlength: 200 })),
      campo("Total de páginas", h("input", { name: "paginas", type: "number", min: 1, max: 10000, inputmode: "numeric", value: l.paginas || "", required: true }))),
    h("div", { class: "linha" },
      h("button", { class: "btn" }, "Salvar"),
      h("button", { type: "button", class: "btn sec", onclick: () => { fecharEdicao(); renderizar(); } }, "Cancelar")));
  f.addEventListener("submit", (e) => salvarDados(e, l.id));
  S.formAtual = f;
  return f;
}
// O servidor trabalha em lotes quando há muitos registros ligados ao título: repete até terminar.
async function emLotes(pedir) {
  for (let i = 0; i < 100; i++) if (!(await pedir()).restantes) return;
  throw new Error("Ainda há registros para atualizar. Tente de novo.");
}
async function salvarDados(ev, id) {
  ev.preventDefault();
  const v = new FormData(ev.target), titulo = String(v.get("titulo")).trim(), autor = String(v.get("autor")).trim(), paginas = Math.round(Number(v.get("paginas")));
  if (!titulo || !(paginas > 0)) return mostrarErro("Informe o título e o total de páginas.");
  const bt = ev.target.querySelectorAll("button"); bt.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    await emLotes(() => chamar("/api/livro", { id, titulo, autor, paginas }, "PATCH"));
    D.livros = D.livros.map((x) => (x.id === id ? { ...x, titulo, autor, paginas } : x));
    S.recarregar = true; if (S.editLivro === id) fecharEdicao();
    anunciar(`Livro atualizado: ${titulo}.`);
  } catch (e) { bt.forEach((b) => (b.disabled = false)); if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}
async function excluirLivro(l, btn) {
  btn.disabled = true;
  tiraPendente(l.id);
  inicioGravacao();
  try {
    await emLotes(() => chamar("/api/livro?id=" + l.id, null, "DELETE"));
    D.livros = D.livros.filter((x) => x.id !== l.id); S.recarregar = true; fecharEdicao();
    anunciar(`Livro excluído: ${l.titulo}.`);
  } catch (e) { btn.disabled = false; if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}

function itemLivro(l, ctx) {
  if (S.editLivro === l.id) return S.editDados ? formDados(l) : formMeta(l);
  const lidas = Math.min(l.paginas, lidasDoLivro(l)), pct = l.paginas ? Math.round((lidas / l.paginas) * 100) : 0;
  const meta = D.metas.livros[l.id] || null;
  let nivel = l.status === "Lido" ? "m-ok" : "m-prog", extra = [];
  if (l.status !== "Lido" && meta) {
    const ss = D.sessoes.filter((s) => s.livro === l.id);
    const base = Math.min(l.paginas, ss.filter((s) => String(s.data).slice(0, 10) < meta.inicio).reduce((a, s) => a + s.paginas, 0));
    const hojeLivro = ss.filter((s) => String(s.data).slice(0, 10) === D.hoje).reduce((a, s) => a + s.paginas, 0);
    const p = plano(meta.inicio, meta.fim, Math.max(1, l.paginas - base), Math.max(0, lidas - base), D.hoje, hojeLivro);
    const est = estadoPlano(p);
    nivel = { ok: "m-ok", media: "m-warn", ruim: "m-bad" }[est.nivel];
    extra.push(h("div", { class: "meta" }, `🎯 Terminar até ${fmt(meta.fim)}` + (p.futuro ? ` · começa em ${fmt(meta.inicio)}` : p.passou ? " · prazo encerrado" : ` · ${plural(p.diasRest, "dia restante", "dias restantes")}`)));
    extra.push(h("div", { class: "meta" }, h("span", { class: "estado " + est.nivel }, est.texto)));
    { const rv = ritmoVisual(p); if (rv) extra.push(rv); }
    if (meta.paginasDia && p.falta > 0) {
      const n = Math.ceil(p.falta / meta.paginasDia);
      extra.push(h("div", { class: "meta" }, `📅 A ${pag(meta.paginasDia)}/dia, termina por volta de ${fmt(somaDias(D.hoje, n))} (≈ ${plural(n, "dia", "dias")})`));
    }
    if (p.ritmoAtual > 0 && p.falta > 0 && !p.passou && !p.futuro) {
      const fimPrev = somaDias(D.hoje, Math.ceil(p.falta / p.ritmoAtual)), dif = dias(meta.fim, fimPrev);
      extra.push(h("div", { class: "meta" }, `No seu ritmo, termina por volta de ${fmt(fimPrev)}` + (dif > 0 ? ` (${plural(dif, "dia", "dias")} depois do prazo)` : " (dentro do prazo)")));
    }
  } else if (l.status === "Lendo" && ctx.ritmo > 0 && l.paginas > lidas) {
    const falta = l.paginas - lidas;
    const ns = [...new Set([ctx.ritmoAtivo, ctx.ritmo].filter((x) => x > 0).map((x) => Math.ceil(falta / x)))].sort((a, b) => a - b);
    extra.push(h("div", { class: "meta" }, ns.length > 1 ? `Termina entre ${fmt(somaDias(D.hoje, ns[0]))} e ${fmt(somaDias(D.hoje, ns[1]))} (pelo ritmo recente)` : `Termina por volta de ${fmt(somaDias(D.hoje, ns[0]))} (pelo ritmo recente)`));
  }
  const sel = h("select", { "aria-label": "Status de " + l.titulo, onchange: (e) => mudarStatus(l.id, e.target.value) }, STATUS.map((s) => h("option", { selected: s === l.status ? "" : false }, s)));
  const hue = [...l.titulo].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  const ini = l.titulo.split(/\s+/).filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || l.titulo.slice(0, 1).toUpperCase();
  const temCapa = !!l.capa;
  const arte = temCapa
    ? h("img", { class: "capa capa-img", src: capaSrc(l), alt: "", loading: "lazy", decoding: "async" })
    : h("div", { class: "capa", style: `background:hsl(${hue} 45% 36%)`, "aria-hidden": "true" }, h("span", {}, ini), l.status === "Lido" ? h("small", {}, "✓") : l.status === "Lendo" ? h("small", {}, "▶") : null);
  const ampliar = (e) => {
    const btn = e.currentTarget.closest(".capa-btn"); if (!btn) return;
    const aberta = btn.classList.toggle("aberta");
    btn.setAttribute("aria-expanded", aberta ? "true" : "false");
  };
  const trocar = (e) => {
    e.stopPropagation();
    escolherCapa(l, e.currentTarget.closest(".capa-btn") || e.currentTarget);
  };
  const capa = h("button", { type: "button", class: "capa-btn" + (temCapa ? " com-foto" : ""), "aria-label": temCapa ? "Mostrar capa ampliada de " + l.titulo : "Adicionar capa de " + l.titulo, "aria-expanded": "false", onclick: temCapa ? ampliar : trocar }, arte,
    temCapa
      ? h("span", { class: "capa-cam", role: "button", tabindex: "0", "aria-label": "Trocar a foto da capa de " + l.titulo, title: "Trocar foto", onclick: trocar, onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); trocar(e); } } }, "📷")
      : h("span", { class: "capa-cam", "aria-hidden": "true" }, "📷"));
  return h("div", { class: "item col " + nivel, "data-lid": l.id },
    h("div", { class: "livro-cab" }, capa,
      h("div", { class: "livro-info" },
        h("div", { class: "topo" }, h("div", { class: "nome" }, l.titulo), sel),
        l.autor ? h("div", { class: "meta" }, l.autor) : null)),
    regua(pct),
    h("div", { class: "prog-linha" }, h("span", { class: "meta" }, `${lidas} de ${l.paginas} páginas`), h("b", { class: "pct-chip" + (pct >= 100 ? " ok" : "") }, pct + "%")),
    extra.length ? h("div", { class: "meta-livro" }, extra) : null,
    h("div", { class: "acoes-livro" },
      l.status !== "Lido" ? h("button", { class: "btn sec peq", "aria-label": "Retomar o registro de " + l.titulo, onclick: () => retomarLeitura(l.id) }, "Retomar") : null,
      h("a", { class: "btn sec peq", href: "/tempo?cat=Leitura&livro=" + encodeURIComponent(l.titulo) + "#hoje", "aria-label": "Registrar tempo de leitura de " + l.titulo }, "Registrar tempo"),
      l.status !== "Lido" ? h("button", { class: "btn sec peq", "aria-label": (meta ? "Editar meta de " : "Definir meta de ") + l.titulo, onclick: () => { fecharEdicao(); S.editLivro = l.id; renderizar(); } }, meta ? "Editar meta" : "Definir meta") : null,
      l.capa ? h("button", { class: "btn sec peq", "aria-label": "Remover capa de " + l.titulo, onclick: (e) => confirmar(e.currentTarget, () => gravaCapa(l, null)) }, "Remover capa") : null,
      h("button", { class: "btn sec peq", "aria-label": "Editar livro " + l.titulo, onclick: () => { fecharEdicao(); S.editLivro = l.id; S.editDados = true; renderizar(); } }, "Editar"),
      h("button", { class: "btn perigo peq", "aria-label": "Excluir livro " + l.titulo, onclick: (e) => { const b = e.currentTarget; confirmar(b, () => excluirLivro(l, b), "Excluir mesmo?"); } }, "Excluir")));
}

export function telaLivros() {
  const ordem = { Lendo: 0, "Quero ler": 1, Lido: 2 };
  const contagem = (s) => D.livros.filter((l) => s === "Todos" || l.status === s).length;
  const pd = paginasPorDia();
  const v14 = Array.from({ length: 14 }, (_, i) => pd[somaDias(D.hoje, i - 13)] || 0), soma = v14.reduce((a, x) => a + x, 0), ativos = v14.filter((x) => x > 0);
  const ctx = { ritmo: soma / 14, ritmoAtivo: ativos.length ? soma / ativos.length : 0 };
  $("resumo").textContent = `${contagem("Lendo")} lendo · ${contagem("Quero ler")} para ler · ${contagem("Lido")} lidos`;
  const filtros = ["Todos", ...STATUS];
  const lista = [...D.livros].filter((l) => S.statusFiltro === "Todos" || l.status === S.statusFiltro || l.id === S.editLivro)
    .sort((a, b) => (ordem[a.status] ?? 9) - (ordem[b.status] ?? 9) || a.titulo.localeCompare(b.titulo, "pt-BR"));
  return [
    h("div", { class: "filtro" }, "Status"),
    h("div", { class: "chips", role: "group", "aria-label": "Status" }, filtros.map((s) => h("button", { class: "chip", "aria-pressed": String(s === S.statusFiltro), onclick: () => { S.statusFiltro = s; try { localStorage.setItem("leitura_filtro_status", s); history.replaceState(null, "", "#" + S.aba + (s !== "Todos" ? "?status=" + encodeURIComponent(s) : "")); } catch {} renderizar(); } }, `${s} (${contagem(s)})`))),
    ...(lista.length ? lista.map((l) => itemLivro(l, ctx)) : [h("p", { class: "vazio" }, D.livros.length ? "Nenhum livro com esse status." : "Sua estante está vazia. Adicione um livro abaixo.")]),
    detalhes("novoLivro", "Adicionar livro", [formNovoLivro()], !D.livros.length),
  ];
}
function formNovoLivro() {
  if (!S.formLivro) {
    S.formLivro = h("form", { class: "novo", onsubmit: addLivro },
      h("input", { name: "titulo", placeholder: "Título", "aria-label": "Título", required: true, maxlength: 200, style: "flex:1 1 220px" }),
      h("input", { name: "autor", placeholder: "Autor", "aria-label": "Autor", maxlength: 200, style: "flex:1 1 160px" }),
      h("input", { name: "paginas", type: "number", min: 1, max: 10000, inputmode: "numeric", placeholder: "Total de páginas", "aria-label": "Total de páginas", required: true, style: "flex:1 1 120px" }),
      h("label", { class: "capa-novo" }, h("span", { class: "capa-prev", "aria-hidden": "true" }, "📷"), h("span", { class: "capa-txt" }, "Capa (opcional)"),
        h("input", { name: "capa", type: "file", accept: "image/*", style: "display:none", onchange: (e) => {
          const f = e.target.files && e.target.files[0], lab = e.target.closest("label");
          lab.querySelector(".capa-txt").textContent = f ? f.name : "Capa (opcional)";
          const pv = lab.querySelector(".capa-prev"); pv.textContent = f ? "✓" : "📷";
        } })),
      h("button", { class: "btn" }, "Adicionar à estante"));
  }
  return S.formLivro;
}
async function addLivro(ev) {
  ev.preventDefault();
  const f = ev.target.elements, titulo = f.titulo.value.trim(), paginas = Math.round(Number(f.paginas.value));
  if (!titulo || !(paginas > 0)) return mostrarErro("Informe o título e o total de páginas.");
  const btn = ev.target.querySelector("button"); btn.disabled = true;
  inicioGravacao();
  try {
    const arq = f.capa && f.capa.files && f.capa.files[0];
    const corpoLivro = { titulo, autor: f.autor.value.trim(), paginas };
    if (arq) corpoLivro.imagem = await reduzImagem(arq);
    const r = await chamar("/api/livro", corpoLivro, "POST");
    ev.target.reset(); S.recarregar = true;
    const lab = ev.target.querySelector(".capa-novo"); if (lab) { lab.querySelector(".capa-txt").textContent = "Capa (opcional)"; lab.querySelector(".capa-prev").textContent = "📷"; }
    if (r.capaErro) mostrarErro(new Error("Livro adicionado, mas a capa não foi enviada: " + r.capaErro));
  } catch (e) { if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { btn.disabled = false; fimGravacao(); }
}
