// "Ajuda e aparência": passo a passo do primeiro uso, glossário e ajustes de apresentação.
// O botão fica sempre no mesmo lugar (último da faixa de ajustes), em todas as páginas.
import { GLOSSARIO, PASSOS } from "./conteudo.js";
import { h } from "../lib/dom.js";

const le = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
const grava = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} if (window.aplicaApresentacao) window.aplicaApresentacao(); };

let dlg = null;
function garante() {
  if (!dlg) {
    dlg = h("dialog", { class: "guia", "aria-labelledby": "guia-tit" });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    document.body.append(dlg);
  }
  return dlg;
}

// ---------- passo a passo ----------
function passo(i) {
  const d = garante(), p = PASSOS[i], ultimo = i === PASSOS.length - 1;
  d.replaceChildren(h("div", { class: "guia-corpo" },
    h("div", { class: "guia-passo", role: "status" }, `Passo ${i + 1} de ${PASSOS.length}`),
    h("h2", { id: "guia-tit" }, p.t),
    p.p.map((t) => h("p", {}, t)),
    p.l ? h("ul", {}, p.l.map((t) => h("li", {}, t))) : null,
    h("div", { class: "guia-acoes" },
      h("button", { type: "button", onclick: () => d.close() }, "Pular"),
      h("div", { class: "guia-grupo" },
        i > 0 ? h("button", { type: "button", onclick: () => passo(i - 1) }, "Voltar") : null,
        h("button", { type: "button", class: "principal", onclick: () => (ultimo ? d.close() : passo(i + 1)) }, ultimo ? "Concluir" : "Próximo")))));
  if (!d.open) d.showModal();
}

// ---------- ajuda e aparência ----------
function opcoes(chave, rotulo, lista) {
  const atual = le(chave), grupo = h("div", { class: "guia-grupo", role: "group", "aria-label": rotulo });
  const pinta = () => [...grupo.children].forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === le(chave))));
  lista.forEach(([v, t]) => grupo.append(h("button", { type: "button", "data-v": v, "aria-pressed": String(v === atual), onclick: () => { grava(chave, v); pinta(); } }, t)));
  return [h("h3", {}, rotulo), grupo];
}
function ajuda() {
  const d = garante();
  d.replaceChildren(h("div", { class: "guia-corpo" },
    h("h2", { id: "guia-tit" }, "Ajuda e aparência"),
    h("div", { class: "guia-grupo" }, h("button", { type: "button", class: "principal", onclick: () => passo(0) }, "Ver o passo a passo")),
    h("h3", {}, "Aparência"),
    h("p", {}, "Ajustes só para este aparelho. Mudam na hora."),
    opcoes("pref_fonte", "Tamanho do texto", [["", "Padrão"], ["fonte-g", "Grande"], ["fonte-gg", "Maior"]]),
    opcoes("pref_densidade", "Espaçamento", [["dens-folgada", "Folgado"], ["", "Padrão"], ["dens-compacta", "Compacto"]]),
    opcoes("pref_tema", "Tema", [["", "Automático (do aparelho)"], ["claro", "Claro"], ["escuro", "Escuro"]]),
    opcoes("pref_contraste", "Contraste", [["", "Padrão"], ["1", "Alto contraste"]]),
    opcoes("pref_animacao", "Animações", [["", "Como o aparelho está configurado"], ["1", "Sempre sem animação"]]),
    opcoes("pref_calmo", "Modo Calmo", [["", "Padrão"], ["1", "Ativado — menos estímulos"]]),
    h("h3", {}, "O que significam as palavras do app"),
    h("dl", {}, GLOSSARIO.map(([t, x]) => [h("dt", {}, t), h("dd", {}, x)])),
    h("div", { class: "guia-acoes" }, h("button", { type: "button", onclick: () => d.close() }, "Fechar"))));
  d.showModal();
}

// ---------- primeiro uso ----------
// abre sozinho uma vez, só quando a pessoa já entrou (não em cima da tela de senha)
const VISTO = "guia_visto";
function tentaPrimeiroUso() {
  if (le(VISTO) === "1") return true;
  if (le("tempo_logado") === "false") return false;
  const senha = document.querySelector("main input[type=password]");
  if (senha && senha.offsetParent !== null) return false;
  const app = document.getElementById("app");
  if (app && (app.hidden || /Carregando/.test(app.textContent || ""))) return false; // espera os dados chegarem
  try { localStorage.setItem(VISTO, "1"); } catch {}
  passo(0);
  return true;
}
let tentativas = 0;
const espera = setInterval(() => { if (tentaPrimeiroUso() || ++tentativas > 20) clearInterval(espera); }, 1500);

const btns = document.querySelector(".calma-btns");
if (btns) btns.append(h("button", { type: "button", class: "chip", title: "Passo a passo, significado das palavras e ajustes de aparência", onclick: ajuda }, "Ajuda e aparência"));
