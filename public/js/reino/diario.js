// Cartão "Diário do reino": pede a história dos portais que ainda não têm uma.
import { imperio } from "../lib/portais-ui.js";
import { $, h } from "../lib/dom.js";
import { fmt } from "../lib/datas.js";

const ROTULO = { v: "Vitória", d: "Derrota", f: "Fuga" }, MAX_POR_VEZ = 7;
let dados = null, erro = "", ocupado = false;
const tentados = new Set();

async function chamar(opcoes) {
  const r = await fetch("/api/diario", { credentials: "same-origin", ...opcoes });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Erro " + r.status);
  return d;
}

// portais com resultado cuja história falta (ou mudou de derrota para vitória)
const faltando = () => Object.entries(imperio()?.vistos || {}).filter(([id, [res]]) =>
  ROTULO[res] && !tentados.has(id + res) && !dados.historias.some((x) => x.portal === id && x.titulo.startsWith(ROTULO[res])));

function desenhar() {
  const visivel = dados ? !!dados.ativa : !!erro;
  $("diario").hidden = !visivel;
  if (!visivel) return;
  const vistos = imperio()?.vistos || {};
  const efeito = (x) => { const v = vistos[x.portal]; if (!v || v[0] === "-") return ""; const [, hab, moedas] = v; return [hab ? `${hab > 0 ? "+" : ""}${hab} habitantes` : "", moedas ? `+${moedas} moedas` : ""].filter(Boolean).join(" · "); };
  $("diario-lista").replaceChildren(...[
    erro ? h("p", { class: "erro" }, erro) : null,
    ...(dados?.historias || []).slice(0, 10).map((x) => h("div", { class: "u-mt8" }, h("b", {}, x.titulo),
      h("div", { class: "mut" }, [fmt(x.data), efeito(x)].filter(Boolean).join(" · ")),
      h("p", { class: "cronica-texto" }, x.texto))),
    dados && !dados.historias.length ? h("p", { class: "mut" }, ocupado ? "O cronista está escrevendo…" : "Nenhum portal encerrado ainda.") : null,
  ].filter(Boolean));
}

export async function atualizarDiario() {
  if (ocupado) return desenhar();
  ocupado = true;
  try {
    dados ??= await chamar();
    if (dados.ativa) for (let n = 0, lista; n < MAX_POR_VEZ && (lista = faltando()).length; n++) {
      const [id, [res]] = lista.at(-1);
      tentados.add(id + res);
      desenhar();
      const { historia } = await chamar({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      dados.historias = [historia, ...dados.historias.filter((x) => x.portal !== id)].sort((a, b) => b.data.localeCompare(a.data));
    }
    erro = "";
  } catch (e) { erro = e.message; }
  ocupado = false;
  desenhar();
}
