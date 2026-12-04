// Formulário de topo "Nova tarefa".
import { R } from "./config.js";
import { troca } from "./dados.js";
import { D, S, renderizar } from "./estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "./sync.js";
import { somaDias } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";

export async function criar(ev) {
  ev.preventDefault();
  if (!S.temDados) return;
  const form = ev.target, v = Object.fromEntries(new FormData(form));
  const nome = v.nome.trim(); if (!nome) return;
  if (v.quando === "data" && !v.data) return mostrarErro("Escolha a data de vencimento.");
  const venc = { hoje: D.hoje, amanha: somaDias(D.hoje, 1), sem: "", data: v.data }[v.quando];
  const envio = { nome, tipo: v.tipo || undefined, prioridade: v.prioridade, ciclo: v.ciclo || undefined, venc: venc || undefined };
  const tmp = { id: "tmp:" + ++S.seqTmp, nome, tipo: v.tipo, comodos: [], prioridade: v.prioridade, ciclo: v.ciclo ? Number(v.ciclo) : null, ultima: null, venc: venc || null, status: "A fazer", pend: true };
  inicioGravacao(); D.tarefas.push(tmp);
  form.elements.nome.value = ""; renderizar();
  try {
    const r = await chamar(R + "/criar", envio);
    troca(tmp.id, r.tarefa);
  } catch (e) {
    D.tarefas = D.tarefas.filter((t) => t.id !== tmp.id);
    if (!e.login && !form.elements.nome.value) for (const [k, val] of Object.entries(v)) form.elements[k].value = val;
    ajustaData();
    falhaGravacao(`criar "${nome}"`, e);
  } finally { fimGravacao(); }
}
export function ajustaData() { const f = $("novo").elements; f.data.hidden = f.quando.value !== "data"; }
export function atualizaTipos() {
  const sel = $("novo").elements.tipo, tipos = [...new Set(D.tarefas.map((t) => t.tipo).filter(Boolean))];
  if (sel.dataset.l === tipos.join("|")) return;
  const atual = sel.value;
  sel.replaceChildren(h("option", { value: "" }, "Tipo"), ...tipos.map((x) => h("option", {}, x)));
  sel.value = tipos.includes(atual) ? atual : "";
  sel.dataset.l = tipos.join("|");
}
