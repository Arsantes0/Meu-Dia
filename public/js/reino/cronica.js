// Cartão "Crônica do reino". A escrita abre aos domingos.
import { imperio, resultado } from "../lib/portais-ui.js";
import { calendario } from "../lib/imperio.js";
import { segunda } from "../lib/portais.js";
import { $, detalhes, h } from "../lib/dom.js";
import { hojeBR } from "../lib/datas.js";

let dados = null, erro = "", carregando = false, enviando = false, mp = {}, desde = null;

async function chamar(opcoes) {
  const r = await fetch("/api/cronica", { credentials: "same-origin", ...opcoes });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Erro " + r.status);
  return d;
}
export async function carregarCronica(registros, inicio) {
  mp = registros; desde = inicio;
  if (dados || carregando) return;
  carregando = true;
  try { dados = await chamar(); erro = ""; } catch (e) { erro = e.message; }
  carregando = false;
  renderCronica();
}

$("cronica-escrever").addEventListener("click", async () => {
  const relato = $("cronica-relato").value.trim();
  if (enviando || !desde) return;
  enviando = true; erro = ""; renderCronica();
  const hoje = hojeBR(), r = resultado(mp, hoje, desde);
  const semana = r.historico.find((x) => x.s === segunda(hoje));
  const imp = imperio(), mundo = imp && { ...calendario(imp.mes), populacao: imp.pop, tesouro: imp.tes, construcoes: imp.obras, ruinas: imp.ruinas };
  try {
    const { capitulo } = await chamar({ method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ relato, reino: r.reino, estabilidade: r.estabilidade, vitorias: semana?.vitorias || 0, total: semana?.total || 0, mundo }) });
    dados.capitulos = [capitulo, ...dados.capitulos.filter((c) => c.data !== capitulo.data)];
    $("cronica-relato").value = "";
  } catch (e) { erro = e.message; }
  enviando = false; renderCronica();
});

export function renderCronica() {
  // sem DB_CRONICA o cartão some; se a leitura falhou, fica visível para mostrar o erro
  const visivel = dados ? !!dados.ativa : !!erro;
  $("cronica").hidden = !visivel;
  if (!visivel) return;
  const lista = dados?.capitulos || [];
  const hoje = hojeBR(), domingo = new Date(hoje + "T00:00:00Z").getUTCDay() === 0;
  const feito = lista.find((c) => c.data === hoje);
  $("cronica-escrita").hidden = !domingo || !dados;
  $("cronica-escrever").disabled = enviando;
  $("cronica-escrever").textContent = enviando ? "Escrevendo…" : feito ? "Reescrever o capítulo de hoje" : "Escrever o capítulo";
  const [ultimo, ...antigos] = lista;
  const corpo = (c) => [h("p", { class: "cronica-texto" }, c.texto), h("div", { class: "mut" }, c.origem === "IA" ? "Escrito pela IA" : "Texto simples, sem IA")];
  $("cronica-lista").replaceChildren(...[
    erro ? h("p", { class: "erro" }, erro) : null,
    domingo ? null : h("p", { class: "mut" }, "A escrita abre no domingo."),
    ultimo ? h("div", {}, h("b", {}, ultimo.titulo), ...corpo(ultimo)) : dados ? h("p", { class: "mut" }, "Nenhum capítulo ainda.") : null,
    antigos.length ? detalhes("cronica-antigos", "Capítulos anteriores", antigos.map((c) => h("div", { class: "u-mt8" }, h("b", {}, c.titulo), ...corpo(c)))) : null,
  ].filter(Boolean));
}
