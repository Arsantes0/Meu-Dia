// Aba Análises: panorama, recorrência, carga por grupo e gargalos.
import { EM_BREVE, ESCOPOS_AN } from "../config.js";
import { ehManut, ehRotina, feitaHoje, rotuloRepete, situacao } from "../dados.js";
import { abrirEdicao } from "../edicao.js";
import { concluir } from "../acoes.js";
import { D, S, renderizar } from "../estado.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { proximaDe } from "../../lib/repeticao.js";
import { $, h } from "../../lib/dom.js";
import { plural } from "../../lib/formato.js";
import { caixaResumo, pendenteHa } from "../../lib/resumo.js";

// nas análises "pendente" = data já passada (o que vence hoje tem contagem própria, sem contar duas vezes)
const atrasada = (t) => t.status !== "Feito" && Boolean(t.venc) && t.venc < D.hoje;

const filtraEscopoAn = (lista) => lista.filter((t) => S.anEscopo === "pontuais" ? !t.ciclo : S.anEscopo === "rotina" ? ehRotina(t) : S.anEscopo === "manut" ? ehManut(t) : true);

function barraEstados(lista) {
  const abertas = lista.filter((t) => t.status !== "Feito");
  const atras = abertas.filter(atrasada).length;
  const hojeC = abertas.filter((t) => t.venc === D.hoje).length;
  const emDia = abertas.filter((t) => t.venc && t.venc > D.hoje).length;
  const semData = abertas.filter((t) => !t.venc).length;
  const feitas = lista.filter((t) => t.status === "Feito").length;
  const tot = lista.length || 1;
  const segs = [
    [atras, "an-s-bad", "Pendentes"],
    [hojeC, "an-s-warn", "Vencem hoje"],
    [emDia, "an-s-ok", "Em dia"],
    [semData, "an-s-none", "Sem data"],
    [feitas, "an-s-ok", "Feitas"],
  ].filter(([n]) => n > 0);
  return h("div", { class: "an-barra", role: "img", "aria-label": segs.map(([n, , r]) => `${r}: ${n}`).join(", ") },
    segs.map(([n, cls, r]) => h("i", { class: cls, "data-flex": String(n), "data-w": String(Math.max(3, Math.round((n / tot) * 100))), title: `${r}: ${n}` })));
}

function blocoGrupoAn(titulo, rows) {
  if (!rows.length) return h("div", { class: "an-bloco" }, h("div", { class: "an-topo" }, h("b", {}, titulo)), h("div", { class: "an-sub" }, "Sem dados neste recorte."));
  const mx = Math.max(1, ...rows.map((x) => x.total));
  return h("div", { class: "an-bloco" },
    h("div", { class: "an-topo" }, h("b", {}, titulo), h("span", { class: "mut" }, "abertas · pendentes")),
    rows.map((r) => {
      const pAtras = r.total ? Math.round((r.atrasadas / r.total) * 100) : 0;
      const pAberta = r.total ? Math.max(0, Math.round(((r.abertas - r.atrasadas) / r.total) * 100)) : 0;
      return h("div", { class: "an-bloco" },
        h("div", { class: "an-topo" },
          h("span", {}, h("b", {}, r.nome), " ", h("span", { class: "mut" }, `(${r.total})`)),
          h("span", {}, `${r.abertas} em aberto · `, h("b", { class: r.atrasadas ? "down" : "" }, `${r.atrasadas} pendentes`))),
        h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(Math.round((r.total / mx) * 100)), "data-bg": r.atrasadas ? "var(--pend)" : "var(--primary)" })),
        r.total ? h("div", { class: "an-barra", "aria-hidden": "true" },
          r.atrasadas ? h("i", { class: "an-s-bad", "data-flex": String(r.atrasadas), "data-w": String(pAtras) }) : null,
          r.abertas > r.atrasadas ? h("i", { class: "an-s-warn", "data-flex": String(r.abertas - r.atrasadas), "data-w": String(pAberta) }) : null,
          r.feitas ? h("i", { class: "an-s-ok", "data-flex": String(r.feitas), "data-w": String(Math.max(0, 100 - pAtras - pAberta)) }) : null) : null);
    }));
}

export function telaAnalises() {
  const base = filtraEscopoAn(D.tarefas);
  const abertas = base.filter((t) => t.status !== "Feito");
  const atras = abertas.filter(atrasada);
  const hojeVenc = abertas.filter((t) => t.venc === D.hoje);
  const breve = abertas.filter((t) => t.venc && t.venc > D.hoje && dias(D.hoje, t.venc) <= EM_BREVE);
  const semData = abertas.filter((t) => !t.venc);
  const feitas = base.filter((t) => t.status === "Feito");
  const feitasHoje = D.tarefas.filter(feitaHoje);
  const noDia = D.tarefas.filter((t) => t.meuDia === D.hoje);
  const nunca = abertas.filter((t) => !t.ultima);

  $("resumo").textContent = `${base.length} tarefas no recorte · ${abertas.length} em aberto · ${plural(atras.length, "pendente", "pendentes")}`;

  const seletor = [
    h("div", { class: "filtro" }, "Recorte analítico"),
    h("div", { class: "chips", role: "group", "aria-label": "Recorte analítico" },
      ESCOPOS_AN.map(([k, rot]) => h("button", { type: "button", class: "chip", "aria-pressed": String(k === S.anEscopo), onclick: () => { S.anEscopo = k; renderizar(); } }, rot))),
  ];

  const cardResumo = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Panorama e prazos"),
    h("div", { class: "an-grade" },
      h("div", { class: "an-st" }, h("b", {}, String(abertas.length)), h("span", {}, "Em aberto")),
      h("div", { class: "an-st" }, h("b", { class: atras.length ? "down" : "" }, String(atras.length)), h("span", {}, "Pendentes")),
      h("div", { class: "an-st" }, h("b", {}, String(hojeVenc.length)), h("span", {}, "Vencem hoje")),
      h("div", { class: "an-st" }, h("b", {}, String(breve.length)), h("span", {}, `Próx. ${EM_BREVE} dias`)),
      h("div", { class: "an-st" }, h("b", {}, String(semData.length)), h("span", {}, "Sem data")),
      h("div", { class: "an-st" }, h("b", {}, String(feitas.length)), h("span", {}, "Concluídas"))),
    barraEstados(base),
    h("div", { class: "leg" },
      h("span", {}, h("i", { class: "dot an-s-bad" }), `Pendentes (${atras.length})`),
      h("span", {}, h("i", { class: "dot an-s-warn" }), `Hoje (${hojeVenc.length})`),
      h("span", {}, h("i", { class: "dot an-s-ok" }), `Em dia / Feitas (${emDiaOrFeitasCount(abertas, feitas)})`),
      h("span", {}, h("i", { class: "dot an-s-none" }), `Sem data (${semData.length})`)),
    h("div", { class: "an-sub" }, `Concluídas hoje: ${feitasHoje.length} · No Meu dia hoje: ${noDia.length} · Nunca concluídas (em aberto): ${nunca.length}`));

  // Recorrência e ciclos
  const ciclos = new Map();
  for (const t of base) if (t.ciclo > 0) {
    const rot = rotuloRepete(t);
    const cur = ciclos.get(rot) || { nome: rot, total: 0, atrasadas: 0 };
    cur.total++; if (atrasada(t)) cur.atrasadas++;
    ciclos.set(rot, cur);
  }
  const pontCount = base.filter((t) => !t.ciclo).length;
  const rotCount = base.filter(ehRotina).length;
  const manCount = base.filter(ehManut).length;
  const cardCiclos = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Recorrência e cadência"),
    h("div", { class: "an-tags" },
      h("span", { class: "an-tag" }, `Uma vez só: ${pontCount}`),
      h("span", { class: "an-tag" }, `Rotina (1–6d): ${rotCount}`),
      h("span", { class: "an-tag" }, `Manutenção (7d+): ${manCount}`)),
    ciclos.size ? h("div", { class: "an-bloco" },
      h("div", { class: "an-topo" }, h("b", {}, "Distribuição por ciclo"), h("span", { class: "mut" }, "total · pendentes")),
      h("div", { class: "an-tags" }, [...ciclos.values()].sort((a, b) => b.total - a.total).map((c) =>
        h("span", { class: "an-tag" }, `${c.nome}: ${c.total}${c.atrasadas ? ` (${c.atrasadas} pend.)` : ""}`))))
      : h("div", { class: "an-sub" }, "Nenhuma tarefa recorrente neste recorte."));

  // Planejamento da semana: onde caem os próximos vencimentos (7 dias), dia por dia
  const fim = somaDias(D.hoje, 6); // 7 dias contando hoje
  const nomesDia = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const contagem = new Array(7).fill(0);
  let totalSemana = 0;
  for (const t of abertas) {
    const vistos = [];
    // começa no vencimento agendado; regra semanal atrasada ou sem data parte de hoje
    let cur = t.venc && t.venc >= D.hoje ? t.venc : t.repete ? proximaDe(t, somaDias(D.hoje, -1)) : null;
    const repetida = Boolean(t.repete) || t.ciclo > 0;
    for (let i = 0; i < 40 && cur && cur <= fim; i++) { vistos.push(cur); cur = repetida ? proximaDe(t, cur) : null; }
    for (const d of vistos) { contagem[new Date(d + "T00:00:00Z").getUTCDay()]++; totalSemana++; }
  }
  const cardSemana = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Próximos 7 dias por dia da semana"),
    totalSemana
      ? h("div", { class: "an-grade" }, contagem.map((n, i) => h("div", { class: "an-st" },
          h("b", {}, String(n)), h("span", {}, nomesDia[i]))))
      : h("div", { class: "an-sub" }, "Nenhum vencimento previsto para os próximos 7 dias neste recorte."),
    totalSemana ? h("div", { class: "an-sub mut" }, `${plural(totalSemana, "vencimento", "vencimentos")} previsto(s) entre ${fmt(D.hoje)} e ${fmt(fim)} · tarefas repetidas contam cada nova execução.`) : null);

  // Quebra por Prioridade, Tipo e Cômodo
  const agrega = (lista, chaveFn) => {
    const mp = new Map();
    for (const t of lista) {
      for (const k of chaveFn(t)) {
        const cur = mp.get(k) || { nome: k, total: 0, abertas: 0, atrasadas: 0, feitas: 0 };
        cur.total++;
        if (t.status === "Feito") cur.feitas++; else cur.abertas++;
        if (atrasada(t)) cur.atrasadas++;
        mp.set(k, cur);
      }
    }
    return [...mp.values()].sort((a, b) => b.atrasadas - a.atrasadas || b.abertas - a.abertas || a.nome.localeCompare(b.nome, "pt-BR"));
  };
  const prioRows = agrega(base, (t) => [t.prioridade || "Sem prioridade"]);
  const tipoRows = agrega(base, (t) => [t.tipo || "Sem tipo"]);
  const comodoRows = agrega(base, (t) => (t.comodos && t.comodos.length ? t.comodos : ["Sem cômodo"]));

  // Um cartão para cada recorte (antes eram três blocos dentro de um só cartão)
  const cartaoGrupo = (titulo, rows) => h("div", { class: "card" }, h("h2", { class: "u-mt0" }, titulo), blocoGrupoAn("Abertas e pendentes", rows));
  const cardsGrupos = [
    cartaoGrupo("Carga por prioridade", prioRows),
    cartaoGrupo("Carga por tipo", tipoRows),
    cartaoGrupo("Carga por cômodo (tarefa com vários cômodos conta em cada um)", comodoRows),
  ];

  // Gargalos: maior atraso ou nunca feitas em aberto
  const gargalos = abertas
    .map((t) => ({ t, s: situacao(t) }))
    .filter(({ t, s }) => s.restantes != null && s.restantes < 0 || !t.ultima)
    .sort((a, b) => ((a.s.restantes ?? 0) - (b.s.restantes ?? 0)) || String(a.t.ultima || "").localeCompare(String(b.t.ultima || "")))
    .slice(0, 8);

  const cardGargalos = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Gargalos e nunca concluídas"),
    gargalos.length ? gargalos.map(({ t, s }) => {
      const partes = [];
      if (s.restantes != null && s.restantes < 0) partes.push(pendenteHa(-s.restantes));
      if (!t.ultima) partes.push("nunca concluída");
      else partes.push(`última: ${fmt(t.ultima)}`);
      if (t.tipo) partes.push(t.tipo);
      if (t.comodos?.length) partes.push(t.comodos.join(", "));
      return h("div", { class: "an-lista-item" },
        h("div", { class: "corpo" },
          h("div", { class: "an-lista-nome" }, t.nome),
          h("div", { class: "an-lista-meta" }, partes.join(" · "))),
        h("span", { class: "an-lista-acoes" }, [
          t.status !== "Feito" ? h("button", { type: "button", class: "btn peq", disabled: t.pend ? "" : false, onclick: () => concluir(t.id) }, "Concluir") : null,
          h("button", { type: "button", class: "btn sec peq", onclick: () => { S.aba = "hoje"; abrirEdicao(t.id); } }, "Abrir"),
        ].filter(Boolean)));
    }) : h("p", { class: "vazio" }, "Nenhuma tarefa pendente ou à espera da primeira conclusão neste recorte."),
    h("div", { class: "an-aviso" }, "Nota metodológica: a base de tarefas guarda a última conclusão e o vencimento atual, sem histórico de conclusões anteriores nem tempo por tarefa."));

  // Resumo em palavras: o que os números querem dizer, sem cobrança
  const frases = [
    atras.length ? `${plural(atras.length, "tarefa está", "tarefas estão")} com a data já passada. Vale reagendar ou escolher uma para fazer hoje.` : "Nenhuma tarefa está com a data passada. O que está aberto cabe no calendário.",
    feitasHoje.length ? `Hoje você já concluiu ${plural(feitasHoje.length, "tarefa", "tarefas")}.` : hojeVenc.length ? `${plural(hojeVenc.length, "tarefa vence", "tarefas vencem")} hoje.` : "Nada vence hoje.",
  ];
  return [...seletor, caixaResumo(frases), cardResumo, cardCiclos, cardSemana, ...cardsGrupos, cardGargalos].filter(Boolean);
}
const emDiaOrFeitasCount = (abertas, feitas) => abertas.filter((t) => t.venc && t.venc > D.hoje).length + feitas.length;
