// ui-trilha.js — extraído de foco/main.js (Lote C1 · divisão da interface).
import { contarGrupos } from "./trilha.js";
import { h } from "../lib/dom.js";

const TRL_META = {
  tarefa: ["Tarefa", "area-tarefas"], rotina: ["Rotina", "area-casa"],
  revisao: ["Revisão", "area-estudo"], livro: ["Leitura", "area-leitura"],
};

/** Marca visual rápida no item que está saindo da fila (respeita reduced-motion via CSS). */
function marcarSaindo(item) {
  const el = document.querySelector('[data-chave="' + item.tipo + ":" + item.id + '"]');
  if (!el) return;
  el.classList.add("saindo");
  setTimeout(() => el.classList.remove("saindo"), 400);
}

function trilhaBloco(itens, acoes) {
  itens = itens || [];
  const n = itens.length;
  const linhas = itens.map((it) => {
    const meta = TRL_META[it.tipo] || ["Item", ""];
    const cor = meta[1];
    const chave = it.tipo + ":" + it.id;
    const ocupado = acoes.estaOcupado(chave);
    const btns = [];
    if (it.tipo === "tarefa" || it.tipo === "rotina") {
      btns.push(h("button", { type: "button", class: "btn peq trl-btn", "aria-label": "Concluir: " + it.nome, disabled: ocupado, onclick: (ev) => { ev.preventDefault(); marcarSaindo(it); acoes.concluir(it); } }, "Concluir"));
      btns.push(h("button", { type: "button", class: "btn sec peq trl-btn", "aria-label": "Adiar por um dia: " + it.nome, disabled: ocupado, onclick: (ev) => { ev.preventDefault(); acoes.adiar(it); } }, "Adiar"));
    } else if (it.tipo === "revisao") {
      btns.push(h("button", { type: "button", class: "btn peq trl-btn", "aria-label": "Marcar revisão como feita: " + it.nome, disabled: ocupado, onclick: (ev) => { ev.preventDefault(); acoes.marcarRevisto(it); } }, "Revisar ✓"));
      btns.push(h("button", { type: "button", class: "btn sec peq trl-btn", "aria-label": "Adiar revisão por um dia: " + it.nome, disabled: ocupado, onclick: (ev) => { ev.preventDefault(); acoes.adiarRevisao(it); } }, "Adiar"));
    } else {
      btns.push(h("a", { class: "btn sec peq trl-link", href: it.href }, "Abrir ›"));
    }
    return h("li", { class: "trl-item " + cor, "data-chave": chave },
      h("span", { class: "trl-badge " + cor }, meta[0]),
      h("span", { class: "trl-txt" }, h("b", {}, it.nome), " ", h("span", { class: "mut" }, "(" + it.det + ")")),
      h("span", { class: "trl-acoes" }, ...btns));
  });
  const grupos = contarGrupos(itens);
  const resumoGrupos = ["tarefa", "rotina", "revisao", "livro"]
    .filter((k) => grupos[k] > 0).map((k) => grupos[k] + " " + ({ tarefa: "tarefa(s)", rotina: "rotina(s)", revisao: "revisão(ões)", livro: "leitura(s)" })[k]);
  return h("div", { class: "card foco-col trilha-card" },
    h("h2", { class: "u-mt0" }, "Para resolver agora"),
    n
      ? h("p", { class: "mut" }, resumoGrupos.join(" · ") + ". Um passo de cada vez.")
      : h("p", { class: "mut" }, "Nada pendente na frente — você está em dia."),
    n ? h("ul", { class: "trilha" }, ...linhas)
      : h("div", { class: "card-links" },
        h("a", { href: "/tarefas" }, "Abrir Tarefas"),
        h("a", { href: "/tarefas#hoje?casa=1" }, "Casa"),
        h("a", { href: "/estudo" }, "Estudar"),
        h("a", { href: "/leitura" }, "Ler"))
  );
}



export { trilhaBloco };
