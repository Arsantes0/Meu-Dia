// Painel de impulso (topo de Todas e Meu dia) e comemoração ao concluir.
// Mostra o que move a ação: sequência (e o risco de perdê-la), quanto falta hoje e como a semana
// está contra a semana passada. A conta fica em lib/impulso.js; aqui só o desenho.
import { D } from "../estado.js";
import { h } from "../../lib/dom.js";
import { agendarEnvioPlacar } from "../sync.js";
import {
  META_PCT, anotarDia, desregistrar, estadoDias, faltamParaMeta, fraseComparacao, gravarRecorde, lerLog, lerRecorde, melhorSequencia, mensagemConclusao,
  mensagemPainel, minutosAteFimDoDia, porDia, registrar, rotuloRestante, semana, sequencia,
} from "../../lib/impulso.js";

const INICIAIS = ["S", "T", "Q", "Q", "S", "S", "D"];
const NOMES = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

function contexto() {
  const m = porDia(D.tarefas, lerLog());
  const { dias, desde, feitas, total } = anotarDia(D.tarefas, D.hoje);
  const estados = estadoDias(m, dias, desde, D.hoje);
  const seq = sequencia(estados, D.hoje);
  const melhor = Math.max(lerRecorde(), melhorSequencia(estados));
  if (melhor > lerRecorde()) gravarRecorde(melhor);
  return { seq, melhor, sem: semana(m, D.hoje), feitas, total };
}
// Chamado a cada redesenho (em qualquer aba) para o placar do dia nunca ficar desatualizado.
export const atualizarPlacar = () => { anotarDia(D.tarefas, D.hoje); agendarEnvioPlacar(); };

function barrasSemana(sem) {
  const topo = Math.max(1, ...sem.dias.map((d) => Math.max(d.n, d.ant)));
  const resumo = `Esta semana: ${sem.atual} concluídas. Semana passada até aqui: ${sem.anteriorAteAqui}.`;
  return h("div", { class: "imp-barras", role: "img", "aria-label": resumo },
    sem.dias.map((d, i) => h("div", { class: "imp-col" + (d.hoje ? " hoje" : "") + (d.futuro ? " futuro" : "") },
      h("div", { class: "imp-trilho", title: `${NOMES[i]}: ${d.n} (semana passada: ${d.ant})` },
        d.ant ? h("i", { class: "imp-ant", style: `bottom:${Math.round((d.ant / topo) * 92)}%` }) : null,
        d.n ? h("i", { class: "imp-bar", style: `height:${Math.max(8, Math.round((d.n / topo) * 92))}%` }) : null),
      h("span", {}, INICIAIS[i]))));
}

export function painelImpulso() {
  const c = contexto();
  const { seq, sem } = c;
  const restante = rotuloRestante(minutosAteFimDoDia());
  const estado = seq.feitoHoje ? "ok" : seq.emRisco ? "risco" : "zero";
  const chip = seq.feitoHoje ? "✓ Garantida hoje" : c.total === 0 ? "Dia livre" : seq.emRisco ? `Em risco · faltam ${restante}` : "Comece hoje";
  const faltam = faltamParaMeta(c.feitas, c.total);
  const tendencia = sem.delta > 0 ? "sobe" : sem.delta < 0 ? "desce" : "igual";
  const deltaTxt = sem.delta > 0 ? "+" + sem.delta : sem.delta < 0 ? "−" + Math.abs(sem.delta) : "=";
  const pct = c.total > 0 ? Math.min(100, Math.floor((c.feitas / c.total) * 100)) : 0;
  return h("section", { class: "imp cnt imp-" + estado, "aria-label": "Seu impulso" },
    h("div", { class: "imp-topo" },
      h("div", { class: "imp-seq" },
        h("b", {}, String(seq.n)),
        h("span", {}, seq.n === 1 ? "dia seguido" : "dias seguidos"),
        c.melhor > seq.n ? h("small", {}, "recorde " + c.melhor) : null),
      h("span", { class: "imp-chip" }, chip)),
    h("p", { class: "imp-msg" }, mensagemPainel({ seq, feitas: c.feitas, total: c.total, restante })),
    c.total > 0 ? h("div", { class: "imp-hoje" },
      h("div", { class: "imp-hoje-txt" }, h("b", {}, `${c.feitas} de ${c.total}`), ` vencem hoje ou atrasadas · ${pct}% (meta ${META_PCT}%${faltam ? `, faltam ${faltam}` : " batida"})`),
      h("div", { class: "imp-regua", role: "img", "aria-label": `${c.feitas} de ${c.total} tarefas que vencem hoje ou atrasadas` }, h("i", { "data-w": String(pct) }))) : null,
    h("div", { class: "imp-sem" },
      h("div", { class: "imp-sem-topo" },
        h("span", {}, h("b", {}, String(sem.atual)), " esta semana · ", String(sem.anteriorAteAqui), " na anterior"),
        h("span", { class: "imp-delta " + tendencia }, deltaTxt)),
      barrasSemana(sem),
      h("p", { class: "imp-comp" }, fraseComparacao(sem)),
      h("p", { class: "imp-leg" }, "Barra: esta semana · traço: semana passada")));
}

// ---------- registro e comemoração ----------
export const registrarConclusao = () => registrar(D.hoje);
export const desfazerRegistro = () => desregistrar(D.hoje);

let toastEl = null, toastT = null;
export function celebrar() {
  try {
    const raiz = document.documentElement;
    const c = contexto();
    const texto = raiz.classList.contains("sem-contagens") ? "Boa! Mais uma concluída." : mensagemConclusao(c);
    if (!toastEl) {
      toastEl = h("div", { class: "ob-toast", id: "impulso-toast", "aria-hidden": "true" }); // o leitor de tela já ouve o aviso de "Concluída"
      document.body.append(toastEl);
    }
    toastEl.textContent = texto;
    toastEl.classList.add("visivel");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl && toastEl.classList.remove("visivel"), 3200);
    if (!raiz.classList.contains("modo-calmo") && navigator.vibrate) navigator.vibrate(12);
  } catch { /* comemorar nunca pode atrapalhar a gravação */ }
}
