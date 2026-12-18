// ui-rituais.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { criarCheckin } from "./checkin.js";
import { criarRevisao, ETAPAS } from "./revisao.js";
import { h } from "../lib/dom.js";
import { fmt } from "../lib/datas.js";
import { D } from "./estado.js";
import { mostrarToast } from "./ui-toasts.js";


let checkinStore = null;
let revisaoStore = null;
let _rerender = () => {};
let _temDados = () => true;
let revisaoAberta = false; // revisão semanal expandida (sobrevive aos redesenhos)

/** Injeta a rede (chamada pela main antes de qualquer render; veja Lote C1). */
export function initRituais(opts) {
  _rerender = opts.rerender;
  _temDados = opts.temDados || (() => true);
  checkinStore = criarCheckin({ getHoje: opts.getHoje, chamar: opts.chamar, aoMudar: () => { if (_temDados()) _rerender(); } });
  revisaoStore = criarRevisao({ getHoje: opts.getHoje, chamar: opts.chamar, aoMudar: () => { if (_temDados()) _rerender(); } });
}

let _rituaisProntas = false;
export function carregarRituaisUmaVez() {
  if (_rituaisProntas) return;
  _rituaisProntas = true;
  Promise.all([checkinStore.carregar(), revisaoStore.carregar()]).catch(() => {});
}
// ------- Fases 12–14 · Rituais e memória (Marco D) -------

/** Check-in noturno (Fase 12): energia/clareza opcionais + nota curta. Pulável, nunca cobra. */
let ckNotaDigitada = null; // frase ainda não guardada (sobrevive aos redesenhos)
function checkinBloco() {
  const pronto = checkinStore.carregado();
  const r = checkinStore.deHoje();
  const notaInput = h("input", {
    type: "text", class: "ck-nota", maxlength: "500",
    placeholder: "Uma frase rápida sobre o dia (opcional)",
    "aria-label": "Nota do check-in de hoje", value: ckNotaDigitada ?? (r && r.nota) ?? "",
    oninput: (e) => { ckNotaDigitada = e.target.value; },
  });
  const linha = (campo, rotulo) => h("div", { class: "ck-linha" },
    h("span", { class: "ck-rot" }, rotulo),
    ...[1, 2, 3, 4, 5].map((n) => h("button", {
      type: "button",
      class: "ck-btn" + (r && r[campo] === n ? " ck-on" : ""),
      disabled: !pronto,
      title: rotulo + ": " + n + " de 5",
      "aria-label": rotulo + ": " + n + " de 5",
      onclick: async () => {
        const atual = checkinStore.deHoje() || {};
        const prox = Object.assign({}, atual, { [campo]: n });
        const nd = String(notaInput.value || "").trim();
        if (nd) prox.nota = nd; else delete prox.nota;
        ckNotaDigitada = null;
        await checkinStore.salvar(prox);
      },
    }, String(n)))
  );
  const limpar = r ? h("button", {
    type: "button", class: "btn sec peq", disabled: !pronto,
    title: "Remove o registro de hoje — ausência também é uma resposta válida.",
    onclick: async () => { ckNotaDigitada = null; await checkinStore.remover(); },
  }, "Limpar") : null;
  return h("div", { class: "card foco-col ck-card" },
    h("h2", { class: "u-mt0" }, "Check-in da noite"),
    h("p", { class: "mut" }, "Dois controles opcionais e uma frase. Pode pular ou limpar — nunca cobra."),
    linha("e", "Energia"),
    linha("c", "Clareza"),
    notaInput,
    h("div", { class: "ck-botoes" },
      h("button", {
        type: "button", class: "btn peq", disabled: !pronto,
        onclick: async () => {
          const atual = checkinStore.deHoje() || {};
          const nd = String(notaInput.value || "").trim();
          const prox = Object.assign({}, atual);
          if (nd) prox.nota = nd; else delete prox.nota;
          if (!prox.e && !prox.c && !prox.nota) {
            mostrarToast("Toque numa nota ou escreva uma frase primeiro.");
            return;
          }
          ckNotaDigitada = null;
          await checkinStore.salvar(prox);
        },
      }, "Guardar"),
      ...(limpar ? [limpar] : [])),
    ...(checkinStore.salvando() ? [h("p", { class: "mut" }, "Salvando na sua conta…")] : []),
    ...(checkinStore.falhou() ? [h("p", { class: "mut", role: "alert" }, "Não consegui salvar na sua conta. Tente de novo.")] : []),
    ...(pronto ? [] : [h("p", { class: "mut" }, "Carregando seu check-in…")])
  );
}

/** Revisão semanal (Fase 13): checklist de três etapas, pausável, salva passo a passo. */
function revisaoBloco() {
  const st = revisaoStore.status();
  const ras = revisaoStore.rascunho();
  const oc = revisaoStore.ocupado();
  const chaves = ["revisar", "ajustar", "frase"];
  const hist = revisaoStore.historico(3);
  const topo = h("div", { class: "rv-topo" },
    h("h2", { class: "u-mt0" }, "Revisão semanal"),
    h("span", { class: "rv-status mut" }, st.rotulo));
  let historicoBloco = null;
  if (hist.length) {
    historicoBloco = h("details", { class: "rv-hist" },
      h("summary", {}, "Ver semanas anteriores"),
      h("ul", {}, ...hist.map((x) => h("li", {},
        h("b", {}, fmt(x.semanaIni) + " — "),
        String(x.frase || (x.feitos && x.feitos[0]) || "(sem texto)").slice(0, 90)))));
  }
  if (st.chave === "pronta") {
    return h("div", { class: "card foco-col rv-card" }, topo,
      h("p", { class: "mut" }, "Esta semana já está registrada. As próximas semanas começam do zero automaticamente."),
      ...(historicoBloco ? [historicoBloco] : []));
  }
  if (!revisaoAberta) {
    return h("div", { class: "card foco-col rv-card" }, topo,
      h("p", { class: "mut" }, "Três passos rápidos — revisar, ajustar e registrar. Salva conforme você escreve e pausa quando quiser."),
      ...(historicoBloco ? [historicoBloco] : []),
      h("div", { class: "rv-acoes" },
        h("button", {
          type: "button", class: "btn peq",
          onclick: () => { revisaoAberta = true; _rerender(); }
        }, st.chave === "andando" ? "Continuar revisão" : "Começar revisão")));
  }
  const etapa = ras ? ras.etapa : 0;
  const passos = ETAPAS.map((et, i) => {
    const chave = chaves[i];
    const on = etapa === i;
    return h("div", { class: "rv-passo" + (on ? " rv-passo--on" : "") },
      h("label", { class: "rv-pergunta" }, et.titulo + " — " + et.pergunta),
      h("textarea", {
        class: "rv-area", rows: "2", maxlength: "2000",
        "aria-label": et.pergunta,
        value: ras && ras.textos && ras.textos[chave] ? ras.textos[chave] : "",
        oninput: (ev) => { revisaoStore.setTexto(i, ev.target.value); },
      }));
  });
  const nav = [];
  if (etapa > 0) nav.push(h("button", {
    type: "button", class: "btn sec peq", disabled: oc,
    onclick: () => { revisaoStore.irPara(etapa - 1); }
  }, "‹ Voltar"));
  if (etapa < ETAPAS.length - 1) nav.push(h("button", {
    type: "button", class: "btn sec peq", disabled: oc,
    onclick: () => { revisaoStore.irPara(etapa + 1); }
  }, "Próxima ›"));
  const err = revisaoStore.erroUltimo();
  return h("div", { class: "card foco-col rv-card" }, topo,
    ...passos,
    h("div", { class: "rv-acoes" },
      ...nav,
      h("button", {
        type: "button", class: "btn peq", disabled: oc,
        onclick: async (ev) => {
          ev.preventDefault();
          const res = await revisaoStore.concluir();
          if (!res.ok && res.motivo === "vazio") mostrarToast("Escreva pelo menos uma coisinha antes de registrar.");
          _rerender(); // falhas de rede ficam visíveis pelo aviso abaixo
        }
      }, "Concluir revisão")),
    ...(err ? [h("p", { class: "mut rv-erro" }, err)] : []),
    ...(historicoBloco ? [historicoBloco] : []));
}



export { checkinBloco, revisaoBloco };
