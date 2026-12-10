// Busca compartilhada de tarefas — mesmo comportamento nas listas de Tarefas e Casa.
import { $, h } from "./dom.js";

export const normaliza = (s) => String(s || "").toLocaleLowerCase("pt-BR").trim();

// A tarefa corresponde à busca quando qualquer campo textual contém o termo.
export const passaBusca = (t, q) => {
  const termo = normaliza(q);
  if (!termo) return true;
  const alvo = [t.nome, t.tipo, t.prioridade, ...(Array.isArray(t.comodos) ? t.comodos : [])]
    .filter(Boolean).join(" ");
  return normaliza(alvo).includes(termo);
};

// Campo único de busca reaproveitável (aparece no topo das páginas de lista).
export const campoBusca = ({ valor = "", onInput, placeholder = "Buscar tarefas…" } = {}) => {
  const inp = h("input", {
    name: "busca-tarefa", type: "search", maxlength: 200, autocomplete: "off",
    placeholder, "aria-label": "Buscar tarefas", value: valor, style: "flex:1 1 100%",
  });
  const limpar = h("button", {
    type: "button", class: "btn-limpar-busca", "aria-label": "Limpar busca",
    style: "display:none;border:0;background:transparent;color:var(--mute);cursor:pointer;font-size:1rem;padding:0 6px",
  }, "✕");
  const caixa = h("div", { class: "busca-tarefa", style: "display:flex;align-items:center;gap:4px;margin-bottom:var(--e3)" }, inp, limpar);
  const pinta = () => { limpar.style.display = inp.value ? "" : "none"; };
  inp.addEventListener("input", () => { pinta(); onInput && onInput(inp.value); });
  limpar.addEventListener("click", () => { inp.value = ""; pinta(); onInput && onInput(""); });
  pinta();
  return caixa;
};
