// Faixa de mensagem no topo (#msg): "" = erro, "ok" = sucesso, "warn" = aviso.
import { $ } from "../lib/dom.js";

// faixa de mensagem: "" = erro, "ok" = sucesso, "warn" = aviso (ex.: dados em cache)
export function msg(t, tipo) {
  const m = $("msg"); m.className = tipo || ""; m.replaceChildren();
  if (!t) return;
  const x = document.createElement("button"); x.type = "button"; x.className = "fechar"; x.textContent = "✕"; x.setAttribute("aria-label", "Fechar aviso"); x.onclick = () => msg("");
  const s = document.createElement("span"); s.textContent = t; m.append(s, x);
}
export const msgAtual = () => $("msg").firstChild?.textContent;
export function aviso(t, ok) {
  msg(t, ok ? "ok" : "");
  if (ok) setTimeout(() => { if (msgAtual() === t) msg(""); }, 3000);
}
