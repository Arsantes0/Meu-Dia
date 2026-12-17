// Aba Estudar: meta do dia, cronômetro, últimos 7 dias e registro manual.
import { ajustarMetaDia, apagarSessao, editarSessao, registrarSessao } from "../acoes.js";
import { AREAS, DSEM, TIPOS } from "../config.js";
import { cronometro } from "../cronometro.js";
import { assuntoPor, areaDoAssunto, corMateria, dia10, nomeDia, sequencia } from "../dados.js";
import { D, IDX, S, irAba, renderizar } from "../estado.js";
import { NOTAS, nomeNota } from "../revisao.js";
import { anel, opcoesAssunto, regua } from "../ui.js";
import { fmt, somaDias } from "../../lib/datas.js";
import { $, confirmar, detalhes, h } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { hm, plural } from "../../lib/formato.js";

export function telaEstudar() {
  const feitos = IDX.dia[D.hoje] || 0, pct = Math.round((feitos / S.metaDia) * 100), seq = sequencia(), ok = feitos >= S.metaDia;
  const painel = h("div", { class: "painel" },
    h("div", { class: "hoje-box" }, anel(pct, ok),
      h("div", { class: "hoje-txt" }, h("b", { class: "grande" }, hm(feitos), h("small", {}, ` de ${hm(S.metaDia)} hoje`)),
        h("span", { class: "pill cnt " + (seq ? "ok" : "none") }, seq ? `🔥 ${plural(seq, "dia seguido", "dias seguidos")}` : "Nova sequência começa hoje"))),
    h("div", { class: "linha-info mut" }, ok ? `✅ Meta de hoje batida${feitos > S.metaDia ? ` · +${hm(feitos - S.metaDia)}` : ""}` : `Faltam ${hm(S.metaDia - feitos)} para a meta`));
  return [painel, painelMetaRapida(), filtroAreas(), painelAreas(), avisoProx(), cronometro(), ...semana(), ...(porMateria() || []),
    detalhes("manual", "Registrar manualmente", [formManual()]),
    detalhes("recentes", "Sessões recentes", listaSessoes())];
}
// Ajuste rápido da meta do dia (mesma configuração sincronizada que a página Tempo lê).
function painelMetaRapida() {
  return h("div", { class: "painel", style: "padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap" },
    h("span", { class: "mut" }, "Meta de hoje:"),
    h("b", { class: "grande" }, hm(S.metaDia)),
    h("span", { style: "display:flex;gap:6px" },
      h("button", { class: "btn sec peq", onclick: () => ajustarMetaDia(-15) }, "−15 min"),
      h("button", { class: "btn sec peq", onclick: () => ajustarMetaDia(15) }, "+15 min")));
}
// V120: controle de área (Geral/Inglês/Mestrado/Todas) — afeta o resumo por área e as Análises.
function filtroAreas() {
  return h("div", { class: "chips mini", role: "group", "aria-label": "Área do estudo" },
    AREAS.map(([v, n]) => h("button", { type: "button", class: "chip", "aria-pressed": String(S.areaSel === v), onclick: () => { S.areaSel = v; try { localStorage.setItem("estudo_area", v); } catch {} renderizar(); } }, n)));
}
function painelAreas() {
  const amap = Object.fromEntries(D.assuntos.map((a) => [a.id, a]));
  const hojeMin = {}, semMin = {};
  const dSemIni = somaDias(D.hoje, -6);
  for (const s of D.sessoes) {
    const ar = areaDoAssunto(amap[s.assunto] || null);
    if (dia10(s) === D.hoje) hojeMin[ar] = (hojeMin[ar] || 0) + s.minutos;
    if (dia10(s) >= dSemIni) semMin[ar] = (semMin[ar] || 0) + s.minutos;
  }
  const linhas = [["Geral", hojeMin["Geral"] || 0, semMin["Geral"] || 0], ["Inglês", hojeMin["Inglês"] || 0, semMin["Inglês"] || 0], ["Mestrado", hojeMin["Mestrado"] || 0, semMin["Mestrado"] || 0]];
  const mx = Math.max(1, ...linhas.map((x) => x[1]));
  const ativa = S.areaSel !== "Todas" ? S.areaSel : null;
  return h("div", { class: "painel" },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "📚 Por área (hoje · últimos 7 dias)")),
    linhas.map(([nome, hj, sem]) => h("div", { class: "prazo-lin" + (ativa && ativa !== nome ? " mut" : "") },
      h("div", { class: "topo" }, h("span", { class: "mat-n" }, nome), h("span", { class: "mut" }, `${hm(hj)} hoje · ${hm(sem)} em 7d`)),
      regua(hj > 0 ? Math.min(100, (hj / mx) * 100) : 0, hj > 0 ? "var(--ok)" : "var(--field)"))),
    !linhas.some((x) => x[1] > 0) ? h("p", { class: "vazio" }, "Sem sessões registradas hoje ainda.") : null);
}
// Banner comemorativo quando a meta diária foi cruzada hoje.
function metaBanner() {
  if (!S.avisoMetaBatida) return null;
  return h("div", { class: "painel", style: "border-left:4px solid var(--warn,#e6a23c);padding:10px 12px" },
    h("div", { class: "tit" }, "🎉 Meta batida hoje!"),
    h("div", { class: "mut" }, "Você cruzou sua meta diária de estudo. Bom trabalho."),
    h("button", { class: "btn sec peq", onclick: () => { S.avisoMetaBatida = false; renderizar(); } }, "Obrigado 💚"));
}
// Banner com a próxima revisão recém-agendada (aparece logo após um registro).
function avisoProx() {
  const p = S.proxAviso;
  if (!p) return null;
  return h("div", { class: "painel", style: "border-left:4px solid var(--primary);padding:10px 12px" },
    h("div", { class: "tit" }, `🔁 Próxima revisão de ${p.titulo}`),
    h("div", { class: "mut" }, `agendada para ${fmt(p.prox)}${p.intervalo ? ` · intervalo atual: ${Math.round(p.intervalo)} dias` : ""}`),
    h("div", { style: "display:flex;gap:8px;margin-top:8px" },
      h("button", { class: "btn sec peq", onclick: () => irAba("plano") }, "Ver no Plano"),
      h("button", { class: "btn sec peq", onclick: () => { S.proxAviso = null; renderizar(); } }, "Fechar")));
}
function semana() {
  const dd = Array.from({ length: 7 }, (_, i) => somaDias(D.hoje, i - 6)), max = Math.max(S.metaDia, ...dd.map((d) => IDX.dia[d] || 0), 1);
  const total = dd.reduce((s, d) => s + (IDX.dia[d] || 0), 0), bateu = dd.filter((d) => (IDX.dia[d] || 0) >= S.metaDia).length;
  return [h("h2", {}, "Últimos 7 dias", h("small", {}, `${hm(total)} · ${bateu}/7 com meta`)), h("div", { class: "painel" },
    h("div", { class: "sem-area", role: "img", "aria-label": "Minutos estudados por dia" },
      dd.map((d) => { const v = IDX.dia[d] || 0; return h("div", { class: "sem-col" }, h("i", { class: v >= S.metaDia ? "bateu" : "", style: `height:${v ? Math.max(3, (v / max) * 100) : 0}%` })); }),
      h("div", { class: "sem-meta", style: `bottom:${(S.metaDia / max) * 100}%`, title: "Meta diária" })),
    h("div", { class: "sem-rot" }, dd.map((d) => h("div", { class: d === D.hoje ? "hoje" : "" }, h("b", {}, IDX.dia[d] ? hm(IDX.dia[d]).replace(" min", "m") : "–"), h("span", {}, DSEM[new Date(d + "T12:00:00").getDay()])))))];
}
function porMateria() {
  const ini = somaDias(D.hoje, -6), m = {};
  for (const s of D.sessoes) { if (s.data < ini || s.data > D.hoje) continue; const a = assuntoPor(s.assunto); if (!a) continue; const k = a.materia || "Sem matéria"; m[k] = (m[k] || 0) + s.minutos; }
  const lista = Object.entries(m).sort((x, y) => y[1] - x[1]);
  if (!lista.length) return null;
  const mx = lista[0][1];
  return [h("h2", {}, "Por matéria", h("small", {}, "7 dias")), h("div", { class: "painel" },
    lista.map(([k, v]) => h("div", { class: "mat-lin" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${corMateria(k === "Sem matéria" ? "" : k)}` }), k), regua((v / mx) * 100, corMateria(k === "Sem matéria" ? "" : k)), h("b", { class: "mat-v" }, hm(v)))))];
}
function formManual() {
  const sel = h("select", { name: "assunto", "aria-label": "Assunto", required: true }, h("option", { value: "" }, "Escolha o assunto"), opcoesAssunto(""));
  return h("form", { class: "novo", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target, minutos = Number(f.minutos.value);
    if (!f.assunto.value) return mostrarErro("Escolha o assunto.");
    if (!(minutos >= 1 && minutos <= 1440)) return mostrarErro("Informe os minutos (1 a 1440).");
    const bt = f.querySelector("button");
    const nota = Number(f.nota.value) || 0;
    if (f.tipo.value === "Revisão" && !nota) return mostrarErro("Avalie como foi a revisão.");
    bt.disabled = true;
    if (await registrarSessao(f.assunto.value, minutos, f.data.value || D.hoje, f.tipo.value, f.tipo.value === "Revisão" ? nota : 0)) f.minutos.value = ""; else bt.disabled = false;
  } }, sel,
    h("input", { name: "minutos", type: "number", min: 1, max: 1440, inputmode: "numeric", placeholder: "Minutos", "aria-label": "Minutos" }),
    h("input", { name: "data", type: "date", value: D.hoje, max: D.hoje, "aria-label": "Data" }),
    h("select", { name: "tipo", "aria-label": "Tipo", onchange: (e) => { e.target.form.nota.hidden = e.target.value !== "Revisão"; } }, TIPOS.map((t) => h("option", { value: t }, t))),
    h("select", { name: "nota", "aria-label": "Como foi a revisão", hidden: "" }, h("option", { value: "" }, "Como foi a revisão?"), NOTAS.map(([n, ic, nome]) => h("option", { value: n }, `${ic} ${nome}`))),
    h("button", { class: "btn" }, "Registrar"));
}
let editando = null, formSessao = null, todas = false; // o formulário é reaproveitado entre redesenhos
function fecharEdicaoSessao() { editando = null; formSessao = null; renderizar(); }
function formEditarSessao(s, titulo) {
  if (formSessao && editando === s.id) return formSessao;
  const data = h("input", { type: "date", value: s.data, max: D.hoje, required: true, "aria-label": "Data" });
  const min = h("input", { type: "number", value: String(s.minutos), min: s.tipo === "Revisão" ? 0 : 1, max: 1440, inputmode: "numeric", required: true, "aria-label": "Minutos" });
  const nota = s.tipo === "Revisão" ? h("select", { "aria-label": "Nota da revisão" }, NOTAS.map(([n, ic, nome]) => h("option", { value: n, selected: n === s.nota ? "" : false }, `${ic} ${nome}`))) : null;
  formSessao = h("form", { class: "item editar form-a", onsubmit: (e) => {
    e.preventDefault();
    const campos = { data: data.value, minutos: Number(min.value), ...(nota ? { nota: Number(nota.value) } : {}) };
    fecharEdicaoSessao(); editarSessao(s.id, campos);
  } }, h("div", { class: "nome" }, titulo), data, min, nota,
    h("button", { class: "btn peq" }, "Salvar"),
    h("button", { type: "button", class: "btn sec peq", onclick: fecharEdicaoSessao }, "Cancelar"));
  return formSessao;
}
function listaSessoes() {
  const ordem = [...D.sessoes].sort((a, b) => String(b.data).localeCompare(String(a.data)));
  const ss = todas ? ordem : ordem.slice(0, 12);
  if (!ss.length) return [h("p", { class: "vazio" }, "Nenhuma sessão ainda.")];
  const itens = ss.map((s) => { const a = assuntoPor(s.assunto);
    if (editando === s.id) return formEditarSessao(s, a ? a.titulo : "Assunto removido");
    return h("div", { class: "item" }, h("i", { class: "faixa", style: `background:${corMateria(a && a.materia)}` }),
      h("div", { class: "corpo" }, h("div", { class: "nome" }, a ? a.titulo : "Assunto removido"), h("div", { class: "meta" }, `${nomeDia(s.data)}${a && a.materia ? " · " + a.materia : ""} · ${s.tipo}${s.nota ? " · " + nomeNota(s.nota) : ""}`)),
      h("b", { class: "sess-min" }, s.minutos ? hm(s.minutos) : "—"),
      String(s.id).startsWith("tmp:") ? null : h("button", { class: "btn sec peq", "aria-label": "Editar sessão", onclick: () => { editando = s.id; formSessao = null; renderizar(); } }, "Editar"),
      String(s.id).startsWith("tmp:") ? null : h("button", { class: "btn sec peq", "aria-label": "Apagar sessão", onclick: (e) => confirmar(e.currentTarget, () => apagarSessao(s.id)) }, "Apagar")); });
  if (ordem.length > 12) itens.push(h("button", { type: "button", class: "btn sec peq", onclick: () => { todas = !todas; renderizar(); } }, todas ? "Mostrar só as recentes" : `Ver todas (${ordem.length})`));
  return itens;
}
