// Aba Plano: revisões pendentes, calendário de 14 dias e prazos.
import { avaliarRevisao, estaRevisando } from "../acoes.js";
import { DSEM } from "../config.js";
import { corMateria, estadoPrazo, nomeDia, pendentesRev } from "../dados.js";
import { D, IDX, S } from "../estado.js";
import { painelBarema } from "../barema.js";
import { painelFrentes } from "../frentes.js";
import { painelMestrado } from "../mestrado.js";
import { alternaAval, painelNota, regua, tag } from "../ui.js";
import { dias, somaDias } from "../../lib/datas.js";
import { $, detalhes, h } from "../../lib/dom.js";
import { hm, plural } from "../../lib/formato.js";

export function telaPlano() {
  const pend = pendentesRev(), atrasTotal = pend.filter((a) => a.prox < D.hoje).length;
  const secPend = h("div", { class: "painel" }, h("div", { class: "topo" }, h("span", { class: "tit" }, "Revisões pendentes"), h("span", { class: "pill " + (pend.length ? "warn" : "ok") }, String(pend.length))),
    pend.length ? pend.map((a) => { const atraso = dias(a.prox, D.hoje);
      return h("div", { class: "rev-lin" }, h("i", { class: "faixa", style: `background:${corMateria(a.materia)}` }),
        h("div", { class: "corpo" }, h("div", { class: "nome" }, a.titulo), h("div", { class: "meta" }, `${a.materia || "Sem matéria"} · ${atraso ? `pendente há ${plural(atraso, "dia", "dias")}` : "hoje"}`)),
        h("button", { class: "btn peq", disabled: estaRevisando(a.id), "aria-expanded": String(S.avalId === a.id), onclick: () => alternaAval(a.id) }, estaRevisando(a.id) ? "Salvando…" : "Revisei"),
        S.avalId === a.id ? painelNota(a, (n, m) => avaliarRevisao(a, n, m), true) : null); })
      : h("p", { class: "vazio" }, "✅ Nenhuma revisão pendente."));
  // calendário dos próximos 14 dias: revisões e prazos
  const ev = {};
  for (const a of D.assuntos) {
    if (a.status === "Dominado") continue;
    if (a.prox && a.prox > D.hoje) (ev[a.prox] ||= []).push({ t: "rev", a });
    if (a.prazo && a.prazo >= D.hoje) (ev[a.prazo] ||= []).push({ t: "prazo", a });
  }
  const dd = Array.from({ length: 14 }, (_, i) => somaDias(D.hoje, i));
  const cal = h("div", { class: "cal", role: "img", "aria-label": "Calendário dos próximos 14 dias" }, dd.map((d) => {
    const evs = ev[d] || [];
    const nRev = evs.filter((e) => e.t === "rev").length + (d === D.hoje ? pend.length : 0);
    const nPz = evs.filter((e) => e.t === "prazo").length;
    const n = nRev + nPz;
    const rot = `${nomeDia(d)}: ${plural(nRev, "revisão", "revisões")}${nPz ? ` e ${plural(nPz, "prazo", "prazos")}` : ""}`;
    return h("div", { class: "cal-d" + (d === D.hoje ? " hoje" : "") + (n ? " tem" : ""), title: rot, "aria-label": rot },
      h("span", {}, DSEM[new Date(d + "T12:00:00").getDay()]), h("b", {}, d.slice(8)),
      nRev ? h("i", { class: "cal-rv" }, String(nRev)) : null,
      nPz ? h("i", { class: "cal-pz" }, String(nPz)) : null);
  }));
  const diasComEv = dd.filter((d) => ev[d]);
  const agenda = h("div", { class: "painel" }, h("div", { class: "topo" }, h("span", { class: "tit" }, "Próximos 14 dias")), cal,
    h("p", { class: "mut" }, "Cada dia mostra quantas revisões estão agendadas; os prazos aparecem separados, em azul."),
    atrasTotal > 0 ? h("p", { class: "meta" }, tag("pend", `${atrasTotal} ${atrasTotal === 1 ? "revisão está vencida" : "revisões estão vencidas"} — comece por elas na lista acima.`)) : null,
    diasComEv.length ? diasComEv.map((d) => h("div", { class: "ag-dia" }, h("div", { class: "ag-d" }, nomeDia(d)),
      ev[d].map((e) => h("div", { class: "ag-it" }, h("span", { class: "ag-ic" }, e.t === "rev" ? "🔁" : "🎯"), h("span", { class: "ag-t" }, e.a.titulo, h("small", {}, ` · ${e.t === "rev" ? "revisão" : "prazo"}${e.a.materia ? " · " + e.a.materia : ""}`))))))
      : h("p", { class: "vazio" }, "Nada agendado. Registre sessões de estudo para as revisões entrarem aqui."));
  // prazos com o ritmo necessário
  const comPrazo = D.assuntos.filter((a) => a.prazo && a.status !== "Dominado").sort((a, b) => a.prazo.localeCompare(b.prazo));
  const secPrazos = comPrazo.length ? h("div", { class: "painel" }, h("div", { class: "topo" }, h("span", { class: "tit" }, "Prazos")),
    comPrazo.map((a) => { const min = IDX.assunto[a.id] || 0, d = dias(D.hoje, a.prazo), pz = estadoPrazo(a), falta = a.meta ? Math.max(0, a.meta - min) : null;
      return h("div", { class: "prazo-lin" }, h("div", { class: "topo" }, h("div", { class: "nome" }, a.titulo), tag(pz[0], pz[1])),
        a.meta ? [regua((min / a.meta) * 100, "var(--primary)"), h("div", { class: "meta" }, falta === 0 ? `✅ Meta de tempo cumprida (${hm(min)})` : d < 0 ? `Faltaram ${hm(falta)} de ${hm(a.meta)}` : `${hm(min)} de ${hm(a.meta)} · precisa de ${hm(Math.ceil(falta / (d + 1)))}/dia`)] : null,
        a.metaItens ? [regua(((a.feitos || 0) / a.metaItens) * 100, "var(--ok)"), h("div", { class: "meta" }, ritmoItens(a, d))] : null,
        projEl(a, d),
        !a.meta && !a.metaItens ? h("div", { class: "meta" }, "Defina uma meta de tempo ou de itens no assunto para ver o ritmo necessário.") : null); })) : null;
  // Ordem pelo fluxo real de uso (Fase 5): agenda → prazos → revisões → metas → autoavaliação → como funciona
  return [agenda, secPrazos, secPend, painelMestrado(), painelFrentes(), painelBarema(), curva()];
}
// ritmo necessário para a meta por contagem (por dia; por semana quando o prazo está longe)
function ritmoItens(a, d) {
  const un = a.unidade || "itens", feitos = a.feitos || 0, falta = Math.max(0, a.metaItens - feitos);
  if (falta === 0) return `✅ ${feitos} ${un} concluídos`;
  if (d < 0) return `Faltaram ${falta} de ${a.metaItens} ${un}`;
  const ritmo = d >= 14 ? `${Math.ceil(falta / ((d + 1) / 7))} por semana` : `${Math.ceil(falta / (d + 1))} por dia`;
  return `${feitos} de ${a.metaItens} ${un} · precisa de ${ritmo}`;
}
// Projeção até o prazo pelo ritmo atual (média de minutos desde a primeira sessão do assunto):
// mostra "~X% até lá" — o contraponto motivacional ao ritmo necessário.
function projEl(a, d) {
  if (!a.meta || d < 0) return null;
  const sess = (D.sessoes || []).filter((s) => s.assunto === a.id);
  if (!sess.length) return null;
  let primeiro = null, total = 0;
  for (const s of sess) {
    const dt = String(s.data || "").slice(0, 10);
    if (!dt) continue;
    if (!primeiro || dt < primeiro) primeiro = dt;
    total += Number(s.minutos) || 0;
  }
  if (!primeiro || total <= 0) return null;
  const decorridos = Math.max(1, dias(primeiro, D.hoje) + 1); // dias corridos desde a 1ª sessão (contando hoje)
  const media = total / decorridos;
  const restante = Math.max(0, d + 1); // dias disponíveis até o prazo (contando hoje)
  const proj = Math.min(a.meta, total + media * restante);
  const pct = Math.round((proj / a.meta) * 100);
  const frase = pct >= 100
    ? `✅ No ritmo atual (~${Math.round(media)} min/dia), fecha a meta antes do prazo`
    : `📈 No ritmo atual (~${Math.round(media)} min/dia): chega a ~${pct}% até o prazo`;
  return h("div", { class: "meta" }, frase);
}

// como as revisões são agendadas
function curva() {
  return detalhes("como", "Como funcionam as revisões", [
    h("p", { class: "meta" }, "Ao registrar a primeira sessão de um assunto, a revisão é marcada para o dia seguinte. Em cada revisão você avalia o seu desempenho, e é isso que define o intervalo até a próxima:"),
    h("div", { class: "intervalos" }, [["😵 Errei", "volta para 1 dia e o assunto fica marcado como difícil"], ["😓 Difícil", "intervalo cresce só um pouco (~20%)"], ["🙂 Bom", "intervalo × facilidade do assunto (começa em 2,5)"], ["😎 Fácil", "cresce mais e o assunto passa a ser revisado com menos frequência"]].map(([t, d]) => h("div", { class: "meta" }, h("b", {}, t), " — " + d))),
    h("p", { class: "meta" }, "Cada assunto tem a própria facilidade: quem você acerta sempre espaça rápido; o que você erra volta com frequência. Revisão feita com atraso e bem avaliada conta a seu favor. Marque o assunto como Dominado para encerrar as revisões dele.")]);
}
