// Aba Análises: janela de 14/30/90 dias ou tudo, com um cartão por assunto.
import { cardDes } from "./desempenho.js";
import { AREAS, COR_STATUS, DSEM, JANELAS, STATUS } from "../config.js";
import { areaAtual, areaDoAssunto, assuntoPor, corMateria, dia10, pendentesRev, filtraPorArea } from "../dados.js";
import { D, S, anunciar, renderizar } from "../estado.js";
import { regua, stat, sub, tag } from "../ui.js";
import { mediana } from "../../lib/estat.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { $, h } from "../../lib/dom.js";
import { hm, plural } from "../../lib/formato.js";
import { NO_DIA, caixaResumo } from "../../lib/resumo.js";

import { baixarArquivo } from "../../lib/exportar.js";
// Assuntos e revisões pendentes da área escolhida
const daArea = (lista) => { const al = areaAtual(); return al ? lista.filter((a) => areaDoAssunto(a) === al) : lista; };
const minutosPorDia = (ss) => { const m = {}; for (const s of ss) m[dia10(s)] = (m[dia10(s)] || 0) + s.minutos; return m; };
// Dados da janela escolhida, calculados uma vez e usados por todos os cartões.
function contextoAnalise() {
  const fim = D.hoje;
  // V120: a janela inteira respeita a área escolhida (Geral/Inglês/Mestrado/Todas)
  const amap = Object.fromEntries(D.assuntos.map((a) => [a.id, a]));
  const todasA = D.sessoes.filter((s) => dia10(s) <= fim);
  const todas = filtraPorArea(todasA, amap);
  const primeira = todas.reduce((m, s) => (dia10(s) < m ? dia10(s) : m), fim);
  const ini = S.janAn > 0 ? somaDias(fim, -(S.janAn - 1)) : primeira, nDias = Math.max(1, dias(ini, fim) + 1);
  const ss = todas.filter((s) => dia10(s) >= ini);
  const ssT = ss.filter((s) => s.minutos > 0), todasT = todas.filter((s) => s.minutos > 0); // revisões avaliadas sem tempo não contam como tempo de estudo
  const porDia = {}; for (const s of ssT) porDia[dia10(s)] = (porDia[dia10(s)] || 0) + s.minutos;
  const total = ss.reduce((t, s) => t + s.minutos, 0), minRev = ss.filter((s) => s.tipo === "Revisão").reduce((t, s) => t + s.minutos, 0);
  const diasAtivos = Object.keys(porDia).length, diasMeta = Object.values(porDia).filter((v) => v >= S.metaDia).length;
  // melhor sequência de dias seguidos em todo o histórico
  const dTodos = [...new Set(todasT.map(dia10))].sort(); let melhor = 0, atual = 0;
  dTodos.forEach((d, i) => { atual = i && dias(dTodos[i - 1], d) === 1 ? atual + 1 : 1; melhor = Math.max(melhor, atual); });
  const idxArea = minutosPorDia(todas);
  let seq = 0;
  for (let d = idxArea[fim] ? fim : somaDias(fim, -1); idxArea[d] > 0; d = somaDias(d, -1)) seq++;
  // período anterior de mesmo tamanho (só quando a janela é fixa)
  let comp = "";
  if (S.janAn > 0) {
    const iniAnt = somaDias(ini, -nDias), ant = todas.filter((s) => dia10(s) >= iniAnt && dia10(s) < ini).reduce((t, s) => t + s.minutos, 0);
    if (ant > 0) { const v = Math.round(((total - ant) / ant) * 100); comp = ` · ${v >= 0 ? "+" : ""}${v}% vs. ${S.janAn} dias anteriores (${hm(ant)})`; }
  }
  const dow0 = new Date(fim + "T12:00:00Z").getUTCDay(), semIni = somaDias(fim, -((dow0 + 6) % 7)); // semana seg–dom
  return { fim, idxArea, todas, ss, ssT, ini, nDias, porDia, total, minRev, diasAtivos, diasMeta, melhor, seq, comp, semIni };
}

// Ritmo e constância
export function cardRitmo(ctx) {
  const { total, nDias, diasAtivos, diasMeta, seq, melhor, ssT, minRev, comp } = ctx;
  return h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Ritmo e constância"),
    h("div", { class: "e-grade" },
      stat(hm(total), "Tempo total"), stat(hm(total / Math.max(1, diasAtivos)), "Média/dia (ativos)"), stat(ssT.length ? hm(Math.round(mediana(ssT.map((s) => s.minutos)))) : "—", "Mediana/sessão"), stat(`${diasAtivos}/${nDias}`, "Dias ativos"),
      stat(`${diasMeta}/${nDias}`, "Dias com meta"), stat(String(seq), "Sequência atual"), stat(String(melhor), "Melhor sequência")),
    sub(`${plural(ssT.length, "sessão", "sessões")}${ssT.length ? ` · média de ${hm(total / ssT.length)} por sessão` : ""} · Revisão: ${total ? Math.round((minRev / total) * 100) : 0}% do tempo${comp}`));
}

// Evolução semanal (8 semanas)
export function cardSemanas(ctx) {
  const { semIni, idxArea } = ctx;
  const semanas = Array.from({ length: 8 }, (_, i) => { const a = somaDias(semIni, (i - 7) * 7), b = somaDias(a, 6); let t = 0; for (let k = 0; k < 7; k++) t += idxArea[somaDias(a, k)] || 0; return { a, b, t, atual: a === semIni }; });
  const mxS = Math.max(1, ...semanas.map((x) => x.t));
  return h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Evolução semanal", h("small", {}, "8 semanas")),
    semanas.map((x) => h("div", { class: "e-lin" }, h("span", { class: "e-rot" }, fmt(x.a)), regua((x.t / mxS) * 100, x.t >= S.metaDia * 7 ? "var(--ok)" : "var(--primary)"), h("span", { class: "e-val" }, hm(x.t) + (x.atual ? "*" : "")))),
    sub(`Verde: semana com pelo menos ${hm(S.metaDia * 7)} (meta diária × 7). * semana em curso. Datas = segunda-feira de cada semana.`));
}

// Tempo por matéria na janela
function cardMat(ctx) {
  const { ss, total } = ctx;
  const mat = {}; for (const s of ss) { const a = assuntoPor(s.assunto); const k = (a && a.materia) || "Sem matéria"; mat[k] = (mat[k] || 0) + s.minutos; }
  const listaMat = Object.entries(mat).sort((x, y) => y[1] - x[1]), mxM = listaMat.length ? listaMat[0][1] : 1;
  return h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Tempo por matéria"),
    listaMat.length ? listaMat.map(([k, v]) => { const c = corMateria(k === "Sem matéria" ? "" : k);
      return h("div", { class: "mat-lin" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${c}` }), k), regua((v / mxM) * 100, c), h("b", { class: "mat-v" }, `${hm(v)} · ${Math.round((v / total) * 100)}%`)); })
      : h("p", { class: "vazio" }, "Nenhuma sessão nesta janela."));
}

// Tempo por tipo de sessão (Estudo, Revisão, Fichamento, Escrita, Simulado, Prática oral)
function cardTipo(ctx) {
  const { ss, total } = ctx, m = {};
  for (const s of ss) if (s.minutos > 0) m[s.tipo] = (m[s.tipo] || 0) + s.minutos;
  const lista = Object.entries(m).sort((x, y) => y[1] - x[1]);
  if (lista.length < 2) return null; // com um tipo só, não há o que comparar
  const mx = lista[0][1];
  return h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Tempo por tipo de sessão"),
    lista.map(([k, v]) => h("div", { class: "mat-lin" }, h("span", { class: "mat-n" }, k), regua((v / mx) * 100, "var(--primary)"), h("b", { class: "mat-v" }, `${hm(v)} · ${Math.round((v / total) * 100)}%`))));
}

// Média por dia da semana
function cardDow(ctx) {
  const { nDias, ini, porDia } = ctx;
  const somaD = Array(7).fill(0), cntD = Array(7).fill(0);
  for (let k = 0; k < nDias; k++) { const d = somaDias(ini, k), w = new Date(d + "T12:00:00Z").getUTCDay(); somaD[w] += porDia[d] || 0; cntD[w]++; }
  const med = somaD.map((v, i) => (cntD[i] ? v / cntD[i] : 0)), mxD = Math.max(1, ...med), iMelhor = med.indexOf(Math.max(...med));
  return h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Média por dia da semana"),
    med.map((m, i) => h("div", { class: "e-lin dow" }, h("span", { class: "e-rot" }, DSEM[i]), regua(m > 0 ? Math.max(3, (m / mxD) * 100) : 0, i === iMelhor && m > 0 ? "var(--ok)" : "var(--primary)"), h("span", { class: "e-val" }, m ? hm(m) : "–"))),
    sub(Math.max(...med) > 0 ? `Dia mais forte: ${DSEM[iMelhor]} (${hm(med[iMelhor])}). Dias sem estudo contam como 0.` : "Sem sessões nesta janela."));
}

// Assuntos: status, mais estudados e parados
function cardAss(ctx) {
  const { ss, todas, fim } = ctx;
  const assuntos = daArea(D.assuntos), idxAss = {};
  for (const s of todas) idxAss[s.assunto] = (idxAss[s.assunto] || 0) + s.minutos;
  const nSt = Object.fromEntries(STATUS.map((st) => [st, assuntos.filter((a) => a.status === st).length])), nA = assuntos.length;
  const minAss = {}; for (const s of ss) minAss[s.assunto] = (minAss[s.assunto] || 0) + s.minutos;
  const topo = Object.entries(minAss).map(([id, v]) => [assuntoPor(id), v]).filter(([a]) => a).sort((x, y) => y[1] - x[1]).slice(0, 5);
  const ultima = {}; for (const s of todas) if (!ultima[s.assunto] || dia10(s) > ultima[s.assunto]) ultima[s.assunto] = dia10(s);
  const pend = daArea(pendentesRev()), atrasadas = pend.filter((a) => a.prox < fim).length;
  const comMeta = assuntos.filter((a) => a.meta), cumpridas = comMeta.filter((a) => (idxAss[a.id] || 0) >= a.meta).length;
  const venc = assuntos.filter((a) => a.prazo && a.prazo < fim && a.status !== "Dominado").length;
  const esquecidos = assuntos.filter((a) => a.status !== "Dominado").map((a) => ({ a, dd: ultima[a.id] ? dias(ultima[a.id], fim) : null })).filter((x) => x.dd === null || x.dd >= 7)
    .sort((x, y) => (y.dd ?? 1e6) - (x.dd ?? 1e6)).slice(0, 6);
  return h("div", { class: "painel" }, h("h2", { class: "e-h2" }, "Assuntos"),
    nA ? [h("div", { class: "barra-estados", role: "img", "aria-label": STATUS.map((st) => `${st}: ${nSt[st]}`).join(", ") }, STATUS.map((st) => (nSt[st] ? h("i", { style: `flex:${nSt[st]};background:${COR_STATUS[st]}`, title: `${st}: ${nSt[st]}` }) : null))),
      h("div", { class: "tags" }, STATUS.map((st) => tag(st === "Dominado" ? "ok" : st === "Revisando" ? "warn" : "neu", `${st} · ${nSt[st]}`))),
      sub(`${Math.round((nSt.Dominado / nA) * 100)}% dos ${nA} assuntos dominados.`),
      h("div", { class: "e-grade" }, stat(String(atrasadas), "Revisões pendentes"), stat(String(venc), "Prazos passados"), stat(comMeta.length ? `${cumpridas}/${comMeta.length}` : "—", "Metas de tempo")),
      atrasadas > 0 ? h("div", { class: "tags" }, tag("warn", `${atrasadas} ${atrasadas === 1 ? "revisão pendente" : "revisões pendentes"} — o Plano mostra por onde começar`)) : null,
      sub("Metas de tempo: assuntos com meta cadastrada que já a cumpriram (todo o histórico). Prazos passados: assuntos não dominados com prazo anterior a hoje.")] : h("p", { class: "vazio" }, "Nenhum assunto cadastrado."),
    topo.length ? h("div", { class: "e-bloco" }, h("div", { class: "tit" }, "Mais estudados na janela"),
      topo.map(([a, v]) => h("div", { class: "mat-lin" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${corMateria(a.materia)}` }), a.titulo), regua((v / topo[0][1]) * 100, corMateria(a.materia)), h("b", { class: "mat-v" }, hm(v)), h("button", { type: "button", class: "btn sec peq", "aria-label": "Abrir " + a.titulo, onclick: () => { S.aba = "assuntos"; S.destacarAssunto = a.id; renderizar(); } }, "Abrir")))) : null,
    esquecidos.length ? h("div", { class: "e-bloco" }, h("div", { class: "tit" }, "Parados há 7 dias ou mais"),
      esquecidos.map((x) => h("div", { class: "e-parado" }, h("span", { class: "e-pn" }, x.a.titulo, x.a.materia ? h("small", {}, " · " + x.a.materia) : null), h("button", { type: "button", class: "btn sec peq", "aria-label": "Abrir " + x.a.titulo, onclick: () => { S.aba = "assuntos"; S.destacarAssunto = x.a.id; renderizar(); } }, "Abrir"), tag(x.dd === null ? "neu" : x.dd >= 21 ? "pend" : "warn", x.dd === null ? "nunca estudado" : `há ${x.dd} dias`)))) : null);
}

// Exportação do recorte atual como CSV (mesma janela escolhida na tela).
function baixarCSV() {
  const fim = D.hoje;
  const todas = filtraPorArea(D.sessoes.filter((s) => dia10(s) <= fim), Object.fromEntries(D.assuntos.map((a) => [a.id, a])));
  const primeira = todas.reduce((m, s) => (dia10(s) < m ? dia10(s) : m), fim);
  const ini = S.janAn > 0 ? somaDias(fim, -(S.janAn - 1)) : primeira;
  const linhas = todas.filter((s) => dia10(s) >= ini && s.minutos > 0).sort((a, b) => dia10(a).localeCompare(dia10(b)));
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [
    ["Data", "Minutos", "Tipo", "Assunto", "Matéria", "Nota"].map(esc).join(";"),
  ];
  for (const s of linhas) {
    const a = assuntoPor(s.assunto);
    csv.push([s.data, s.minutos, s.tipo || "Estudo", a ? a.titulo : "(removido)", a?.materia || "", s.nota ?? ""].map(esc).join(";"));
  }
  if (linhas.length) csv.push([`TOTAL (${linhas.length} sessões)`, linhas.reduce((a, s) => a + s.minutos, 0), "", "", "", ""].map(esc).join(";"));
  baixarArquivo("\uFEFF" + csv.join("\r\n"), `estudo_${fim}.csv`, "text/csv;charset=utf-8");
  anunciar(`Exportadas ${linhas.length} sessões do recorte.`);
}

export function telaAnalises() {
  const ctx = contextoAnalise(), { fim, todas, ini, nDias, total, porDia, diasAtivos, seq } = ctx;
  {
    const atr = daArea(pendentesRev()).filter((a) => a.prox < fim).length;
    $("resumo").textContent = `${hm(total)} em ${S.janAn > 0 ? S.janAn + " dias" : "todo o histórico"} · ${diasAtivos}/${nDias} dias ativos · ${plural(seq, "dia seguido", "dias seguidos")}${atr > 0 ? ` · ${plural(atr, "revisão pendente", "revisões pendentes")}` : ""}`;
  }

  const seletor = [h("div", { class: "filtro" }, "Área"),
    h("div", { class: "chips", role: "group", "aria-label": "Área do estudo" }, AREAS.map(([v, n]) => h("button", { type: "button", class: "chip", "aria-pressed": String(S.areaSel === v), onclick: () => { S.areaSel = v; try { localStorage.setItem("estudo_area", v); } catch {} renderizar(); } }, n))),
    h("div", { class: "filtro" }, "Janela de análise"),
    h("div", { class: "chips", role: "group", "aria-label": "Janela de análise" }, JANELAS.map(([d, rot]) => h("button", { type: "button", class: "chip", "aria-pressed": String(d === S.janAn), onclick: () => { S.janAn = d; try { localStorage.setItem("estudo_janela_analises", String(d)); history.replaceState(null, "", "#" + S.aba + "?janela=" + d); } catch {} renderizar(); } }, rot))),
    h("div", { style: "flex:1 1 100%;margin-top:6px" }, h("button", { type: "button", class: "btn sec peq", onclick: baixarCSV }, "⬇ Exportar dados do recorte (CSV)"))];
  if (!todas.length) return [...seletor, h("p", { class: "vazio" }, "Registre sessões de estudo para ver as análises.")];

  return [...seletor, caixaResumo(frasesEstudo(ctx)), cardRitmo(ctx), cardDes(ctx), cardSemanas(ctx), cardMat(ctx), cardTipo(ctx), cardDow(ctx), cardAss(ctx)].filter(Boolean);
}

// Resumo em palavras da janela escolhida (o que os números querem dizer, sem cobrança)
function frasesEstudo({ nDias, ini, porDia, total, diasAtivos, fim }) {
  const janela = S.janAn > 0 ? `nos últimos ${S.janAn} dias` : "em todo o histórico";
  const f = [total > 0 ? `Você estudou ${hm(total)} ${janela}, em ${diasAtivos} de ${nDias} dias.` : `Ainda não há estudo registrado ${janela}.`];
  const somaD = Array(7).fill(0), cntD = Array(7).fill(0);
  for (let k = 0; k < nDias; k++) { const d = somaDias(ini, k), w = new Date(d + "T12:00:00Z").getUTCDay(); somaD[w] += porDia[d] || 0; cntD[w]++; }
  const med = somaD.map((v, i) => (cntD[i] ? v / cntD[i] : 0)), melhor = med.indexOf(Math.max(...med));
  if (diasAtivos >= 3 && med[melhor] > 0) f.push(`Você costuma estudar mais ${NO_DIA[melhor]}.`);
  const pend = daArea(pendentesRev()).filter((a) => a.prox < fim).length;
  if (pend > 0) f.push(`${plural(pend, "revisão espera", "revisões esperam")} no Plano; dá para começar por uma.`);
  return f;
}
