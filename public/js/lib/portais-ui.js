// Janela do Sistema: completa na página Reino; no Foco, só o dia.
import { somaDias, hojeBR, fmt as dataBR } from "./datas.js";
import { confirmar, detalhes, h } from "./dom.js";
import { avancar, calendario } from "./imperio.js";
import { avaliar, clima, nivel, paraArquivar, rank } from "./portais.js";

let estado = null, erro = "";
export const temPortais = () => !!estado;
export const imperio = () => estado?.imp || null;
export const resultado = (mp, hoje, desde) => avaliar(estado, mp, hoje, desde);

let ctx = null; // registros usados para contar os portais
export async function enviar(b) {
  try {
    const r = await fetch("/api/portais", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro || "Erro " + r.status);
    estado = d.portais; erro = "";
  } catch (e) { erro = e.message; }
  if (b.acao === "cancelar" && ctx && !erro) await contar(); // a fuga pesa no reino na hora
  document.dispatchEvent(new CustomEvent("portais:mudou"));
}
async function contar() {
  const imp = avancar(estado, ctx.mp, hojeBR(), ctx.desde);
  if (JSON.stringify(imp) !== JSON.stringify(estado.imp)) await enviar({ acao: "reino", imp });
}
export async function sincronizar(mp, desde) {
  ctx = { mp, desde };
  await enviar({ acao: "ler" }); // a estabilidade atual decide a força dos portais da semana
  if (!estado) return;
  await contar(); // conta os portais e fecha os meses antes de abrir portais novos
  if (erro) return;
  await enviar({ acao: "sync", est: avaliar(estado, mp, hojeBR(), desde).estabilidade });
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
      h("b", { class: "portal-rank" }, rank(tela ? p.valor : p.m + (p.m2 || 0))),
      h("div", { class: "portal-corpo" },
        h("b", {}, p.n || (p.inv ? "Invasão" : p.o ? "Portal de elite (opcional)" : `Portal de ${p.a}`)),
        h("div", { class: "mut" }, `${p.d === hoje ? "Hoje" : dataBR(p.d)} · ${p.a2 ? `${p.a} ${p.m} min + ${p.a2} ${p.m2} min` : `${p.a} · ${tela ? "até " : ""}${p.m} min`}${p.s ? " · Sistema" : ""}`),
        p.d === hoje ? h("progress", { max: p.m + (p.m2 || 0), value: Math.min(p.feito, p.m + (p.m2 || 0)), "aria-label": `${p.feito} de ${p.m + (p.m2 || 0)} minutos` }) : null,
        h("div", { class: "mut" }, p.d === hoje && p.falta !== null ? `${p.feito} de ${p.m + (p.m2 || 0)} min · se o dia acabar agora: ${p.efeito > 0 ? "+" : ""}${p.efeito} min` : `Vale ${p.valor} min`),
        completo && !p.inv ? h("div", { class: "portal-acoes" }, remarcar,
          h("button", { type: "button", class: "btn sec peq", onclick: (ev) => confirmar(ev.currentTarget, () => enviar({ acao: "cancelar", id: p.i }), p.d === hoje && !p.o ? "Perder metade?" : "Cancelar mesmo?") }, p.d === hoje && !p.o ? "Fugir" : "Cancelar")) : null));
  };
  const sinal = (v) => (v > 0 ? ` ↑${v}` : v < 0 ? ` ↓${-v}` : "");
  const medidor = (nome, v, extra) => h("div", { class: "reino-lin" }, h("span", {}, nome), h("progress", { max: 100, value: v, "aria-label": nome }), h("b", {}, `${v}${extra}`));
  const reino = h("div", { class: "reino" },
    h("b", {}, `Reino: ${clima(r.estabilidade)}`),
    medidor("Estabilidade", r.estabilidade, ""),
    completo ? Object.entries(r.reino).map(([k, v]) => medidor(k, v, sinal(r.variacao[k]))) : null,
    completo ? h("p", { class: "mut" }, "As setas mostram a sua influência nesta semana.") : null);
  const num = (v) => v.toLocaleString("pt-BR");
  const imp = completo ? estado.imp : null, cal = imp && calendario(imp.mes), queda = imp && !imp.mes && imp.quedas.at(-1);
  const cronica = imp ? h("div", { class: "reino" },
    h("b", {}, `Ano ${cal.ano}, Mês ${cal.mes}`),
    h("div", {}, `População ${num(imp.pop)} · Tesouro ${num(imp.tes)} moedas`),
    h("div", { class: "mut" }, `Construções: ${imp.obras.join(", ") || "nenhuma ainda"}`),
    imp.ruinas.length ? h("div", { class: "mut" }, `Ruínas: ${imp.ruinas.join(", ")}`) : null,
    imp.rec ? h("div", { class: "mut" }, `Maior tesouro: ${num(imp.rec)} moedas`) : null,
    queda ? h("p", {}, `O reino anterior caiu após ${queda.meses} meses. Um novo foi fundado.`) : null) : null;
  const evolucao = completo && r.historico.length ? detalhes("portais-evolucao", "Minha evolução (8 semanas)", [r.historico.map((x) => h("div", { class: "mut" }, `Semana de ${dataBR(x.s)}: ${x.xp} XP · ${x.vitorias} vitória(s) em ${x.total} obrigatório(s)`,
      h("progress", { max: Math.max(1, ...r.historico.map((y) => y.xp)), value: x.xp, "aria-label": "XP da semana" })))]) : null;
  el.replaceChildren(...[
    cronica,
    reino,
    h("div", {}, h("b", {}, `Nível ${n.n}`), h("span", { class: "mut" }, ` · ${n.resta} de ${n.pede} XP · recorde ${r.recorde}`)),
    h("progress", { max: n.pede, value: n.resta, "aria-label": "Experiência" }),
    evolucao,
    aviso,
    ...abertos.map(cartao),
    abertos.length ? null : h("p", { class: "mut" }, completo ? "Nenhum portal aberto." : "Nenhum portal hoje."),
    completo ? null : h("a", { href: "/reino" }, "Ver o Reino"),
  ].filter(Boolean));
}
