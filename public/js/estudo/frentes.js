// Metas semanais por matéria ("frentes"): quanto já foi feito nesta semana (segunda a domingo), o que falta e o editor das metas.
import { salvarCfg } from "./acoes.js";
import { assuntoPor, corMateria, dia10 } from "./dados.js";
import { D } from "./estado.js";
import { campo, regua, tag } from "./ui.js";
import { dias, fmt, somaDias } from "../lib/datas.js";
import { detalhes, h } from "../lib/dom.js";
import { hm, plural } from "../lib/formato.js";

const metas = () => (D.cfg && D.cfg.semana) || {};

function semanaAtual() {
  const dow = new Date(D.hoje + "T12:00:00Z").getUTCDay(), ini = somaDias(D.hoje, -((dow + 6) % 7)), fim = somaDias(ini, 6);
  return { ini, fim, restam: dias(D.hoje, fim) + 1 };
}

function minutosPorMateria(ini) {
  const m = {};
  for (const s of D.sessoes) {
    const d = dia10(s); if (d < ini || d > D.hoje) continue;
    const a = assuntoPor(s.assunto), k = a && a.materia; if (k) m[k] = (m[k] || 0) + s.minutos;
  }
  return m;
}

export function painelFrentes() {
  const sem = semanaAtual(), g = metas(), feito = minutosPorMateria(sem.ini);
  const lista = Object.entries(g).map(([m, meta]) => ({ m, meta, v: feito[m] || 0 })).sort((x, y) => x.v / x.meta - y.v / y.meta); // as mais atrasadas primeiro
  const ok = lista.filter((x) => x.v >= x.meta).length;
  return h("div", { class: "painel" },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "📚 Metas da semana por matéria"), lista.length ? h("span", { class: "pill " + (ok === lista.length ? "ok" : "none") }, `${ok}/${lista.length}`) : null),
    lista.length ? [lista.map((x) => {
      const falta = Math.max(0, x.meta - x.v), cor = corMateria(x.m);
      const t = falta === 0 ? tag("ok", "✅ meta batida") : x.v === 0 && sem.restam <= 4 ? tag("pend", "parada") : tag("neu", `faltam ${hm(falta)}`);
      return h("div", { class: "prazo-lin" },
        h("div", { class: "topo" }, h("span", { class: "mat-n" }, h("i", { class: "pt", style: `background:${cor}` }), x.m), t),
        regua((x.v / x.meta) * 100, falta === 0 ? "var(--ok)" : cor),
        h("div", { class: "meta" }, `${hm(x.v)} de ${hm(x.meta)}` + (falta ? ` · ${hm(Math.ceil(falta / sem.restam))}/dia até domingo` : "")));
    }), h("p", { class: "meta" }, `Semana de ${fmt(sem.ini)} a ${fmt(sem.fim)} · ${plural(sem.restam, "dia restante", "dias restantes")}`)]
      : h("p", { class: "vazio" }, "Defina quanto tempo quer dar por semana a cada matéria para ver quais ficaram para trás."),
    detalhes("metasSemana", "Definir metas semanais", [formMetas()]));
}

function formMetas() {
  const g = metas(), mats = [...new Set([...D.assuntos.map((a) => a.materia).filter(Boolean), ...Object.keys(g)])].sort((x, y) => x.localeCompare(y, "pt-BR"));
  if (!mats.length) return h("p", { class: "vazio" }, "Cadastre assuntos com matéria para definir as metas.");
  return h("form", { class: "novo form-a", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target, semana = {};
    for (const i of f.querySelectorAll("input[data-m]")) { const n = Math.round(Number(i.value)); if (n >= 1) semana[i.dataset.m] = Math.min(10080, n); }
    const bt = f.querySelector("button"); bt.disabled = true;
    if (!(await salvarCfg({ semana }))) bt.disabled = false;
  } },
    mats.map((m) => campo(m, h("input", { type: "number", min: 0, max: 10080, inputmode: "numeric", placeholder: "min/semana", value: g[m] || "", "data-m": m }))),
    h("p", { class: "meta" }, "Em minutos por semana (ex.: 300 = 5 h). Deixe em branco para não ter meta nessa matéria."),
    h("button", { class: "btn" }, "Salvar metas"));
}
