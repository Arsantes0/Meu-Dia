// ui-memoria.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { linhaDoTempo, marcosPessoais, montarMarkdown } from "./arquivo.js";
import { baixarArquivo } from "../lib/exportar.js";
import { h } from "../lib/dom.js";
import { hojeBR, dias } from "../lib/datas.js";
import { D } from "./estado.js";

function streaksCard(s, extras) {
  s = s || {}; extras = extras || {};
  const fmtAgo = (iso) => {
    if (!iso) return "sem registro recente";
    const n = dias(String(iso), hojeBR());
    return n <= 0 ? "ocorreu hoje" : n === 1 ? "ontem" : "há " + n + " dias";
  };
  const itens = [
    { nome: "Leitura", n: s.leitura || 0, un: "dias seguidos", cor: "area-leitura", ex: extras.leitura, unRec: "recorde do ano" },
    { nome: "Estudo", n: s.estudo || 0, un: "dias seguidos", cor: "area-estudo", ex: extras.estudo, unRec: "recorde do ano" },
    { nome: "Tempo", n: s.tempo || 0, un: "dias seguidos", cor: "area-tempo", ex: extras.tempo, unRec: "recorde do ano" },
    { nome: "Pedal", n: s.pedal || 0, un: "semanas com saída", cor: "area-pedal", ex: extras.pedal, unRec: "recorde do ano" },
  ];
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Sequências atuais"),
    h("p", { class: "mut" }, "Por quantos dias (ou semanas) cada hábito segue vivo — a folga semanal já é considerada (1 dia livre a cada 7 não quebra a corrente). O recorde do ano fica como referência."),
    h("div", { class: "streak-grid" }, ...itens.map((x) => {
      const ex = x.ex || {};
      const rec = typeof ex.melhor === "number" && ex.melhor > 0 ? ex.melhor : null;
      const ult = ex.ultimo || null;
      const rodape = (rec !== null ? x.unRec + ": " + rec + " · " : "") + "última vez " + fmtAgo(ult);
      return h("div", { class: "streak " + x.cor },
        h("b", {}, x.n), h("span", {}, x.un + " · " + x.nome),
        h("span", { class: "streak-extra mut" }, rodape));
    }))
  );
}

/** Memória (Fase 14): linha do tempo de 12 meses + marcos pessoais + exportação fiel à tela. */
let arqMesSel = null; // mês aberto na memória de 12 meses
function arquivoBloco() {
  const hoje = hojeBR();
  const tl = linhaDoTempo(D.dados || {}, hoje);
  const marcos = marcosPessoais(D.dados || {}, hoje);
  const minFmt = (m) => (m >= 60 ? Math.round(m / 60) + "h" : m + "m");
  const celMes = (m) => {
    const chips = [];
    if (m.minTempo > 0) chips.push(["⏱️", minFmt(m.minTempo)]);
    if (m.paginas > 0) chips.push(["📄", Math.round(m.paginas) + "pág"]);
    if (m.minEstudo > 0) chips.push(["🧠", minFmt(m.minEstudo)]);
    if (m.km > 0) chips.push(["🚲", (Math.round(m.km * 10) / 10) + "km"]);
    if (m.tarefas > 0) chips.push(["✅", m.tarefas + " tarefas"]);
    const partes = chips.map(([ic, vl]) => ic + " " + vl);
    return h("button", {
      type: "button", "aria-pressed": String(arqMesSel === m.rotulo), "data-mes": m.rotulo,
      onclick: (ev) => { arqMesSel = arqMesSel === m.rotulo ? null : m.rotulo; ev.currentTarget.parentElement.querySelectorAll(".arq-mes").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mes === arqMesSel))); mostrarMes(); },
      class: "arq-mes" + (m.ativo ? " arq-atv" : "") + (m.destaque ? " arq-dest" : ""),
      title: m.rotulo + ": " + (partes.join(" · ") || "sem registros"),
      "aria-label": m.rotulo + ": " + (partes.join(" · ") || "sem registros") + (m.destaque ? " (mês mais ativo)" : ""),
    },
      h("span", { class: "arq-rot" }, m.rotulo.split("/")[0]),
      ...chips.slice(0, 3).map(([ic, vl]) => h("span", { class: "arq-vl" }, ic + " " + vl)),
      ...(m.destaque && m.ativo ? [h("span", { class: "arq-badge" }, "mais ativo")] : [])
    );
  };
  const temAlgo = tl.some((m) => m.ativo);
  const detalhe = h("div", { class: "arq-detalhe", "aria-live": "polite" });
  function mostrarMes() {
    const m = tl.find((x) => x.rotulo === arqMesSel);
    detalhe.hidden = !m;
    if (!m) return detalhe.replaceChildren();
    const linhas = [["⏱️ Tempo", m.minTempo > 0 && minFmt(m.minTempo)], ["📄 Páginas", m.paginas > 0 && Math.round(m.paginas)], ["🧠 Estudo", m.minEstudo > 0 && minFmt(m.minEstudo)], ["🚲 Pedal", m.km > 0 && (Math.round(m.km * 10) / 10) + " km"], ["✅ Tarefas", m.tarefas > 0 && m.tarefas]].filter((l) => l[1]);
    detalhe.replaceChildren(h("b", {}, m.rotulo), ...(linhas.length ? linhas.map(([n, v]) => h("div", { class: "arq-lin" }, h("span", {}, n), h("b", {}, String(v)))) : [h("p", { class: "mut" }, "Sem registros neste mês.")]));
  }
  mostrarMes();
  const listaMarcos = h("ul", { class: "arq-marcos" },
    ...marcos.map((mk) => h("li", {},
      mk.icone + " ", h("b", {}, mk.titulo), " — ",
      String(typeof mk.valor === "number" && mk.valor % 1 !== 0 ? (Math.round(mk.valor * 10) / 10) : mk.valor),
      mk.detalhe ? " " + mk.detalhe : "")));
  return h("div", { class: "card foco-col arq-card" },
    h("h2", { class: "u-mt0" }, "Memória dos últimos 12 meses"),
    h("p", { class: "mut" }, "Seus dias condensados mês a mês — os mesmos números que as áreas mostram."),
    h("div", { class: "arq-timeline" }, ...tl.map(celMes)),
    h("p", { class: "mut" }, "Toque em um mês para ver todos os números."),
    detalhe,
    ...(temAlgo
      ? [h("p", { class: "mut" }, "O mês destacado é o com mais frentes ativas — referência pessoal, sem comparação externa.")]
      : [h("p", { class: "mut" }, "Ainda sem registros nesta janela — os meses vão aparecendo conforme você marca.")]),
    h("h3", { class: "u-mt0" }, "Marcos pessoais"),
    ...(marcos.length
      ? [listaMarcos]
      : [h("p", { class: "mut" }, "Os marcos nascem conforme os dados existem — nada é inventado.")]),
    h("div", { class: "ck-botoes" },
      h("button", {
        type: "button", class: "btn peq",
        onclick: () => {
          const md = montarMarkdown(D.dados || {}, hojeBR());
          baixarArquivo(new Blob([md], { type: "text/markdown;charset=utf-8" }), "meu-dia-memoria-" + hojeBR() + ".md", "text/markdown;charset=utf-8");
        }
      }, "Baixar memória (.md)")),
    h("p", { class: "mut" }, "O arquivo sai com exatamente esta tabela e os marcos acima. Exportação completa (ZIP/CSV/JSON): página Dados.")
  );
}

// Detalhes colapsável que lembra o estado aberto/fechado entre visitas (localStorage)
function detalheMemoria(chave, titulo, filhos, abertoInicialmente) {
  let aberto = !!abertoInicialmente;
  try {
    const salvo = localStorage.getItem("foco_det_" + chave);
    if (salvo !== null) aberto = salvo === "1";
  } catch {}
  return h("details", {
    class: "mais-foco", open: aberto ? "" : false,
    ontoggle: (e) => { try { localStorage.setItem("foco_det_" + chave, e.currentTarget.open ? "1" : "0"); } catch {} }
  }, h("summary", {}, titulo), ...filhos);
}



export { streaksCard, arquivoBloco, detalheMemoria };
