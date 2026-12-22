// ui-diagnostico.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { $, h } from "../lib/dom.js";
import { hojeBR, dias, fmt } from "../lib/datas.js";
import { anunciar } from "../lib/aviso.js";

function numerosPorArea(m) {
  const linhas = [];
  let txt;
  txt = m.tempo.prod7 + " min nesta semana · " + m.tempo.ativos7 + " dia(s) com registro";
  if (m.tempo.delta !== null) txt += " · " + m.tempo.delta + "% vs semana anterior";
  linhas.push(["Tempo", txt]);
  txt = Math.round(m.leitura.taxa) + " pág/dia ativo · " + m.leitura.pag30 + " páginas em 30 dias";
  if (m.leitura.seq >= 2) txt += " · sequência atual de " + m.leitura.seq + " dia(s)";
  if (m.leitura.deltaPag !== null) txt += " · " + m.leitura.deltaPag + "% vs semana anterior";
  linhas.push(["Leitura", txt]);
  txt = m.estudo.minSemana + " min de estudo na semana · " + m.estudo.pend + " revisão(ões) pendente(s) · " + m.estudo.dom + " assunto(s) dominado(s)";
  if (m.estudo.deltaMin !== null) txt += " · " + (m.estudo.deltaMin >= 0 ? "+" : "") + m.estudo.deltaMin + " min vs mesmos dias da semana anterior";
  linhas.push(["Estudo", txt]);
  txt = m.tarefas.feitaSem + " concluída(s) em 7 dias · " + m.tarefas.atrasadas + " vencida(s) · rotina " + m.tarefas.rotinaEmDia + "/" + m.tarefas.rotinaTotal + " em dia";
  if (m.tarefas.deltaConcl !== null) txt += " · " + m.tarefas.deltaConcl + "% vs semana anterior";
  linhas.push(["Tarefas", txt]);
  txt = Math.round(m.pedal.kmCal) + " km nesta semana";
  if (m.pedal.meta) txt += " de " + m.pedal.meta + " km de meta";
  if (m.pedal.delta !== null) txt += " · " + m.pedal.delta + "% vs semana anterior";
  linhas.push(["Pedal", txt]);
  return linhas;
}
// ----- Diagnóstico para IA (texto enxuto, cópia/baixa/compartilha) -----
let ultimoResultado = null;
function textoDiagnostico(r) {
  r = r || {};
  const L = [];
  L.push("# Diagnóstico — Foco (Meu Dia)", "");
  L.push("Gerado em " + hojeBR() + ".", "");
  const res = r.resumo || {};
  L.push("## Resumo", "- Dia: " + (res.dia || "(sem dados)"), "- Semana: " + (res.semana || "(sem dados)"), "");
  if (r.prioridade) L.push("## Prioridade nº 1", "- " + r.prioridade.texto, "");
  const sec = (titulo, itens) => {
    L.push("## " + titulo, "");
    if (itens && itens.length) itens.forEach((i) => L.push("- " + (typeof i === "string" ? i : i.t)));
    else L.push("- (nada por aqui)");
    L.push("");
  };
  sec("Pontos fortes", r.forcas);
  sec("Pontos de atenção", r.atencao);
  sec("Foco para hoje", r.focoDia);
  sec("Foco para a semana", r.focoSemana);
  sec("Foco para o mês", r.focoMes);
  sec("Foco para o ano", r.focoAno);
  const pd = r.pendencias || {};
  L.push("## Pendências aguardando ação (" + (pd.total || 0) + ")");
  if (pd.total) {
    (pd.tarefas || []).forEach((x) => L.push("- Tarefa: " + x.nome + " (" + x.det + ")"));
    (pd.revisoes || []).forEach((x) => L.push("- Revisão: " + x.nome + " (" + x.det + ")"));
    (pd.rotinas || []).forEach((x) => L.push("- Rotina: " + x.nome + " (" + x.det + ")"));
    (pd.livros || []).forEach((x) => L.push("- Livro parado: " + x.nome + " (" + x.det + ")"));
  } else L.push("- Nenhuma pendência crítica.");
  L.push("");
  const sp = r.serieSemanal || {};
  if (Array.isArray(sp.rotulos) && sp.rotulos.length) {
    L.push("## Série semanal (semanas fechadas)", "| Semana | Tempo(min) | Leitura(pág) | Estudo(min) | Pedal(km) |", "|---|---|---|---|---|");
    sp.rotulos.forEach((rot, i) => {
      L.push("| " + rot + " | " + (sp.tempo[i] ?? "-") + " | " + (sp.leitura[i] ?? "-") + " | " + (sp.estudo[i] ?? "-") + " | " + (sp.pedal[i] ?? "-") + " |");
    });
    L.push("");
  }
  L.push("## Cada área, em números", "");
  (numerosPorArea(r.metricas || {}) || []).forEach(([nome, txt]) => L.push("- " + nome + ": " + txt));
  L.push("", "---", "Dados brutos completos disponíveis na página Dados (exportação .zip/.md).");
  return L.join("\n");
}
function diagMsg(txt, erro) {
  const el = $("diag-msg");
  if (el) { el.textContent = txt; el.hidden = !txt; el.classList.toggle("erro", !!erro); }
  if (txt) anunciar(txt);
}
async function copiarDiagnostico() {
  try {
    await navigator.clipboard.writeText(textoDiagnostico(ultimoResultado || {}));
    diagMsg("Diagnóstico copiado para a área de transferência.");
  } catch {
    diagMsg("Não foi possível copiar neste navegador — baixe o arquivo.", true);
  }
}
function baixarDiagnostico(semMensagem) {
  const blob = new Blob([textoDiagnostico(ultimoResultado || {})], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "diagnostico-foco-" + hojeBR() + ".md"; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  if (!semMensagem) diagMsg("Arquivo baixado. Anexe-o na conversa com a IA.");
}
async function compartilharDiagnostico() {
  const texto = textoDiagnostico(ultimoResultado || {});
  if (typeof navigator.share !== "function") { await fallbackDiagnostico(texto); return; }
  try {
    if (typeof navigator.canShare === "function" && !navigator.canShare({ text })) throw new Error("sem-suporte");
    await navigator.share({ text, title: "Diagnóstico — Foco (Meu Dia)" });
    diagMsg("Compartilhado.");
  } catch (e) {
    if (e && e.name === "AbortError") return; // cancelou no painel
    await fallbackDiagnostico(texto);
  }
}
// Recusa/permissão negada/sem suporte real: entrega o diagnóstico pela área de transferência ou pelo download
async function fallbackDiagnostico(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    diagMsg("O compartilhamento não rolou aqui — o diagnóstico foi copiado para a área de transferência.");
  } catch {
    baixarDiagnostico(true);
    diagMsg("O compartilhamento não rolou aqui — baixamos o diagnóstico em .md para anexar na conversa.");
  }
}
function diagnosticoCard() {
  return h("div", { class: "card foco-col diag-card" },
    h("h2", { class: "u-mt0" }, "Diagnóstico para IA"),
    h("p", { class: "mut" }, "Versão enxuta do painel (resumo, prioridades, números e série semanal) pronta para anexar numa conversa com a IA."),
    h("div", { class: "acoes" },
      h("button", { class: "btn sec", type: "button", onclick: copiarDiagnostico }, "Copiar diagnóstico"),
      h("button", { class: "btn sec", type: "button", onclick: baixarDiagnostico }, "Baixar (.md)"),
      (typeof navigator !== "undefined" && navigator.share)
        ? h("button", { class: "btn sec", type: "button", onclick: compartilharDiagnostico }, "Compartilhar")
        : null),
    h("p", { class: "mut", id: "diag-msg", hidden: "true" }));
}

// Carimbo de atualização ("painel atualizado às HH:MM · dados até DD/MM")
let carimboEl = null;
function carimboAtualizacao() {
  try { localStorage.setItem("foco_ult_atualizacao", new Date().toISOString()); } catch {}
  carimboRefresh();
}
function carimboRefresh() {
  if (!carimboEl) return;
  try {
    const ts = localStorage.getItem("foco_ult_atualizacao");
    const dt = ts ? new Date(ts) : null;
    carimboEl.textContent = dt && !Number.isNaN(dt.getTime())
      ? "Painel atualizado às " + dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) + " · dados até " + fmt(hojeBR())
      : "";
  } catch { carimboEl.textContent = ""; }
}
function carimboCard() {
  carimboEl = h("p", { class: "mut carimbo" });
  carimboRefresh();
  return carimboEl;
}


// O resultado do último render é lido pelas ações de diagnóstico (cópia/baixa/compartilha).
export function definirUltimoResultado(r) { ultimoResultado = r; }

// Ajuste aprovado no C1: o carimbo de atualização mora no rodapé da página.
export function anexarCarimboAoRodape() {
  if (!carimboEl) carimboEl = h("p", { class: "mut carimbo" });
  const rodape = document.querySelector(".rodape");
  if (rodape && !rodape.contains(carimboEl)) rodape.appendChild(carimboEl);
  carimboRefresh();
}


export { diagnosticoCard, carimboAtualizacao };
