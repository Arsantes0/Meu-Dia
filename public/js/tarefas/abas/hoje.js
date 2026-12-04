// Aba Tarefas: atrasadas, vencem hoje, concluídas e listas recolhidas.
import { concluir, desfazer } from "../acoes.js";
import { ehManut, ehRotina, feitaHoje, nomeCiclo } from "../dados.js";
import { btnEditar, formEditar } from "../edicao.js";
import { D, S } from "../estado.js";
import { btnDia, btnPular } from "../ui.js";
import { dias, fmt } from "../../lib/datas.js";
import { $, abertos, h } from "../../lib/dom.js";
import { plural } from "../../lib/formato.js";

export function itemHoje(t) {
  if (S.editId === t.id) return formEditar(t);
  const feito = feitaHoje(t) || t.status === "Feito";
  const antiga = t.status === "Feito" && !feitaHoje(t);
  const cls = { Alta: "alta", "Média": "media", Baixa: "baixa" }[t.prioridade];
  const fazendo = !feito && t.status === "Fazendo";
  let prazo = null;
  if (!feito && t.venc) {
    const r = dias(D.hoje, t.venc);
    prazo = r < 0 ? h("span", { class: "prazo atraso" }, `${plural(-r, "dia", "dias")} de atraso (${fmt(t.venc)})`)
      : r === 0 ? h("span", { class: "prazo hoje" }, "vence hoje") : h("span", {}, "vence " + fmt(t.venc));
  }
  const resto = [t.tipo, ...t.comodos].filter(Boolean).join(" · ");
  return h("div", { class: "item" + (feito ? " feito" : "") + (fazendo ? " fazendo" : "") + (t.pend ? " pend" : "") },
    h("button", { class: "check", disabled: antiga || t.pend ? "" : false, "aria-label": (feito ? "Desfazer: " : "Concluir: ") + t.nome, onclick: () => (feito ? desfazer(t.id) : concluir(t.id)) }, feito ? "✓" : ""),
    h("div", { class: "corpo" },
      h("div", { class: "nome" }, t.nome),
      h("div", { class: "meta" },
        fazendo ? [h("span", { class: "pill andamento" }, "Em andamento"), " "] : null,
        h("span", { class: "pill tipo" }, t.ciclo ? "↻ " + nomeCiclo(t.ciclo) : "Pontual"), " ",
        t.prioridade ? h("span", { class: "pill " + cls }, t.prioridade) : null),
      prazo || resto || t.pend ? h("div", { class: "meta" }, prazo, prazo && resto ? " · " : null, resto, t.pend ? " · salvando…" : null) : null),
    h("div", { class: "acoes" }, S.aba === "dia" ? null : btnDia(t), btnPular(t), btnEditar(t)));
}

export function telaHoje() {
  const ordem = { Alta: 0, "Média": 1, Baixa: 2 };
  const andamento = (t) => (t.status === "Fazendo" ? 0 : 1);
  const ord = (a, b) => andamento(a) - andamento(b) || (ordem[a.prioridade] ?? 3) - (ordem[b.prioridade] ?? 3);
  const porVenc = (a, b) => andamento(a) - andamento(b) || a.venc.localeCompare(b.venc) || ord(a, b);
  const abertas = D.tarefas.filter((t) => t.status !== "Feito" && !feitaHoje(t));
  const atrasadas = abertas.filter((t) => t.venc && t.venc < D.hoje).sort(porVenc);
  const pontuais = atrasadas.filter((t) => !t.ciclo), rotina = atrasadas.filter(ehRotina), manut = atrasadas.filter(ehManut);
  const hoje = abertas.filter((t) => t.venc === D.hoje).sort((a, b) => andamento(a) - andamento(b) || (a.ciclo ? 1 : 0) - (b.ciclo ? 1 : 0) || ord(a, b));
  const feitas = D.tarefas.filter(feitaHoje);
  const proximas = abertas.filter((t) => t.venc && t.venc > D.hoje).sort(porVenc);
  const semData = abertas.filter((t) => !t.venc).sort(ord);
  const feitasAntes = D.tarefas.filter((t) => t.status === "Feito" && !feitaHoje(t));

  const total = hoje.length + feitas.length;
  const txtAtraso = atrasadas.length ? [pontuais.length ? plural(pontuais.length, "pontual atrasada", "pontuais atrasadas") : "", rotina.length ? `${rotina.length} de rotina em atraso` : "", manut.length ? `${manut.length} de manutenção em atraso` : ""].filter(Boolean).join(" · ") : "";
  $("resumo").textContent = total
    ? `${feitas.length} de ${total} tarefas de hoje concluídas` + (txtAtraso ? ` · ${txtAtraso}` : "")
    : txtAtraso || "Nenhuma tarefa para hoje.";

  const bloco = (titulo, lista) => (lista.length ? [h("h2", {}, titulo, h("small", {}, lista.length)), ...lista.map(itemHoje)] : []);
  const recolhido = (titulo, lista) => {
    if (!lista.length) return [];
    const aberto = abertos.has(titulo) || lista.some((t) => t.id === S.editId || t.status === "Fazendo");
    return [h("details", { open: aberto ? "" : false, ontoggle: (e) => { if (e.target.isConnected) e.target.open ? abertos.add(titulo) : abertos.delete(titulo); } },
      h("summary", {}, `${titulo} (${lista.length})`), ...lista.map(itemHoje))];
  };

  return [...bloco("Atrasadas pontuais", pontuais), ...bloco("Rotina em atraso", rotina), ...bloco("Manutenção em atraso", manut), ...bloco("Vence hoje", hoje), ...bloco("Concluídas hoje", feitas), ...recolhido("Sem data", semData), ...recolhido("Próximas", proximas), ...recolhido("Concluídas antes", feitasAntes)];
}
