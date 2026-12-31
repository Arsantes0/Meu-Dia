// Janela do Sistema: usada no Tempo (junto ao banco) e no Foco.
import { somaDias, hojeBR, fmt as dataBR } from "./datas.js";
import { confirmar, h } from "./dom.js";
import { avaliar, nivel, paraArquivar, rank } from "./portais.js";

let estado = null, erro = "";
export const resultado = (mp, hoje, desde) => avaliar(estado, mp, hoje, desde);

export async function enviar(b) {
  try {
    const r = await fetch("/api/portais", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro || "Erro " + r.status);
    estado = d.portais; erro = "";
  } catch (e) { erro = e.message; }
  document.dispatchEvent(new CustomEvent("portais:mudou"));
}
export async function sincronizar(mp, desde) {
  await enviar({ acao: "sync" });
  const a = estado && paraArquivar(estado, mp, hojeBR(), desde);
  if (a) await enviar({ acao: "arquivar", ...a });
}

export function desenhar(el, mp, desde, completo) {
  const hoje = hojeBR(), aviso = erro ? h("p", { class: "erro" }, erro) : null;
  if (!estado) { el.replaceChildren(...[aviso, completo ? h("p", { class: "mut" }, "Ative o banco de horas para abrir portais.") : null].filter(Boolean)); return; }
  const r = avaliar(estado, mp, hoje, desde), n = nivel(r.xp);
  const abertos = r.itens.filter((p) => !p.fechado && (completo || p.d === hoje));
  const cartao = (p) => {
    const tela = p.a === "Tela";
    let remarcar = null;
    if (completo && !p.r && p.d > hoje) {
      const s = somaDias(p.d, -((new Date(p.d + "T00:00:00Z").getUTCDay() + 6) % 7));
      const opcoes = [0, 1, 2, 3, 4, 5, 6].map((i) => somaDias(s, i)).filter((d) => d >= hoje && d !== p.d);
      remarcar = h("select", { "aria-label": "Remarcar portal", onchange: (ev) => ev.target.value && enviar({ acao: "remarcar", id: p.i, d: ev.target.value }) },
        h("option", { value: "" }, "Remarcar…"), opcoes.map((d) => h("option", { value: d }, dataBR(d))));
    }
    return h("div", { class: "portal" },
      h("b", { class: "portal-rank" }, rank(tela ? p.valor : p.m)),
      h("div", { class: "portal-corpo" },
        h("b", {}, p.n || `Portal de ${p.a}`),
        h("div", { class: "mut" }, `${p.d === hoje ? "Hoje" : dataBR(p.d)} · ${p.a} · ${tela ? "até " : ""}${p.m} min${p.s ? " · Sistema" : ""}`),
        p.d === hoje ? h("progress", { max: p.m, value: Math.min(p.feito, p.m), "aria-label": `${p.feito} de ${p.m} minutos` }) : null,
        h("div", { class: "mut" }, p.d === hoje && p.falta !== null ? `${p.feito} de ${p.m} min · se o dia acabar agora: ${p.efeito > 0 ? "+" : ""}${p.efeito} min` : `Vale ${p.valor} min`),
        completo ? h("div", { class: "portal-acoes" }, remarcar,
          h("button", { type: "button", class: "btn sec peq", onclick: (ev) => confirmar(ev.currentTarget, () => enviar({ acao: "cancelar", id: p.i }), p.d === hoje ? "Perder metade?" : "Cancelar mesmo?") }, p.d === hoje ? "Fugir" : "Cancelar")) : null));
  };
  el.replaceChildren(...[
    h("div", {}, h("b", {}, `Nível ${n.n}`), h("span", { class: "mut" }, ` · ${n.resta} de ${n.pede} XP`)),
    h("progress", { max: n.pede, value: n.resta, "aria-label": "Experiência" }),
    aviso,
    ...abertos.map(cartao),
    abertos.length ? null : h("p", { class: "mut" }, completo ? "Nenhum portal aberto." : "Nenhum portal hoje."),
    completo ? null : h("a", { href: "/tempo" }, "Abrir portais no Tempo"),
  ].filter(Boolean));
}
