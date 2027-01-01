// IA no Foco (plano do dia) e em Tarefas (preencher por frase). Só sugere; quem confirma é você.
import { $, h } from "./dom.js";
import { fmt, hojeBR, somaDias } from "./datas.js";
import { enviar } from "./portais-ui.js";

async function api(caminho, corpo) {
  const r = await fetch(caminho, { credentials: "same-origin", ...(corpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) } : {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Erro " + r.status);
  return d;
}
const AVISO = "O texto é enviado ao Google (Gemini). Evite nomes reais e assuntos íntimos.";

function tarefas(form) {
  const campo = h("input", { placeholder: "Ex.: limpar o banheiro toda semana", maxlength: "300", "aria-label": "Descrever a tarefa em uma frase" });
  const saida = h("p", { class: "meta u-w100", role: "status" }, AVISO);
  const valores = (nome) => [...form.elements[nome].options].map((o) => o.value).filter((v) => v && v !== "sem");
  const preencher = async () => {
    if (!campo.value.trim() || botao.disabled) return;
    botao.disabled = true; saida.textContent = "Preenchendo…";
    try {
      const { tarefa: t } = await api("/api/ia", { acao: "frase", frase: campo.value, tipos: valores("tipo"), ciclos: valores("ciclo") });
      const por = (nome, v) => { const el = form.elements[nome]; el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
      por("nome", t.nome); por("tipo", t.tipo); por("ciclo", t.ciclo);
      por("quando", !t.data ? "sem" : t.data === hojeBR() ? "hoje" : "data");
      if (t.data) por("data", t.data);
      saida.textContent = "Confira os campos e adicione a tarefa.";
    } catch (e) { saida.textContent = e.message; }
    botao.disabled = false;
  };
  const botao = h("button", { type: "button", class: "btn sec", onclick: preencher }, "Preencher com IA");
  campo.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); preencher(); } });
  form.prepend(h("div", { class: "u-w100" }, campo, botao), saida);
}

function foco(app) {
  const tempo = h("select", { "aria-label": "Tempo disponível" }, [30, 60, 120, 240].map((m) => h("option", { value: m, selected: m === 60 ? "" : false }, m < 60 ? `${m} min` : `${m / 60} h`)));
  const saida = h("p", { class: "cronica-texto", role: "status", style: "white-space:pre-line" });
  const botao = h("button", { type: "button", class: "btn", onclick: async () => {
    botao.disabled = true; saida.textContent = "Montando o plano…";
    try {
      const hoje = hojeBR();
      const [t, p] = await Promise.all([api("/api/tarefas/dados"), api("/api/portais", { acao: "ler" })]);
      const pendentes = (t.tarefas || []).filter((x) => x.status !== "Feito" && x.venc && x.venc.slice(0, 10) <= hoje).sort((a, b) => a.venc.localeCompare(b.venc));
      const portais = (p.portais?.l || []).filter((x) => x.d === hoje && !x.f);
      saida.textContent = (await api("/api/ia", { acao: "plano", tarefas: pendentes.map(({ nome, venc, tipo }) => ({ nome, venc, tipo })), portais, minutos: Number(tempo.value) })).texto;
    } catch (e) { saida.textContent = e.message; }
    botao.disabled = false;
  } }, "Sugerir plano");
  app.before(h("div", { class: "card" }, h("h2", {}, "Plano do dia"), tempo, " ", botao, saida,
    h("div", { class: "mut" }, "Nomes, tipos e prazos das tarefas pendentes e os portais de hoje são enviados ao Google (Gemini).")));
}

function portais(botaoCriar) {
  const pedido = h("input", { placeholder: "Ex.: semana de prova (opcional)", maxlength: "300", "aria-label": "Objetivo para os portais" });
  const saida = h("div", { role: "status" });
  const botao = h("button", { type: "button", class: "btn", onclick: async () => {
    botao.disabled = true; saida.textContent = "Pensando nos portais…";
    try {
      const desde = somaDias(hojeBR(), -14), medias = {};
      for (const x of (await api("/api/tudo")).registros) if (x.data >= desde && x.data < hojeBR()) medias[x.categoria] = (medias[x.categoria] || 0) + (x.minutos || 0) / 14;
      const abertos = ((await api("/api/portais", { acao: "ler" })).portais?.l || []).filter((x) => !x.f && x.d >= hojeBR()).map(({ a, d }) => ({ a, d }));
      const { portais: l } = await api("/api/ia", { acao: "portais", pedido: pedido.value, medias, abertos });
      saida.replaceChildren(...l.map((p) => {
        const abrir = h("button", { type: "button", class: "btn sec peq", onclick: async () => { abrir.disabled = true; await enviar({ acao: "criar", ...p }); abrir.textContent = "Enviado"; } }, "Abrir");
        return h("div", { class: "premio" }, h("span", {}, `${p.n || p.a} · ${fmt(p.d)} · ${p.a} ${p.a === "Tela" ? "até " : ""}${p.m} min`), abrir);
      }));
    } catch (e) { saida.textContent = e.message; }
    botao.disabled = false;
  } }, "Sugerir portais com IA");
  botaoCriar.closest("details").before(h("div", { class: "u-mt8" }, pedido, " ", botao, saida,
    h("div", { class: "mut" }, "O objetivo, suas médias de minutos e as áreas e datas dos portais abertos são enviados ao Google (Gemini).")));
}

if ($("portal-criar")) portais($("portal-criar"));
else if ($("novo")) tarefas($("novo"));
else if ($("app")) foco($("app"));
