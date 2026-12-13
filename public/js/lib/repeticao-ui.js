// Seletor de repetição por dia da semana (chips D S T Q Q S S + "a cada N semanas").
// Guarda a regra num <input type="hidden" name="repete">, então funciona com FormData.
import { DIAS_CURTO, DIAS_LONGO, MAX_SEMANAS, cicloDeRegra, lerRegra, primeiraData, rotuloRegra, textoRegra } from "./repeticao.js";
import { fmt, somaDias } from "./datas.js";
import { h } from "./dom.js";

const INICIAL = ["D", "S", "T", "Q", "Q", "S", "S"];
const OPCOES_SEMANAS = [1, 2, 3, 4].filter((n) => n <= MAX_SEMANAS);

// painel: { el, valor(), definir(regra) }; "" = nenhum dia marcado
export function painelSemana(regraInicial = "") {
  const r0 = lerRegra(regraInicial);
  const marcados = new Set(r0 ? r0.dias : []);
  const oculto = h("input", { type: "hidden", name: "repete", value: "" });
  const semanas = h("select", { name: "semanas", "aria-label": "Frequência em semanas" },
    OPCOES_SEMANAS.map((n) => h("option", { value: String(n), selected: r0 && r0.n === n ? "" : false }, n === 1 ? "Toda semana" : `A cada ${n} semanas`)));
  if (r0 && !OPCOES_SEMANAS.includes(r0.n)) semanas.append(h("option", { value: String(r0.n), selected: "" }, `A cada ${r0.n} semanas`));
  const botoes = DIAS_CURTO.map((_, d) => h("button", { type: "button", class: "chip dia-sem", "aria-label": DIAS_LONGO[d], title: DIAS_LONGO[d], "aria-pressed": String(marcados.has(d)),
    onclick: () => { marcados.has(d) ? marcados.delete(d) : marcados.add(d); sincroniza(true); } }, INICIAL[d]));
  const atalho = (txt, dias) => h("button", { type: "button", class: "chip mini", onclick: () => { marcados.clear(); dias.forEach((d) => marcados.add(d)); sincroniza(true); } }, txt);
  const resumo = h("div", { class: "meta sem-resumo", "aria-live": "polite" });
  const valor = () => (marcados.size ? textoRegra({ n: Number(semanas.value), dias: [...marcados] }) : "");
  function sincroniza(avisa) {
    botoes.forEach((b, d) => b.setAttribute("aria-pressed", String(marcados.has(d))));
    oculto.value = valor();
    resumo.textContent = !marcados.size ? "Marque ao menos um dia da semana."
      : marcados.size === 7 ? "Todo dia. Toque num dia para tirá-lo (ex.: todo dia, exceto sáb)."
      : "Repete " + rotuloRegra({ n: Number(semanas.value), dias: [...marcados] }) + ".";
    if (avisa) oculto.dispatchEvent(new Event("change", { bubbles: true }));
  }
  semanas.addEventListener("change", () => sincroniza(true));
  const el = h("div", { class: "semana-painel u-fx100p" },
    h("div", { class: "chips semana-dias", role: "group", "aria-label": "Dias da semana" }, botoes),
    h("div", { class: "semana-linha" }, semanas, atalho("Dias úteis", [1, 2, 3, 4, 5]), atalho("Fim de semana", [0, 6]), atalho("Todo dia, exceto…", [0, 1, 2, 3, 4, 5, 6])),
    resumo, oculto);
  sincroniza(false);
  return {
    el, valor,
    definir(regra) { const r = lerRegra(regra); marcados.clear(); (r ? r.dias : []).forEach((d) => marcados.add(d)); if (r && OPCOES_SEMANAS.includes(r.n)) semanas.value = String(r.n); sincroniza(false); },
  };
}

// Campo completo para os formulários de edição: [Não repete | A cada N dias | Dias da semana]
export function campoRepete(t) {
  const modo0 = t.repete && lerRegra(t.repete) ? "sem" : t.ciclo > 0 ? "dias" : "";
  const modo = h("select", { name: "modo", "aria-label": "Tipo de repetição" },
    [["", "Não repete"], ["dias", "A cada N dias"], ["sem", "Em dias da semana"]].map(([v, n]) => h("option", { value: v, selected: v === modo0 ? "" : false }, n)));
  const ciclo = h("input", { name: "ciclo", type: "number", min: 1, max: 3650, inputmode: "numeric", value: modo0 === "dias" ? t.ciclo : "", placeholder: "dias", "aria-label": "Repete a cada quantos dias" });
  const painel = painelSemana(modo0 === "sem" ? t.repete : "");
  const mostra = () => { ciclo.hidden = modo.value !== "dias"; painel.el.hidden = modo.value !== "sem"; ciclo.disabled = modo.value !== "dias"; };
  modo.addEventListener("change", mostra);
  mostra();
  return h("div", { class: "campo-repete u-fx100p" }, h("label", {}, "Repetição", modo), ciclo, painel.el);
}

// Lê {ciclo, repete} de um formulário que tenha campoRepete (FormData)
export function repeteDoForm(v) {
  const modo = v.get("modo");
  if (modo === "sem") { const r = v.get("repete") || null; return { repete: r, ciclo: r ? cicloDeRegra(r) : null }; }
  if (modo === "dias") return { repete: null, ciclo: v.get("ciclo") || null };
  return { repete: null, ciclo: null };
}

// Formulários rápidos ("Nova tarefa"): acrescenta "Dias da semana…" ao select de repetição e mostra o seletor de dias
export function repeteRapido(select) {
  select.append(h("option", { value: "sem" }, "Dias da semana…"));
  const painel = painelSemana("");
  painel.el.hidden = true;
  select.after(painel.el);
  select.addEventListener("change", () => { painel.el.hidden = select.value !== "sem"; });
  return painel;
}
// Resultado de um formulário rápido: { ciclo, repete } (repete só no modo "Dias da semana…")
export function repeteDoRapido(v) {
  if (v.ciclo !== "sem") return { ciclo: v.ciclo ? Number(v.ciclo) : null, repete: null };
  const r = v.repete || null;
  return { ciclo: r ? cicloDeRegra(r) : null, repete: r };
}

// Prévia do primeiro vencimento nos formulários rápidos ("Nova tarefa" e "Nova tarefa doméstica").
export function previsaoPrimeiroVenc(form, hoje) {
  const f = form.elements, q = f.quando.value;
  const rep = repeteDoRapido(Object.fromEntries(new FormData(f)));
  if (q === "sem") {
    return rep.repete ? "Primeira vez: " + fmt(primeiraData(rep.repete, hoje)) + " — vence na primeira data marcada." : "Sem data: fica fora das listas até você definir um vencimento em Editar.";
  }
  const data = q === "amanha" ? somaDias(hoje, 1) : q === "data" ? (f.data.value || "") : hoje;
  if (!data) return "Escolha a data do primeiro vencimento.";
  const wd = DIAS_CURTO[new Date(data + "T00:00:00Z").getUTCDay()];
  const extra = rep.repete ? " · repetição conforme os dias marcados." : rep.ciclo ? ` · repete a cada ${rep.ciclo} dia(s).` : "";
  return `Começa ${wd}, ${fmt(data)}${extra}`;
}
