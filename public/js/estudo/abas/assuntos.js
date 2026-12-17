// Aba Assuntos: lista por matéria, edição e cadastro.
import { apagarAssunto, avaliarRevisao, contarItem, duplicarAssunto, estaRevisando, mudarAssunto, novoAssunto } from "../acoes.js";
import { COR_STATUS, STATUS } from "../config.js";
import { corMateria, estadoPrazo, estadoRev } from "../dados.js";
import { D, IDX, S, renderizar } from "../estado.js";
import { alternaAval, campo, fmtIv, painelNota, regua, tag } from "../ui.js";
import { campoDataLimpavel, confirmar, detalhes, h } from "../../lib/dom.js";
import { campoBusca, normaliza } from "../../lib/busca-tarefa.js";
import { mostrarErro } from "../../lib/erro.js";
import { hm, plural } from "../../lib/formato.js";

export function telaAssuntos() {
  const cont = { Todos: D.assuntos.length }; for (const s of STATUS) cont[s] = D.assuntos.filter((a) => a.status === s).length;
  const termo = normaliza(S.buscarAssunto);
  const busca = campoBusca({ valor: S.buscarAssunto, placeholder: "Buscar por título ou matéria…", onInput: (v) => { S.buscarAssunto = v; renderizar(); } });
  const filtros = h("div", {}, busca, h("div", { class: "filtro" }, "Status"), h("div", { class: "chips", role: "group", "aria-label": "Filtrar por status" }, ["Todos", ...STATUS].map((s) => h("button", { type: "button", class: "chip", "aria-pressed": String(S.filtro === s), onclick: () => { S.filtro = s; try { localStorage.setItem("estudo_filtro_status", s); history.replaceState(null, "", "#" + S.aba + (s !== "Todos" ? "?filtro=" + encodeURIComponent(s) : "")); } catch {} renderizar(); } }, `${s} · ${cont[s]}`))));
  const grupos = {};
  for (const a of D.assuntos) (grupos[a.materia || ""] ||= []).push(a);
  const chaves = Object.keys(grupos).sort((x, y) => (x === "" ? 1 : y === "" ? -1 : x.localeCompare(y, "pt-BR")));
  const blocos = chaves.map((m) => {
    const todos = grupos[m], vis = todos.filter((a) => (S.filtro === "Todos" || a.status === S.filtro) && (!termo || normaliza(a.titulo).includes(termo) || normaliza(a.materia).includes(termo)));
    if (!vis.length) return null;
    const dom = todos.filter((a) => a.status === "Dominado").length, min = todos.reduce((s, a) => s + (IDX.assunto[a.id] || 0), 0);
    return h("section", { class: "materia" },
      h("div", { class: "mat-cab" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${corMateria(m)}` }), m || "Sem matéria"),
        h("span", { class: "mut" }, `${plural(todos.length, "assunto", "assuntos")} · ${hm(min)}`), h("span", { class: "pill " + (dom === todos.length ? "ok" : "none") }, `${Math.round((dom / todos.length) * 100)}% dominado`)),
      h("div", { class: "barra-estados", role: "img", "aria-label": STATUS.map((s) => `${s}: ${todos.filter((a) => a.status === s).length}`).join(", ") },
        STATUS.map((s) => { const n = todos.filter((a) => a.status === s).length; return n ? h("i", { style: `flex:${n};background:${COR_STATUS[s]}`, title: `${s}: ${n}` }) : null; })),
      vis.sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR")).map(cartaoAssunto));
  }).filter(Boolean);
  return [detalhes("novoAssunto", "Adicionar assunto", [formNovoAssunto()], !D.assuntos.length), D.assuntos.length ? filtros : null,
    blocos.length ? blocos : (D.assuntos.length ? h("p", { class: "vazio" }, "Nenhum assunto com esse status.") : null)];
}
function cartaoAssunto(a) {
  if (S.editId === a.id) return formEditarAssunto(a);
  const min = IDX.assunto[a.id] || 0, rev = estadoRev(a), pz = estadoPrazo(a);
  const btnRev = a.status === "Dominado" ? null
    : !a.prox ? h("button", { class: "btn sec peq", onclick: () => mudarAssunto(a.id, { acao: "agendar" }) }, "Agendar revisão")
    : h("button", { class: "btn peq" + (a.prox <= D.hoje ? "" : " sec"), disabled: estaRevisando(a.id), "aria-expanded": String(S.avalId === a.id), onclick: () => alternaAval(a.id) }, estaRevisando(a.id) ? "Salvando…" : "Revisei");
  const extras = [a.revs ? tag("neu", `🔁 ${plural(a.revs, "revisão", "revisões")}`) : null, rev ? tag(rev[0], rev[1]) : null, pz ? tag(pz[0], pz[1]) : null,
    a.status !== "Dominado" && a.prox && a.intervalo ? tag("neu", `⏳ intervalo ${fmtIv(a.intervalo)}`, "Intervalo atual entre revisões") : null,
    a.facil && a.facil < 1.8 ? tag("warn", "⚠️ difícil", "Você tem errado ou achado difícil; as revisões ficam mais frequentes") : null].filter(Boolean);
  const alertaLinhas = [rev && rev[0] === "pend" ? tag("pend", "⏰ Revisão atrasada") : null, pz && pz[0] === "pend" ? tag("pend", "🎯 Prazo vencido") : null].filter(Boolean);
  return h("div", { class: "item col" + (rev && rev[0] === "pend" ? " atraso" : ""), "data-asid": a.id },
    h("div", { class: "topo" }, h("div", { class: "nome" }, a.titulo),
      h("select", { "aria-label": "Status de " + a.titulo, onchange: (e) => mudarAssunto(a.id, { status: e.target.value }) }, STATUS.map((s) => h("option", { value: s, selected: s === a.status ? "" : false }, s)))),
    a.meta ? h("div", { class: "prog" }, regua((min / a.meta) * 100, "var(--primary)"), h("span", { class: "meta" }, `${hm(min)} de ${hm(a.meta)}`)) : h("div", { class: "meta" }, min ? `${hm(min)} estudados` : "Ainda sem sessões"),
    a.metaItens ? h("div", { class: "prog" }, regua(((a.feitos || 0) / a.metaItens) * 100, "var(--ok)"), h("span", { class: "meta" }, `${a.feitos || 0} de ${a.metaItens} ${a.unidade || "itens"}`)) : null,
    alertaLinhas.length ? h("div", { class: "tags" }, alertaLinhas) : null,
    extras.length ? h("details", { class: "recolhivel" }, h("summary", {}, "Revisões e prazos"), h("div", { class: "tags" }, extras)) : null,
    h("div", { class: "acoes-linha" },
      a.metaItens ? [h("button", { class: "btn sec peq", "aria-label": "Menos um " + (a.unidade || "item"), disabled: (a.feitos || 0) <= 0 ? "" : false, onclick: () => contarItem(a, -1) }, "−1"),
        h("button", { class: "btn peq", "aria-label": "Mais um " + (a.unidade || "item"), onclick: () => contarItem(a, 1) }, "+1")] : null, btnRev,
      h("button", { class: "btn sec peq", onclick: () => { S.editId = a.id; renderizar(); } }, "Editar"),
      h("button", { class: "btn sec peq", "aria-label": "Duplicar " + a.titulo, onclick: () => duplicarAssunto(a) }, "Duplicar"),
      h("button", { class: "btn sec peq", onclick: (e) => confirmar(e.currentTarget, () => apagarAssunto(a.id)) }, "Apagar")),
    S.avalId === a.id ? painelNota(a, (n, m) => avaliarRevisao(a, n, m), true) : null);
}
function formNovoAssunto() {
  const mats = [...new Set(D.assuntos.map((a) => a.materia).filter(Boolean))].sort((x, y) => x.localeCompare(y, "pt-BR"));
  return h("form", { class: "novo form-a", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target, titulo = f.titulo.value.trim();
    if (!titulo) return mostrarErro("Informe o nome do assunto.");
    const bt = f.querySelector("button"); bt.disabled = true;
    if (await novoAssunto({ titulo, materia: f.materia.value.trim(), meta: f.meta.value, prazo: f.prazo.value, ...(f.metaItens.value ? { metaItens: f.metaItens.value, unidade: f.unidade.value.trim() } : {}) })) f.reset(); else bt.disabled = false;
  } },
    h("input", { name: "titulo", placeholder: "Assunto (ex.: Funções do 2º grau)", "aria-label": "Assunto", maxlength: 200, required: true }),
    h("input", { name: "materia", placeholder: "Matéria (ex.: Matemática)", "aria-label": "Matéria", list: "lista-mat", maxlength: 60 }),
    h("datalist", { id: "lista-mat" }, mats.map((m) => h("option", { value: m }))),
    campo("Meta de tempo (min)", h("input", { name: "meta", type: "number", min: 1, inputmode: "numeric", placeholder: "opcional" })),
    campo("Meta de itens (ex.: 30)", h("input", { name: "metaItens", type: "number", min: 1, inputmode: "numeric", placeholder: "opcional" })),
    campo("Nome do item (ex.: fichamentos)", h("input", { name: "unidade", maxlength: 30, placeholder: "itens" })),
    campo("Prazo", campoDataLimpavel({ name: "prazo", min: D.hoje })),
    h("button", { class: "btn" }, "Adicionar"));
}
function formEditarAssunto(a) {
  return h("form", { class: "item editar form-a", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target;
    if (!f.titulo.value.trim()) return mostrarErro("Informe o nome do assunto.");
    f.querySelectorAll("button").forEach((b) => (b.disabled = true));
    const campos = { titulo: f.titulo.value, materia: f.materia.value, meta: f.meta.value, prazo: f.prazo.value, prox: f.prox.value };
    // as colunas de contagem são opcionais no Notion: só vão ao servidor quando mudam
    if (f.metaItens.value !== String(a.metaItens ?? "")) campos.metaItens = f.metaItens.value;
    if (f.unidade.value.trim() !== (a.unidade || "")) campos.unidade = f.unidade.value;
    if (f.feitos.value !== "" && Number(f.feitos.value) !== (a.feitos || 0)) campos.feitos = f.feitos.value;
    if (await mudarAssunto(a.id, campos)) S.editId = null;
    else f.querySelectorAll("button").forEach((b) => (b.disabled = false));
    renderizar();
  } },
    campo("Assunto", h("input", { name: "titulo", value: a.titulo, maxlength: 200, required: true })),
    campo("Matéria", h("input", { name: "materia", value: a.materia, maxlength: 60, list: "lista-mat" })),
    campo("Meta de tempo (min)", h("input", { name: "meta", type: "number", min: 1, inputmode: "numeric", value: a.meta ?? "" })),
    campo("Meta de itens", h("input", { name: "metaItens", type: "number", min: 1, inputmode: "numeric", value: a.metaItens ?? "" })),
    campo("Nome do item", h("input", { name: "unidade", maxlength: 30, value: a.unidade || "", placeholder: "itens" })),
    campo("Itens feitos", h("input", { name: "feitos", type: "number", min: 0, inputmode: "numeric", value: a.feitos || 0 })),
    campo("Prazo", campoDataLimpavel({ name: "prazo", value: a.prazo || "" })),
    campo("Próxima revisão", campoDataLimpavel({ name: "prox", value: a.prox || "" })),
    h("div", { class: "acoes-linha" }, h("button", { class: "btn" }, "Salvar"), h("button", { type: "button", class: "btn sec", onclick: () => { S.editId = null; renderizar(); } }, "Cancelar")));
}
