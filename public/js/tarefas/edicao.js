// Edição de uma tarefa: formulário reaproveitado entre redesenhos.
import { excluir } from "./acoes.js";
import { PRIORIDADES, R, STATUS } from "./config.js";
import { troca, tiposFormulario } from "./dados.js";
import { D, S, anterior, anunciar, fecharEdicao, renderizar } from "./estado.js";
import { chamar, fimGravacao, inicioGravacao } from "./sync.js";
import { campo } from "./ui.js";
import { botaoLimpar, campoDataLimpavel, chipsMarca, confirmar, h, listaPorVirgula } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { campoRepete, repeteDoForm } from "../lib/repeticao-ui.js";
import { salvarEdicaoTarefa } from "../lib/editar-tarefa.js";

export const abrirEdicao = (id) => { fecharEdicao(); S.editId = id; renderizar(); };
export const btnEditar = (t) => h("button", { class: "btn sec peq", disabled: t.pend ? "" : false, "aria-label": "Editar: " + t.nome, onclick: () => abrirEdicao(t.id) }, "Editar");
export const listaComodos = listaPorVirgula; // mesma parse usada pelo Casa e pela busca
function valoresDo(f) {
  const v = new FormData(f);
  return {
    nome: v.get("nome").trim(), tipo: v.get("tipo").trim(), comodos: listaComodos(v.get("comodos")),
    prioridade: v.get("prioridade"), status: v.get("status"),
    ...repeteDoForm(v), venc: v.get("venc") || null, ultima: v.get("ultima") || null,
  };
}
// Sugestões de cômodos já usados: tocar liga ou desliga no campo de texto
export function chipsComodos(input) {
  const todos = [...new Set(D.tarefas.flatMap((x) => x.comodos))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (!todos.length) return null;
  return chipsMarca(input, todos, { label: "Cômodos já cadastrados" });
}
export function formEditar(t) {
  if (S.formAtual?.dataset.id === t.id) return S.formAtual;
  const tipos = tiposFormulario();
  const opc = (lista, atual, vazio) => (vazio ? [h("option", { value: "" }, vazio)] : []).concat(lista.map((v) => h("option", { value: v, selected: v === atual ? "" : false }, v)));
  const comodos = h("input", { name: "comodos", value: t.comodos.join(", "), placeholder: "Separe por vírgula" });
  const f = h("form", { class: "item editar", "data-id": t.id },
    campo("Tarefa", h("input", { name: "nome", value: t.nome, required: true, maxlength: 200 })),
    h("div", { class: "linha" },
      campo("Tipo", h("input", { name: "tipo", value: t.tipo, list: "lista-tipos", maxlength: 40 })),
      campo("Cômodos", comodos)),
    chipsComodos(comodos),
    h("datalist", { id: "lista-tipos" }, tipos.map((x) => h("option", { value: x }))),
    h("div", { class: "linha" },
      campo("Prioridade", h("select", { name: "prioridade" }, opc(PRIORIDADES, t.prioridade, "—"))),
      campo("Status", h("select", { name: "status" }, opc(STATUS, t.status).concat(STATUS.includes(t.status) ? [] : [h("option", { value: t.status, selected: "" }, `${t.status} (descontinuado — escolha outro)`)]))),
      ),
    campoRepete(t),
    h("div", { class: "linha" },
      campo("Vencimento", campoDataLimpavel({ name: "venc", value: t.venc || "", title: "Deixe em branco para tarefa sem data." })),
      campo("Última conclusão", campoDataLimpavel({ name: "ultima", value: t.ultima || "" }))),
    h("div", { class: "linha" },
      h("button", { class: "btn" }, "Salvar"),
      h("button", { type: "button", class: "btn sec", onclick: () => { fecharEdicao(); renderizar(); } }, "Cancelar"),
      h("button", { type: "button", class: "btn perigo", onclick: (e) => confirmar(e.currentTarget, () => excluir(t.id), "Confirmar exclusão?") }, "Excluir")));
  const inicial = valoresDo(f);
  f.addEventListener("submit", (e) => salvarEdicao(e, t.id, inicial));
  S.formAtual = f;
  return f;
}
async function salvarEdicao(ev, id, inicial) {
  await salvarEdicaoTarefa(ev, {
    id, inicial,
    lerValores: valoresDo,
    enviar: (payload) => chamar(R + "/editar", payload),
    semAlteracoes: () => { fecharEdicao(); renderizar(); },
    aposSalvamento: (t) => { troca(id, t); anterior.delete(id); if (S.editId === id) fecharEdicao(); },
    inicioGravacao, fimGravacao, anunciar,
    recarregarDepois: () => { S.recarregar = true; },
  });
}
