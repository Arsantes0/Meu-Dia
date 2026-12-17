// Aba Metas: dia, mês, ano, últimos 14 dias, resumo da estante e definição das metas.
import { MESES, R } from "../config.js";
import { lidasDoLivro, lidasEntre, paginasPorDia, sequencia, ultimoDiaDoMes } from "../dados.js";
import { D, S, anunciar, renderizar } from "../estado.js";
import { estadoPlano, plano } from "../plano.js";
import { listaSessoes } from "../registros.js";
import { chamar, fimGravacao, inicioGravacao } from "../sync.js";
import { numero, pag, regua, ritmoVisual } from "../ui.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { $, abertos, detalhes, h } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { n1, plural } from "../../lib/formato.js";
import { travaAtiva, textoTrava } from "../../lib/trava-meta.js";

function painelPeriodo(titulo, sub, ini, fim, meta, pd) {
  if (!meta) return h("div", { class: "painel neutro" }, h("div", { class: "topo" }, h("span", { class: "tit" }, titulo)),
    h("div", { class: "linha-info mut" }, "Meta não definida. Use “Definir metas” abaixo."));
  const p = plano(ini, fim, meta, lidasEntre(pd, ini, fim), D.hoje, pd[D.hoje] || 0);
  const est = estadoPlano(p);
  const proj = p.d > 0 && !p.passou ? Math.round((p.lidas / p.d) * p.total) : null;
  return h("div", { class: "painel " + (est.nivel === "ok" ? "" : est.nivel) },
    h("div", { class: "topo" }, h("span", { class: "tit" }, titulo, h("small", {}, sub))),
    h("div", { class: "numeros" },
      numero(p.lidas, "lidas"), numero(p.meta, "meta"),
      numero(p.atrasadas, "a recuperar", p.atrasadas ? "ruim" : "zero"), numero(p.acima, "acima da meta", p.acima ? "bom" : "zero")),
    regua(Math.round((p.lidas / p.meta) * 100), (p.e1 / p.meta) * 100),
    h("div", { class: "linha-info estado " + est.nivel }, est.texto),
    ritmoVisual(p),
    proj != null && p.lidas < p.meta ? h("div", { class: "linha-info mut" }, `Projeção no ritmo atual: ${proj} páginas no período (${proj >= p.meta ? "bate a meta" : `${pag(p.meta - proj)} a menos que a meta`})`) : null);
}

function painelHoje(pd) {
  const feitas = pd[D.hoje] || 0, dia = D.metas.dia, pct = Math.round((feitas / dia) * 100), seq = sequencia(pd);
  return h("div", { class: "painel " + (feitas >= dia ? "" : "neutro") },
    h("div", { class: "hoje-box" },
      h("div", { class: "anel" + (feitas >= dia ? " ok" : ""), style: `--p:${Math.min(100, pct)}`, role: "img", "aria-label": `${pct}% da meta diária` }, h("span", {}, pct + "%")),
      h("div", { class: "hoje-txt" },
        h("b", { class: "grande" }, `${feitas} / ${dia}`, h("small", {}, " páginas hoje")),
        h("span", { class: "chip-d cnt" + (seq ? " ok" : "") }, seq ? `🔥 ${plural(seq, "dia seguido", "dias seguidos")}` : "Nova sequência começa hoje"))),
    h("div", { class: "linha-info mut" }, feitas >= dia ? `✅ Meta diária batida${feitas > dia ? ` · +${feitas - dia}` : ""}` : `Faltam ${pag(dia - feitas)} para a meta diária`));
}

function graficoDias(pd) {
  const lista = Array.from({ length: 14 }, (_, i) => somaDias(D.hoje, i - 13));
  const v = lista.map((x) => pd[x] || 0), max = Math.max(D.metas.dia, ...v), soma = v.reduce((a, x) => a + x, 0);
  const ativos = v.filter((x) => x > 0);
  const GL = { ok: ["✓", "Em dia", "bateu a meta"], atrasada: ["▼", "Abaixo da meta", "meta do dia"], andamento: ["…", "Em andamento", "hoje"] };
  const estado = (dia, n) => (n >= D.metas.dia ? "ok" : dia === D.hoje ? "andamento" : "atrasada");
  const caixa = h("div", { class: "barras", role: "group", "aria-label": "Páginas lidas nos últimos 14 dias" },
    lista.map((x, i) => { const k = estado(x, v[i]);
      return h("div", { class: "coluna", title: `${fmt(x)}: ${pag(v[i])} (meta ${D.metas.dia}) · ${GL[k][1]}` },
        h("div", { class: "topo-barra" }, h("i", { class: v[i] >= D.metas.dia ? "bateu" : "", style: `height:${(v[i] / max) * 100}%` })),
        h("span", {}, x.slice(8)),
        h("span", { class: "gl " + k, "aria-label": GL[k][1] }, GL[k][0])); }));
  const leg = h("div", { class: "leg" }, ["ok", "atrasada", "andamento"].map((k) => h("span", {}, h("b", { class: "gl " + k, "aria-hidden": "true" }, GL[k][0]), `${GL[k][1]} (${GL[k][2]})`)));
  return [h("h2", {}, "Últimos 14 dias"), h("div", { class: "painel" }, caixa, leg,
    h("div", { class: "linha-info mut" }, `Média: ${n1(soma / 14)} págs/dia · ${n1(v.slice(7).reduce((a, x) => a + x, 0) / 7)} nos últimos 7 · ${n1(ativos.length ? soma / ativos.length : 0)} nos dias em que leu. Barra cheia = meta diária batida.`))];
}

function resumoEstante() {
  const concl = D.livros.filter((l) => l.status === "Lido").length, tot = D.livros.reduce((a, l) => a + l.paginas, 0);
  const lidas = D.livros.reduce((a, l) => a + Math.min(l.paginas, lidasDoLivro(l)), 0);
  const pL = D.livros.length ? Math.round((concl / D.livros.length) * 100) : 0, pP = tot ? Math.round((lidas / tot) * 100) : 0;
  const pd = paginasPorDia(), sem = Array.from({ length: 14 }, (_, i) => somaDias(D.hoje, i - 13)).filter((x) => !pd[x]).length;
  const linha = (a, b) => h("div", { class: "meta", style: "display:flex;justify-content:space-between;gap:8px;margin:4px 0" }, h("span", {}, a), h("span", {}, b));
  return [h("h2", {}, "Resumo da leitura"), h("div", { class: "painel neutro" },
    linha("Dias sem leitura (últimos 14, contando hoje)", h("b", {}, sem)),
    h("div", { class: "tira", role: "img", "aria-label": `${14 - sem} de 14 dias com leitura` }, Array.from({ length: 14 }, (_, i) => { const d = somaDias(D.hoje, i - 13); return h("i", { class: pd[d] ? "on" : "", title: `${fmt(d)}: ${pag(pd[d] || 0)}` }); })),
    linha("Livros concluídos", [h("b", {}, concl), ` de ${D.livros.length}`]), regua(pL),
    linha("Páginas da estante", [h("b", {}, lidas), ` de ${tot} (${pP}%)`]), regua(pP))];
}

function historicoMensal(pd) {
  const ano = D.hoje.slice(0, 4), mAtual = Number(D.hoje.slice(5, 7)), meta = D.metas.mes;
  const linhas = [];
  for (let m = mAtual; m >= 1; m--) {
    const ini = `${ano}-${String(m).padStart(2, "0")}-01`, fim = ultimoDiaDoMes(Number(ano), m), lidas = lidasEntre(pd, ini, fim);
    linhas.push(h("div", { class: "mes-linha" + (m === mAtual ? " atual" : "") },
      h("span", {}, MESES[m - 1].slice(0, 3)),
      meta ? h("div", { class: "regua", style: "margin:0" }, h("i", { style: `width:${Math.min(100, (lidas / meta) * 100)}%;background:${lidas >= meta ? "var(--ok)" : "var(--primary)"}` })) : h("span", {}),
      h("span", {}, meta ? `${lidas} / ${meta}${lidas >= meta ? " ✓" : ""}` : `${lidas}`)));
  }
  return linhas;
}

function formDeMetas() {
  if (!S.formMetas) {
    const campoN = (rot, nome, ph) => h("label", {}, rot, h("input", { name: nome, type: "number", min: 1, max: 1000000, inputmode: "numeric", placeholder: ph, oninput: () => { S.formMetas.dataset.sujo = "1"; } }));
    S.formMetas = h("form", { class: "metas", onsubmit: salvarMetas },
      campoN("Meta diária (páginas)", "dia", "ex.: 20"), campoN("Meta do mês (páginas)", "mes", "vazio = sem meta"), campoN("Meta do ano (páginas)", "ano", "vazio = sem meta"),
      h("button", { class: "btn" }, "Salvar metas"));
  }
  if (!S.formMetas.dataset.sujo && !S.formMetas.contains(document.activeElement)) {
    const f = S.formMetas.elements, m = D.metas;
    f.dia.value = m.dia || ""; f.mes.value = m.mes || ""; f.ano.value = m.ano || "";
  }
  return S.formMetas;
}
// ----- Sugestão de meta com base nas últimas 4 semanas -----
// Usa só dias completos (até ontem). Se o histórico ainda é curto, usa desde a primeira leitura (mínimo de 7 dias).
// A sugestão é a média diária +10% (um pequeno desafio), arredondada; mês e ano seguem a mesma conta.
const JAN_SUG = 28, MIN_DIAS_SUG = 7;
function calcSugestao(pd) {
  const datas = Object.keys(pd).filter((d) => pd[d] > 0).sort();
  if (!datas.length) return null;
  const fim = somaDias(D.hoje, -1), ini28 = somaDias(D.hoje, -(JAN_SUG));
  const ini = datas[0] > ini28 ? datas[0] : ini28, nd = dias(ini, fim) + 1;
  if (nd < MIN_DIAS_SUG) return { poucos: true, nd: Math.max(0, nd) };
  const total = lidasEntre(pd, ini, fim), media = total / nd;
  if (!(media > 0)) return null;
  const diasLidos = Object.keys(pd).filter((d) => d >= ini && d <= fim && pd[d] > 0).length;
  const alvo = media * 1.1, dia = Math.max(1, alvo >= 20 ? Math.ceil(alvo / 5) * 5 : Math.ceil(alvo));
  const ano = Number(D.hoje.slice(0, 4)), mes = Number(D.hoje.slice(5, 7));
  const diasMes = Number(ultimoDiaDoMes(ano, mes).slice(8)), diasAno = dias(`${ano}-01-01`, `${ano}-12-31`) + 1;
  const sems = [];
  for (let i = Math.floor(nd / 7) - 1; i >= 0; i--) { const f = somaDias(fim, -7 * i), a = somaDias(f, -6); sems.push(lidasEntre(pd, a, f)); }
  const trava = travaAtiva(total, (D.metas.dia || 0) * nd); // 100–110% da meta atual: não sugere aumento
  return { trava, nd, total, media, diasLidos, dia, mes: Math.round((dia * diasMes) / 10) * 10 || dia * diasMes, ano: Math.round((dia * diasAno) / 10) * 10, sems, diasMes, ini, fim };
}

function aplicarSugestao(sg) {
  const f = formDeMetas().elements;
  f.dia.value = sg.dia; f.mes.value = sg.mes; f.ano.value = sg.ano;
  S.formMetas.dataset.sujo = "1";
  abertos.add("metas");
  renderizar();
  anunciar("Valores sugeridos colocados nos campos. Confira e toque em “Salvar metas”.", 5000);
  setTimeout(() => S.formMetas?.scrollIntoView({ block: "center" }), 60);
}

function blocoSugestao(pd) {
  const sg = calcSugestao(pd);
  if (!sg) return detalhes("sug", "Sugestão de meta (últimas 4 semanas)", [h("div", { class: "painel neutro" }, h("div", { class: "linha-info mut" }, "Ainda não há leituras suficientes para sugerir uma meta. Registre algumas leituras e volte aqui."))]);
  if (sg.poucos) return detalhes("sug", "Sugestão de meta (últimas 4 semanas)", [h("div", { class: "painel neutro" }, h("div", { class: "linha-info mut" }, `Só ${plural(sg.nd, "dia completo", "dias completos")} de histórico — preciso de pelo menos ${MIN_DIAS_SUG} para sugerir uma meta confiável.`))]);
  if (sg.trava) return detalhes("sug", `Sugestão de meta: manter ${D.metas.dia} págs/dia`, [h("div", { class: "painel neutro" },
    h("div", { class: "numeros" }, numero(n1(sg.media), "média por dia"), numero(sg.diasLidos + "/" + sg.nd, "dias com leitura"), numero(sg.total, "páginas no período")),
    h("div", { class: "linha-info" }, textoTrava(sg.trava.pct, sg.nd >= JAN_SUG ? "nas últimas 4 semanas" : `nos últimos ${sg.nd} dias`)))]);
  const igual = D.metas.dia === sg.dia && D.metas.mes === sg.mes && D.metas.ano === sg.ano;
  return detalhes("sug", `Sugestão de meta: ${sg.dia} págs/dia`, [h("div", { class: "painel neutro" },
    h("div", { class: "numeros" }, numero(n1(sg.media), "média por dia"), numero(sg.diasLidos + "/" + sg.nd, "dias com leitura"), numero(sg.total, "páginas no período"), numero(sg.dia, "sugestão/dia", "bom")),
    h("div", { class: "linha-info" }, `Meta sugerida: ${sg.dia} páginas por dia · ${sg.mes} no mês · ${sg.ano} no ano.`),
    sg.sems.length > 1 ? h("div", { class: "linha-info mut" }, `Páginas por semana (da mais antiga à mais recente): ${sg.sems.join(" · ")}.`) : null,
    h("div", { class: "linha-info mut" }, `Base: ${fmt(sg.ini)} a ${fmt(sg.fim)} (${plural(sg.nd, "dia completo", "dias completos")}, sem contar hoje). Sua média, mais 10% de desafio, arredondada. ${sg.nd < JAN_SUG ? "O histórico ainda é menor que 4 semanas, então a sugestão vale desde a primeira leitura. " : ""}Mês e ano = meta diária × dias do período (hoje: ${sg.diasMes} dias neste mês).`),
    igual ? h("div", { class: "linha-info estado ok" }, "✅ Suas metas já estão iguais à sugestão.")
      : h("div", { class: "acoes" }, h("button", { class: "btn sec", type: "button", onclick: () => aplicarSugestao(sg) }, "Usar sugestão nos campos")))]);
}

async function salvarMetas(ev) {
  ev.preventDefault();
  const f = ev.target.elements, corpo = {};
  corpo.dia = Math.round(Number(f.dia.value));
  if (!(corpo.dia >= 1)) return mostrarErro("A meta diária deve ser de pelo menos 1 página.");
  for (const [k, nome] of [["mes", "mensal"], ["ano", "anual"]]) {
    const s = f[k].value.trim();
    corpo[k] = s === "" ? null : Math.round(Number(s));
    if (corpo[k] !== null && !(corpo[k] >= 1)) return mostrarErro(`A meta ${nome} deve ser de pelo menos 1 página (ou deixe vazio).`);
  }
  const btn = ev.target.querySelector("button"); btn.disabled = true;
  inicioGravacao();
  try {
    const r = await chamar(R + "/metas", corpo, "PUT");
    D.metas = r.metas; delete S.formMetas.dataset.sujo; abertos.delete("metas");
    const partes = [`dia: ${r.metas.dia} págs.`];
    if (r.metas.mes) partes.push(`mês: ${r.metas.mes}`);
    if (r.metas.ano) partes.push(`ano: ${r.metas.ano}`);
    anunciar("Metas salvas (" + partes.join(" · ") + ").");
  } catch (e) { if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { btn.disabled = false; fimGravacao(); }
}

export function telaMetas() {
  const pd = paginasPorDia(), hoje = D.hoje, ano = Number(hoje.slice(0, 4)), mes = Number(hoje.slice(5, 7));
  const feitas = pd[hoje] || 0;
  $("resumo").textContent = `${feitas} de ${D.metas.dia} páginas hoje · ${plural(sequencia(pd), "dia seguido", "dias seguidos")}`;
  const iniMes = `${hoje.slice(0, 8)}01`, fimMes = ultimoDiaDoMes(ano, mes);
  return [
    painelHoje(pd),
    h("h2", {}, "Meta do mês"),
    painelPeriodo(MESES[mes - 1][0].toUpperCase() + MESES[mes - 1].slice(1), `dia ${Number(hoje.slice(8))} de ${Number(fimMes.slice(8))}`, iniMes, fimMes, D.metas.mes, pd),
    ...(D.metas.ano ? [
      h("h2", {}, "Meta do ano"),
      painelPeriodo(String(ano), `dia ${dias(`${ano}-01-01`, hoje) + 1} de ${dias(`${ano}-01-01`, `${ano}-12-31`) + 1}`, `${ano}-01-01`, `${ano}-12-31`, D.metas.ano, pd),
    ] : []),
    ...graficoDias(pd),
    ...resumoEstante(),
    detalhes("hist", "Páginas por mês neste ano", historicoMensal(pd)),
    blocoSugestao(pd),
    detalhes("metas", "Definir metas", [formDeMetas()], !D.metas.mes || !D.metas.ano),
    detalhes("regs", "Registros de leitura (editar ou apagar)", listaSessoes(), !!S.editSessao),
  ];
}
