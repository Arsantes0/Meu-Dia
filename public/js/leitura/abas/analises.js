// Aba Análises: ritmo, tempo, constância, evolução, dia da semana, tempo por livro e previsões.
import { JANELAS } from "../config.js";
import { lidasDoLivro, livroPor, paginasPorDia, ritmoMinPag, ritmoRegistrado, sequencia } from "../dados.js";
import { D, S, anunciar, renderizar } from "../estado.js";
import { retomarLeitura } from "./livros.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { $, h } from "../../lib/dom.js";
import { hm, n1, plural } from "../../lib/formato.js";
import { mediana } from "../../lib/estat.js";
import { NO_DIA, caixaResumo } from "../../lib/resumo.js";

import { baixarArquivo, csvEsc } from "../../lib/exportar.js";
export function telaAnalises() {
  const hoje = D.hoje;
  const iniJan = S.janAnalise > 0 ? somaDias(hoje, -(S.janAnalise - 1)) : "0000-01-01";
  const sessJan = D.sessoes.filter((s) => s.paginas > 0 && String(s.data).slice(0, 10) >= iniJan && String(s.data).slice(0, 10) <= hoje);
  const totPagJan = sessJan.reduce((a, s) => a + s.paginas, 0);

  const ritmoPad = ritmoMinPag();
  let minInformados = 0, pagComMin = 0, minEstimados = 0;
  for (const s of sessJan) {
    if (s.minutos > 0) { minInformados += s.minutos; pagComMin += s.paginas; }
    else minEstimados += Math.max(1, Math.round(s.paginas * ritmoPad));
  }
  const minTotais = minInformados + minEstimados;
  // velocidade: só sessões com minutos registrados (nunca minutos estimados nem ritmo padrão).
  // Sem registros na janela, usa a média de todo o histórico registrado (marcada com "~").
  const velJanela = minInformados > 0 && pagComMin > 0 ? (pagComMin / minInformados) * 60 : 0;
  const ritmoReg = ritmoRegistrado();
  const velHistorico = velJanela === 0 && ritmoReg > 0 ? 60 / ritmoReg : 0;
  const velPagHora = velJanela || velHistorico;
// Ritmo principal das análises em min/página (medida principal desta página)
const mpJanela = pagComMin > 0 && minInformados > 0 ? minInformados / pagComMin : null;
const mpBase = mpJanela ?? (ritmoReg > 0 ? ritmoReg : null);
const mpTexto = mpBase != null ? (mpJanela == null ? "~" : "") + n1(mpBase) : "—";
const mpEquivalente = mpJanela != null ? Math.round((60 / mpJanela) * 10) / 10 : null;
  const diasJan = S.janAnalise > 0 ? S.janAnalise : Math.max(1, dias(sessJan.reduce((m, s) => (String(s.data).slice(0, 10) < m ? String(s.data).slice(0, 10) : m), hoje), hoje) + 1);
  const diasAtivos = new Set(sessJan.map((s) => String(s.data).slice(0, 10))).size;
  const pd = paginasPorDia();
  const seqAtual = sequencia(pd);
  // mediana diária (só dias com registro), sessões com tempo informado e base textual da janela semanal
  const pagPorDiaMap = {};
  for (const s of sessJan) { const k = String(s.data).slice(0, 10); pagPorDiaMap[k] = (pagPorDiaMap[k] || 0) + s.paginas; }
  const medPagArr = Object.values(pagPorDiaMap);
  const infSess = sessJan.filter((s) => s.minutos > 0).length;
  const capDow = Math.min(diasJan, 84);
  const baseDow = S.janAnalise > 0 ? `os ${capDow} dias mais recentes do recorte` : "até 84 dias recentes";

  // Comparação com o período imediatamente anterior (mesma duração), quando a janela é limitada
  const iniAnt = S.janAnalise > 0 ? somaDias(iniJan, -diasJan) : "";
  const sessAnt = iniAnt ? D.sessoes.filter((s) => s.paginas > 0 && String(s.data).slice(0, 10) >= iniAnt && String(s.data).slice(0, 10) < iniJan) : [];
  const totPagAnt = sessAnt.reduce((a, s) => a + s.paginas, 0);
  const compFrase = (S.janAnalise > 0 && totPagAnt > 0)
    ? `${totPagJan >= totPagAnt ? "+" : ""}${n1(((totPagJan - totPagAnt) / totPagAnt) * 100)}% em páginas em relação ao período anterior equivalente (${totPagAnt} págs.).`
    : null;

  $("resumo").textContent = `${totPagJan} páginas em ${S.janAnalise > 0 ? `${S.janAnalise} dias` : "todo o histórico"} · ${hm(minTotais)} · ${plural(seqAtual, "dia seguido", "dias seguidos")}`;

  // Exportação do recorte atual (mesma janela das Análises) em CSV simples e legível
  function baixarCSV() {
    // escape padronizado (csvEsc)
    const linhas = sessJan.slice().sort((a, b) => String(a.data).localeCompare(String(b.data)) || ((livroPor(a.livro) || {}).titulo || "").localeCompare((livroPor(b.livro) || {}).titulo || "", "pt-BR"));
    const cab = ["Data", "Livro", "Páginas", "Minutos"];
    const csv = "\uFEFF" + [cab, ...linhas.map((s) => [String(s.data).slice(0, 10), (livroPor(s.livro) || {}).titulo || "", s.paginas ?? "", s.minutos ?? ""].map(csvEsc).join(";"))].join("\r\n");
    baixarArquivo(csv, `leitura-dados-${D.hoje}.csv`, "text/csv;charset=utf-8");
    anunciar(`CSV gerado com ${linhas.length} registro(s) do recorte.`);
  }

  const seletor = [
    h("div", { class: "filtro" }, "Janela de análise"),
    h("div", { class: "chips", role: "group", "aria-label": "Janela de análise" },
      JANELAS.map(([d, rot]) => h("button", { type: "button", class: "chip", "aria-pressed": String(d === S.janAnalise), onclick: () => { S.janAnalise = d; try { localStorage.setItem("leitura_janela", String(d)); history.replaceState(null, "", "#" + S.aba + "?janela=" + d); } catch {} renderizar(); } }, rot))),
    h("div", { class: "u-fx100p u-m0" }, h("button", { type: "button", class: "btn sec peq", onclick: baixarCSV }, "⬇ Exportar dados do recorte (CSV)")),
  ];

  const cardRitmo = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Ritmo, tempo e constância"),
    h("div", { class: "l-grade" },
      h("div", { class: "l-st" }, h("b", {}, String(totPagJan)), h("span", {}, "Páginas lidas")),
      h("div", { class: "l-st" }, h("b", {}, (minInformados === 0 && minEstimados > 0 ? "~" : "") + hm(minTotais)), h("span", {}, "Tempo total" + (minInformados === 0 && minEstimados > 0 ? " (estimado)" : ""))),
      h("div", { class: "l-st" }, h("b", {}, mpTexto + (mpBase != null ? " min/pág" : "")), h("span", {}, "Ritmo médio (min/pág)")),
      h("div", { class: "l-st" }, h("b", {}, `${diasAtivos}/${diasJan}`), h("span", {}, "Dias ativos")),
      h("div", { class: "l-st" }, h("b", {}, n1(totPagJan / diasJan)), h("span", {}, "Págs./dia (jan.)")),
      h("div", { class: "l-st" }, h("b", {}, medPagArr.length ? n1(mediana(medPagArr)) : "—"), h("span", {}, "Mediana/dia")),
      h("div", { class: "l-st" }, h("b", {}, String(seqAtual)), h("span", {}, "Sequência atual")),
      h("div", { class: "l-st" }, h("b", {}, String(sessJan.length)), h("span", {}, "Sessões registradas")),
      h("div", { class: "l-st" }, h("b", {}, sessJan.length ? n1(totPagJan / sessJan.length) : "—"), h("span", {}, "Média por sessão"))),
    h("div", { class: "l-sub" }, `Tempo informado: ${hm(minInformados)} · Tempo estimado: ${hm(minEstimados)} · Ritmo base: ${n1(ritmoPad)} min/pág.${mpEquivalente != null ? ` Equivale a ≈ ${n1(mpEquivalente)} págs./hora.` : ""}` + (medPagArr.length ? " A mediana/dia considera apenas os dias com registro." : "") + (minInformados > 0 && infSess < 5 ? " Ritmo estimado a partir de poucas sessões com minutos — sujeito a variação." : "") + (minInformados === 0 && sessJan.length ? (velHistorico > 0 ? " Sem minutos registrados nesta janela — ritmo (~) estimado pela média histórica das sessões com minutos." : " Sem minutos registrados — ritmo indisponível (valores estimados não entram no cálculo).") : "")),
    ...(minEstimados > 0 ? [h("div", { class: "l-sub est-nota" }, "~ Os valores marcados com ~ são estimativas pelo ritmo médio da página (sessões sem minutos informados).")] : []),
    ...(compFrase ? [h("div", { class: "l-sub" }, compFrase)] : []));

  // Evolução semanal (últimas semanas do recorte, proporcional à melhor semana)
  const inicioSemanaLocal = (d) => { const dt = new Date(d + "T12:00:00Z"); const dw = dt.getUTCDay(); dt.setUTCDate(dt.getUTCDate() - ((dw + 6) % 7)); return dt.toISOString().slice(0, 10); };
  const semanas = [];
  {
    let w = inicioSemanaLocal(hoje);
    for (let i = 0; i < 12; i++) {
      const fim = somaDias(w, 6);
      if (fim < iniJan) break; // semana parcial no começo do recorte também entra
      const pagas = Object.entries(pagPorDiaMap).reduce((a, [k, v]) => a + (k >= w && k <= fim ? v : 0), 0);
      semanas.push({ rot: w.slice(8) + "/" + w.slice(5, 7), pagas, atual: i === 0 });
      w = somaDias(w, -7);
    }
    semanas.reverse();
  }
  const mxW = Math.max(1, ...semanas.map((s) => s.pagas));
  const cardSemanas = semanas.length ? h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Evolução semanal"),
    h("div", { class: "barras", role: "group", "aria-label": "Páginas lidas por semana" },
      semanas.map((s, i) => h("div", { class: "coluna", title: s.rot + ": " + s.pagas + " págs." },
        h("div", { class: "topo-barra" }, h("i", s.pagas ? { style: `height:${Math.max(4, Math.round((s.pagas / mxW) * 100))}%` } : { class: "vazia" })),
        // rótulo semana sim, semana não (sempre com o da mais recente), para não sobrepor no celular
        h("span", { class: (semanas.length - 1 - i) % 2 ? "rot oculto" : "rot" }, s.rot)))),
    h("div", { class: "l-sub" }, `Últimas ${semanas.length} semanas do recorte · barras proporcionais à semana de maior leitura.`)) : null;

  // Distribuição por dia da semana
  const nomesDia = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const somaSem = Array(7).fill(0), cntSem = Array(7).fill(0);
  for (let d = 0; d < 7; d++) {
    for (let k = 0; k < Math.min(diasJan, 84); k++) {
      const dt = somaDias(hoje, -k);
      const dow = new Date(dt + "T12:00:00Z").getUTCDay();
      if (dow === d) { somaSem[d] += pd[dt] || 0; cntSem[d]++; }
    }
  }
  const medSem = somaSem.map((v, i) => (cntSem[i] ? v / cntSem[i] : 0));
  const mxSem = Math.max(1, ...medSem);
  const cardSem = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Média diária por dia da semana"),
    medSem.map((m, i) => h("div", { class: "l-sem-lin" },
      h("span", {}, nomesDia[i]),
      h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(m > 0 ? Math.max(3, Math.round((m / mxSem) * 100)) : 0), "data-bg": "var(--primary)" })),
      h("span", { class: "mut" }, `${n1(m)} p/d`))),
    h("div", { class: "l-sub" }, `Calculado sobre ${baseDow}; dias sem registro contam como 0.`));

  // Retrospectiva do mês atual, comparada ao mês anterior (páginas, constância e tempo estimado)
  const rHoje = new Date(hoje + "T12:00:00Z");
  const iniMes = hoje.slice(0, 8) + "01";
  const rIniAnt = new Date(Date.UTC(rHoje.getUTCFullYear(), rHoje.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
  const rFimAnt = somaDias(iniMes, -1);
  let pagMes = 0, ativoMes = 0;
  for (const [k, v] of Object.entries(pd)) { if (k >= iniMes && k <= hoje) { pagMes += v; if (v > 0) ativoMes++; } }
  let pagAnt = 0;
  for (const [k, v] of Object.entries(pd)) if (k >= rIniAnt && k <= rFimAnt) pagAnt += v;
  const rMinMes = D.sessoes.filter((s) => s.paginas > 0 && String(s.data).slice(0, 10) >= iniMes && String(s.data).slice(0, 10) <= hoje)
    .reduce((a, s) => a + (s.minutos > 0 ? s.minutos : Math.max(1, Math.round(s.paginas * ritmoPad))), 0);
  const difMes = pagAnt > 0 ? Math.round(((pagMes - pagAnt) / pagAnt) * 100) : null;
  const cardRetrospec = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Retrospectiva do mês"),
    h("div", { class: "l-grade" },
      h("div", { class: "l-st" }, h("b", {}, String(pagMes)), h("span", {}, "Páginas no mês")),
      h("div", { class: "l-st" }, h("b", {}, ativoMes), h("span", {}, "Dias com leitura")),
      h("div", { class: "l-st" }, h("b", {}, n1(pagMes / Math.max(1, dias(iniMes, hoje) + 1))), h("span", {}, "Média p/dia")),
      h("div", { class: "l-st" }, h("b", {}, "~" + hm(rMinMes)), h("span", {}, "Tempo estimado"))),
    h("div", { class: "l-sub" }, difMes != null
      ? `${pagMes >= pagAnt ? "+" : ""}${difMes}% em páginas em relação ao mês anterior (${pagAnt} págs.).`
      : "Sem leitura no mês anterior para comparar."));
  // Progresso, tempo e prazos por livro
  const livrosOrd = [...D.livros].map((l) => {
    const lidas = Math.min(l.paginas, lidasDoLivro(l));
    const pct = l.paginas ? Math.round((lidas / l.paginas) * 100) : 0;
    const ss = D.sessoes.filter((s) => s.livro === l.id && s.paginas > 0);
    const pagsJan = ss.filter((s) => String(s.data).slice(0, 10) >= iniJan && String(s.data).slice(0, 10) <= hoje).reduce((a, s) => a + s.paginas, 0);
    const minLiv = ss.reduce((a, s) => a + (s.minutos > 0 ? s.minutos : Math.max(1, Math.round(s.paginas * ritmoPad))), 0);
    const ultData = ss.reduce((m, s) => { const d = String(s.data).slice(0, 10); return d > m ? d : m; }, "");
    const metaLiv = D.metas.livros[l.id] || null;
    return { l, lidas, pct, pagsJan, minLiv, ultData, metaLiv };
  }).sort((a, b) => (a.l.status === "Lido" ? 1 : 0) - (b.l.status === "Lido" ? 1 : 0) || b.pagsJan - a.pagsJan || a.l.titulo.localeCompare(b.l.titulo, "pt-BR"));

  const cardLivros = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Desempenho e prazos por livro"),
    livrosOrd.length ? livrosOrd.map((x) => {
      const detalhesLiv = [
        `${x.lidas}/${x.l.paginas} págs.`,
        `${x.pagsJan} págs. na janela`,
        `~${hm(x.minLiv)} (estimado)`,
        x.ultData ? `última: ${fmt(x.ultData)}` : "sem sessão",
      ];
      if (x.metaLiv) detalhesLiv.push(`prazo: ${fmt(x.metaLiv.inicio)}–${fmt(x.metaLiv.fim)}`);
      if (x.l.nota != null) detalhesLiv.push(`nota: ${x.l.nota}`);
      return h("div", { class: "l-livro-lin" },
        h("div", { class: "l-livro-topo" },
          h("span", { class: "l-livro-tit" }, x.l.titulo, " ", h("span", { class: "pill tipo" }, x.l.status)),
          h("span", { class: "l-livro-pct" + (x.pct >= 100 ? " up" : "") }, x.pct + "%")),
        h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(x.pct), "data-bg": x.pct >= 100 ? "var(--ok)" : "var(--primary)" })),
        h("div", { class: "l-sub" }, detalhesLiv.join(" · "), " ",
          x.l.status !== "Lido" ? h("button", { type: "button", class: "btn sec peq", onclick: () => retomarLeitura(x.l.id) }, "Retomar") : null,
          " ", h("button", { type: "button", class: "btn sec peq", onclick: () => { S.aba = "livros"; S.destacarLivro = x.l.id; renderizar(); } }, "Ver na estante")));
    }) : h("p", { class: "vazio" }, "Nenhum livro cadastrado na estante."));

  // Tempo de leitura por livro (top 8 do recorte, pelo tempo total)
  const tempoTop = [...livrosOrd].filter((x) => x.minLiv > 0).sort((a, b) => b.minLiv - a.minLiv).slice(0, 8);
  const cardTempoLivros = tempoTop.length ? h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Tempo de leitura por livro"),
    tempoTop.map((x) => h("div", { class: "l-tmp-lin" },
      h("span", {}, x.l.titulo),
      h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(Math.max(3, Math.round((x.minLiv / tempoTop[0].minLiv) * 100))), "data-bg": "var(--primary)" })),
      h("span", { class: "mut" }, hm(x.minLiv)))),
    h("div", { class: "l-sub" }, "Minutos informados + estimados pelas páginas, considerando o ritmo de leitura."),
  ) : null;

  // Previsão de conclusão dos livros em leitura, pelo ritmo dos últimos 30 dias
  const prev = D.livros.filter((l) => l.status === "Lendo").map((l) => {
    const lidas = Math.min(l.paginas, lidasDoLivro(l));
    const rest = Math.max(0, l.paginas - lidas);
    const ss = D.sessoes.filter((s) => s.livro === l.id && s.paginas > 0 && String(s.data).slice(0, 10) >= somaDias(hoje, -30));
    const pags30 = ss.reduce((a, s) => a + s.paginas, 0);
    const diasLidos = new Set(ss.map((s) => String(s.data).slice(0, 10))).size;
    // para prever uma DATA contam os dias de calendário desde a 1ª leitura recente (dias sem ler atrasam o fim)
    const primeira = ss.reduce((m, s) => (String(s.data).slice(0, 10) < m ? String(s.data).slice(0, 10) : m), hoje);
    const diasCorridos = Math.max(1, dias(primeira, hoje) + 1);
    const taxa = pags30 / diasCorridos;
    const diasEst = taxa > 0 && rest > 0 ? Math.ceil(rest / taxa) : null;
    const dataEst = diasEst != null ? somaDias(hoje, diasEst) : null;
    const meta = D.metas.livros[l.id] || null;
    const situacao = !meta ? null : (dataEst && dataEst <= meta.fim ? "ok" : (dataEst ? "alerta" : null));
    return { l, rest, taxa, diasCorridos, diasLidos, diasEst, dataEst, meta, situacao };
  }).sort((a, b) => (a.diasEst ?? 1e9) - (b.diasEst ?? 1e9));
  const cardPrevisao = prev.length ? h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Previsão de conclusão"),
    prev.map((p) => h("div", { class: "l-prev-lin" },
      h("div", { class: "l-prev-tit" }, p.l.titulo),
      h("div", { class: "l-prev-info" }, `${plural(p.rest, "página", "páginas")} faltam · ${p.taxa > 0 ? `ritmo de ${n1(p.taxa)} p/d (leu em ${p.diasLidos} de ${p.diasCorridos} dia${p.diasCorridos === 1 ? "" : "s"})` : "sem leitura nos últimos 30 dias"}`),
      h("div", { class: "l-prev-dat" },
        p.dataEst ? h("b", {}, "~" + fmt(p.dataEst)) : h("span", { class: "mut" }, "sem dados recentes"),
        p.situacao === "ok" ? h("span", { class: "pill ok u-fs105" }, "dentro do prazo") : (p.situacao === "alerta" ? h("span", { class: "pill bad u-fs105" }, "fica além do prazo") : null))))) : h("p", { class: "vazio" }, "Nenhum livro em leitura no momento.");

  // Resumo em palavras: o que os números querem dizer, sem cobrança
  const janela = S.janAnalise > 0 ? `nos últimos ${S.janAnalise} dias` : "em todo o histórico";
  const frases = [totPagJan > 0 ? `Você leu ${plural(totPagJan, "página", "páginas")} ${janela}, em ${plural(diasAtivos, "dia", "dias")} de leitura.` : `Ainda não há leitura registrada ${janela}.`];
  const melhorDia = medSem.indexOf(Math.max(...medSem));
  if (diasAtivos >= 3 && medSem[melhorDia] > 0) frases.push(`Você costuma ler mais ${NO_DIA[melhorDia]}.`);
  if (diasJan >= 7 && diasAtivos > 0) frases.push(`Presença: leu em ${Math.round((diasAtivos / diasJan) * 100)}% dos dias do recorte (${diasAtivos} de ${diasJan}).`);
  const grupo = (titulo) => h("p", { class: "l-grupo-tit" }, titulo);
  return [...seletor, caixaResumo(frases),
    grupo("Ritmo"), cardRitmo, cardTempoLivros,
    grupo("Constância"), cardSemanas, cardSem, cardRetrospec,
    grupo("Previsões"), cardLivros, cardPrevisao].filter(Boolean);
}
