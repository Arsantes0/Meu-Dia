// Aba Análises: ritmo, tempo, constância, dia da semana e desempenho por livro.
import { JANELAS } from "../config.js";
import { lidasDoLivro, paginasPorDia, ritmoMinPag, sequencia } from "../dados.js";
import { D, S, renderizar } from "../estado.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { $, h } from "../../lib/dom.js";
import { hm, n1, plural } from "../../lib/formato.js";
import { mediana } from "../../lib/estat.js";
import { NO_DIA, caixaResumo } from "../../lib/resumo.js";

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
  const velPagHora = minInformados > 0 ? (pagComMin / minInformados) * 60 : (ritmoPad > 0 ? 60 / ritmoPad : 0);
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

  $("resumo").textContent = `${totPagJan} páginas em ${S.janAnalise > 0 ? `${S.janAnalise} dias` : "todo o histórico"} · ${hm(minTotais)} · ${plural(seqAtual, "dia seguido", "dias seguidos")}`;

  const seletor = [
    h("div", { class: "filtro" }, "Janela de análise"),
    h("div", { class: "chips", role: "group", "aria-label": "Janela de análise" },
      JANELAS.map(([d, rot]) => h("button", { type: "button", class: "chip", "aria-pressed": String(d === S.janAnalise), onclick: () => { S.janAnalise = d; renderizar(); } }, rot))),
  ];

  const cardRitmo = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Ritmo, tempo e constância"),
    h("div", { class: "l-grade" },
      h("div", { class: "l-st" }, h("b", {}, String(totPagJan)), h("span", {}, "Páginas lidas")),
      h("div", { class: "l-st" }, h("b", {}, (minInformados === 0 && minEstimados > 0 ? "~" : "") + hm(minTotais)), h("span", {}, "Tempo total")),
      h("div", { class: "l-st" }, h("b", {}, velPagHora > 0 ? n1(velPagHora) + " p/h" : "—"), h("span", {}, "Velocidade média")),
      h("div", { class: "l-st" }, h("b", {}, `${diasAtivos}/${diasJan}`), h("span", {}, "Dias ativos")),
      h("div", { class: "l-st" }, h("b", {}, n1(totPagJan / diasJan)), h("span", {}, "Págs./dia (jan.)")),
      h("div", { class: "l-st" }, h("b", {}, medPagArr.length ? n1(mediana(medPagArr)) : "—"), h("span", {}, "Mediana/dia")),
      h("div", { class: "l-st" }, h("b", {}, String(seqAtual)), h("span", {}, "Sequência atual"))),
    h("div", { class: "l-sub" }, `Tempo informado: ${hm(minInformados)} · Tempo estimado: ${hm(minEstimados)} · Ritmo base: ${n1(ritmoPad)} min/pág.` + (medPagArr.length ? " A mediana/dia considera apenas os dias com registro." : "") + (minInformados > 0 && infSess < 5 ? " Velocidade estimada a partir de poucas sessões — sujeita a variação." : "")));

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
        `~${hm(x.minLiv)}`,
        x.ultData ? `última: ${fmt(x.ultData)}` : "sem sessão",
      ];
      if (x.metaLiv) detalhesLiv.push(`prazo: ${fmt(x.metaLiv.inicio)}–${fmt(x.metaLiv.fim)}`);
      if (x.l.nota != null) detalhesLiv.push(`nota: ${x.l.nota}`);
      return h("div", { class: "l-livro-lin" },
        h("div", { class: "l-livro-topo" },
          h("span", { class: "l-livro-tit" }, x.l.titulo, " ", h("span", { class: "pill tipo" }, x.l.status)),
          h("span", { class: "l-livro-pct" + (x.pct >= 100 ? " up" : "") }, x.pct + "%")),
        h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(x.pct), "data-bg": x.pct >= 100 ? "var(--ok)" : "var(--primary)" })),
        h("div", { class: "l-sub" }, detalhesLiv.join(" · ")));
    }) : h("p", { class: "vazio" }, "Nenhum livro cadastrado na estante."));

  // Resumo em palavras: o que os números querem dizer, sem cobrança
  const janela = S.janAnalise > 0 ? `nos últimos ${S.janAnalise} dias` : "em todo o histórico";
  const frases = [totPagJan > 0 ? `Você leu ${plural(totPagJan, "página", "páginas")} ${janela}, em ${plural(diasAtivos, "dia", "dias")} de leitura.` : `Ainda não há leitura registrada ${janela}.`];
  const melhorDia = medSem.indexOf(Math.max(...medSem));
  if (diasAtivos >= 3 && medSem[melhorDia] > 0) frases.push(`Você costuma ler mais ${NO_DIA[melhorDia]}.`);
  return [...seletor, caixaResumo(frases), cardRitmo, cardSem, cardLivros].filter(Boolean);
}
