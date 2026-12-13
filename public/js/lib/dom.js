// Ajudantes de DOM usados por todas as páginas.
export const $ = (id) => document.getElementById(id);
export function h(tag, attrs, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") { // a CSP não aceita style="..." inline: aplica pelo CSSOM (el.style), que ela permite
      for (const d of String(v).split(";")) { const i = d.indexOf(":"); if (i > 0) el.style.setProperty(d.slice(0, i).trim(), d.slice(i + 1).trim()); }
    }
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const f of filhos.flat(Infinity)) if (f != null && typeof f !== "boolean") el.append(f.nodeType ? f : document.createTextNode(f));
  return el;
}
// blocos recolhíveis que o usuário abriu (sobrevivem aos re-desenhos)
export const abertos = new Set();
export const detalhes = (chave, titulo, filhos, abrirSempre, classe) => h("details", { ...(classe ? { class: classe } : {}), open: abertos.has(chave) || abrirSempre ? "" : false, ontoggle: (e) => { if (e.target.isConnected) e.target.open ? abertos.add(chave) : abertos.delete(chave); } }, h("summary", {}, titulo), ...filhos);
// Confirmação no próprio botão: 1º toque pergunta (texto opcional), 2º toque (em até 6 s) executa; tocar fora cancela.
export function confirmar(btn, fn, texto = "Confirmar?") {
  if (btn.dataset.c === "1") { btn._desarma(); return fn(); }
  const orig = btn.textContent, fora = (e) => { if (!btn.contains(e.target)) btn._desarma(); };
  btn.dataset.c = "1"; btn.textContent = texto; btn.classList.add("armado");
  btn._desarma = () => { clearTimeout(btn._t); document.removeEventListener("pointerdown", fora, true); btn.dataset.c = ""; btn.textContent = orig; btn.classList.remove("armado"); };
  btn._t = setTimeout(btn._desarma, 6000);
  document.addEventListener("pointerdown", fora, true);
}

// Botão "✕" que esvazia um campo (em campos de data, apagar pelo teclado/toque é difícil) e dispara o change do app.
export function botaoLimpar(inp, rotulo = "a data") {
  return h("button", { type: "button", class: "btn-limpar-campo", title: "Limpar data", "aria-label": "Limpar " + rotulo,
    onclick: (ev) => { ev.preventDefault(); inp.value = ""; inp.dispatchEvent(new Event("change", { bubbles: true })); } }, "✕");
}
// Campo de data com botão de limpar, pronto para colocar dentro de um label/campo.
export function campoDataLimpavel(attrs) {
  const inp = h("input", Object.assign({ type: "date" }, attrs));
  const btn = attrs && attrs.disabled ? null : botaoLimpar(inp, "a data");
  return h("span", { class: "campo-com-limpar" }, inp, btn);
}

// Escape único de HTML para tudo que é montado por texto (telas e exportação de gráficos)
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Lista de itens separados por vírgula (campos de cômodos das tarefas).
export const listaPorVirgula = (txt) => String(txt ?? "").split(",").map((s) => s.trim()).filter(Boolean);

// Botões-chip que ligam/desligam um item na lista do <input>, com marca visual via aria-pressed.
// itens: rótulos a exibir; opcoes.label: texto do group; opcoes.caixa: elemento existente a reutilizar.
export function chipsMarca(input, itens, { label = "Cômodos", caixa = null } = {}) {
  const el = caixa ?? h("div", { class: "chips mini", role: "group", "aria-label": label });
  el.replaceChildren(); // containers reaproveitados começam limpos
  const marca = () => { const sel = listaPorVirgula(input.value); [...el.children].forEach((b) => b.setAttribute("aria-pressed", String(sel.includes(b.textContent)))); };
  for (const c of itens) el.append(h("button", { type: "button", class: "chip", onclick: () => {
    const sel = listaPorVirgula(input.value);
    input.value = (sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c]).join(", ");
    marca();
  } }, c));
  input.oninput = marca; // substitui o anterior: não acumula ouvintes a cada redesenho
  marca();
  return el;
}
