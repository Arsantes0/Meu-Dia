// Formulário de topo "Nova tarefa".
import { R } from "./config.js";
import { troca, tiposFormulario } from "./dados.js";
import { D, S, anunciar, renderizar } from "./estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "./sync.js";
import { DIAS_CURTO, fmt, somaDias } from "../lib/datas.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { primeiraData } from "../lib/repeticao.js";
import { repeteDoRapido } from "../lib/repeticao-ui.js";

export async function criar(ev) {
  ev.preventDefault();
  if (!S.temDados) return;
  const form = ev.target, v = Object.fromEntries(new FormData(form));
  const nome = v.nome.trim(); if (!nome) return;
  if (v.quando === "data" && !v.data) return mostrarErro("Escolha a data de vencimento.");
  const rep = repeteDoRapido(v);
  if (v.ciclo === "sem" && !rep.repete) return mostrarErro("Marque ao menos um dia da semana.");
  let venc = { hoje: D.hoje, amanha: somaDias(D.hoje, 1), sem: "", data: v.data }[v.quando];
  if (!venc && rep.repete) venc = primeiraData(rep.repete, D.hoje); // "sem data" + dias da semana: vence na primeira ocorrência
  const envio = { nome, tipo: v.tipo || undefined, prioridade: v.prioridade, ...(rep.repete ? { repete: rep.repete } : { ciclo: rep.ciclo || undefined }), venc: venc || undefined };
  const tmp = { id: "tmp:" + ++S.seqTmp, nome, tipo: v.tipo, comodos: [], prioridade: v.prioridade, ciclo: rep.ciclo, repete: rep.repete, ultima: null, venc: venc || null, status: "A fazer", pend: true };
  inicioGravacao(); D.tarefas.push(tmp);
  form.elements.nome.value = ""; renderizar();
  try {
    const r = await chamar(R + "/criar", envio);
    troca(tmp.id, r.tarefa);
    anunciar(`Criada: ${nome}`);
  } catch (e) {
    D.tarefas = D.tarefas.filter((t) => t.id !== tmp.id);
    if (!e.login && !form.elements.nome.value) for (const [k, val] of Object.entries(v)) form.elements[k].value = val;
    ajustaData();
    falhaGravacao(`criar "${nome}"`, e);
  } finally { fimGravacao(); }
}
export function ajustaData() { const f = $("novo").elements; f.data.hidden = f.quando.value !== "data"; }
export function atualizaTipos() {
  const sel = $("novo").elements.tipo, tipos = tiposFormulario();
  if (sel.dataset.l === tipos.join("|")) return;
  const atual = sel.value;
  sel.replaceChildren(h("option", { value: "" }, "Tipo"), ...tipos.map((x) => h("option", {}, x)));
  sel.value = tipos.includes(atual) ? atual : "";
  sel.dataset.l = tipos.join("|");
}
// Prévia do primeiro vencimento no formulário "Nova tarefa"
function atualizaPrevNova() {
  const out = $("novo-prev"); if (!out) return;
  const f = $("novo").elements, q = f.quando.value;
  const rep = repeteDoRapido(Object.fromEntries(new FormData(f)));
  if (q === "sem") {
    out.textContent = rep.repete ? "Primeira vez: " + fmt(primeiraData(rep.repete, D.hoje)) + " — vence na primeira data marcada." : "Sem data: fica fora das listas até você definir um vencimento em Editar.";
    return;
  }
  const data = q === "amanha" ? somaDias(D.hoje, 1) : q === "data" ? (f.data.value || "") : D.hoje;
  if (!data) { out.textContent = "Escolha a data do primeiro vencimento."; return; }
  const wd = DIAS_CURTO[new Date(data + "T00:00:00Z").getUTCDay()];
  const extra = rep.repete ? " · repetição conforme os dias marcados." : rep.ciclo ? ` · repete a cada ${rep.ciclo} dia(s).` : "";
  out.textContent = `Começa ${wd}, ${fmt(data)}${extra}`;
}
try { // nunca trava o início da página se algo aqui falhar
  const f = $("novo");
  f.addEventListener("change", atualizaPrevNova);
  f.addEventListener("input", atualizaPrevNova);
  atualizaPrevNova();
} catch {}
