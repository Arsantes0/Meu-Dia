// Roteiro do mestrado: fases do plano de ação, andamento de cada fase e carga dos itens como assuntos.
// Uma fase reúne os assuntos cujo PRAZO cai dentro das datas dela; marque o assunto como "Dominado" ao concluir.
import { novoAssunto, salvarCfg } from "./acoes.js";
import { D, IDX, renderizar } from "./estado.js";
import { regua, tag } from "./ui.js";
import { dias, fmt } from "../lib/datas.js";
import { detalhes, h } from "../lib/dom.js";
import { hm, plural } from "../lib/formato.js";

// Ajuste aqui as datas e os itens do plano. Cada item: [título do assunto, matéria].
export const FASES = [
  { nome: "Curto prazo", periodo: "jan–mar/2027", ini: "2027-01-01", fim: "2027-03-31", itens: [
    ["Matricular-se em 1–2 cursos AVAMEC (certificado)", "Cursos"],
    ["Preparar a certidão de proficiência (meta B1 / nota ≥ 7)", "Idioma"],
    ["Baixar as referências dos Anexos e fazer fichamentos", "Fichamentos"],
    ["Esqueleto do anteprojeto em tópicos (autoavaliar pelo barema)", "Anteprojeto"],
    ["Acompanhar editais (PPGLinC, PGEDU) e comunidades", "Editais"] ] },
  { nome: "Médio prazo", periodo: "abr–jun/2027", ini: "2027-04-01", fim: "2027-06-30", itens: [
    ["Versão completa do anteprojeto (objeto, objetivos, fundamentação, cronograma, ética)", "Anteprojeto"],
    ["Praticar a apresentação oral de 10 minutos (gravar e revisar)", "Apresentação oral"],
    ["Aluno especial, monitoria, estágio ou docência voluntária", "Experiência docente"],
    ["Submissão à PND (teste de nivelamento profissional)", "Editais"] ] },
  { nome: "Janela crítica", periodo: "jul–ago/2027", ini: "2027-07-01", fim: "2027-08-31", itens: [
    ["Inscrição: documentos, GRU/isenção, até 3 orientadores, necessidades especiais", "Inscrição"],
    ["Simular a prova escrita com as obras do Anexo II", "Prova escrita"],
    ["Revisar o anteprojeto anonimizado", "Anteprojeto"],
    ["Montar o roteiro de arguição", "Prova oral"] ] },
];

const mesmo = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
// Datas ajustadas pela interface (ficam na config sincronizada, em estudo.mestrado.datas)
function datasExtra() { try { return (D.cfg && D.cfg.mestrado && D.cfg.mestrado.datas) || {}; } catch { return {}; } }
function fasesAtivas() {
  const ex = datasExtra();
  const ok = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  return FASES.map((f) => {
    const o = ex[f.nome] || {};
    return { ...f, ini: ok(o.ini) ? o.ini : f.ini, fim: ok(o.fim) ? o.fim : f.fim };
  });
}
const itensFaltando = () => fasesAtivas().flatMap((f) => f.itens.map(([titulo, materia]) => ({ titulo, materia, prazo: f.fim })))
  .filter((i) => !D.assuntos.some((a) => mesmo(a.titulo, i.titulo)));

let carregando = false;
async function carregarRoteiro(bt) {
  if (carregando) return;
  carregando = true; bt.disabled = true;
  try { for (const i of itensFaltando()) if (!(await novoAssunto(i))) break; } finally { carregando = false; }
}

// concluído = Dominado ou meta de itens cumprida; o progresso conta também o andamento parcial de quem tem meta de itens
const concluido = (a) => a.status === "Dominado" || (a.metaItens > 0 && (a.feitos || 0) >= a.metaItens);
const fracao = (a) => (concluido(a) ? 1 : a.metaItens > 0 ? (a.feitos || 0) / a.metaItens : 0);
function andamento(f) {
  const lista = D.assuntos.filter((a) => a.prazo && a.prazo >= f.ini && a.prazo <= f.fim);
  return { lista, dom: lista.filter(concluido).length, prog: lista.reduce((s, a) => s + fracao(a), 0), pendentes: lista.filter((a) => !concluido(a)).sort((x, y) => x.prazo.localeCompare(y.prazo)), min: lista.reduce((s, a) => s + (IDX.assunto[a.id] || 0), 0) };
}

function situacao(f) {
  if (D.hoje < f.ini) { const d = dias(D.hoje, f.ini); return ["neu", `começa em ${plural(d, "dia", "dias")}`]; }
  if (D.hoje <= f.fim) return ["warn", `em andamento · ${plural(dias(D.hoje, f.fim), "dia", "dias")} para o fim`];
  return ["neu", "encerrada"];
}
// Editor das datas das fases: grava na configuração sincronizada e vale no lugar das datas padrão do roteiro.
function formDatasFases() {
  const ex = datasExtra();
  return h("form", { class: "novo form-a", onsubmit: async (e) => {
    e.preventDefault();
    const bt = e.target.querySelector("button"); bt.disabled = true;
    const datas = {};
    for (const inp of e.target.querySelectorAll("input[data-fase]")) {
      const [nome, campo] = inp.dataset.fase.split("|");
      (datas[nome] ||= {})[campo] = inp.value;
    }
    const ok = await salvarCfg({ mestrado: { datas } });
    if (!ok) bt.disabled = false; else renderizar();
  } },
    FASES.map((f) => {
      const cur = { ini: f.ini, fim: f.fim, ...(ex[f.nome] || {}) };
      return h("div", { style: "margin-bottom:10px" },
        h("b", {}, f.nome),
        h("div", { style: "display:flex;gap:10px;margin-top:4px;flex-wrap:wrap" },
          h("label", { style: "font-size:.85rem;color:var(--mute)" }, "Início ", h("input", { type: "date", value: cur.ini || "", "data-fase": `${f.nome}|ini`, style: "margin-left:4px" })),
          h("label", { style: "font-size:.85rem;color:var(--mute)" }, "Fim ", h("input", { type: "date", value: cur.fim || "", "data-fase": `${f.nome}|fim`, style: "margin-left:4px" }))));
    }),
    h("p", { class: "meta" }, "As datas ajustadas passam a valer na página e ficam salvas junto da sua configuração."),
    h("button", { class: "btn" }, "Salvar datas"));
}

export function painelMestrado() {
  const fases = fasesAtivas(), jan = fases[fases.length - 1], falta = itensFaltando(), atual = fases.find((f) => D.hoje <= f.fim) || null;
  const contagem = D.hoje < jan.ini ? tag(dias(D.hoje, jan.ini) <= 60 ? "warn" : "neu", `⏳ ${plural(dias(D.hoje, jan.ini), "dia", "dias")} para a janela crítica`)
    : D.hoje <= jan.fim ? tag("warn", `🚨 Janela aberta · ${plural(dias(D.hoje, jan.fim), "dia", "dias")}`) : tag("neu", "Janela encerrada");
  return h("div", { class: "painel" },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "🎓 Rumo ao mestrado"), contagem),
    fases.map((f) => {
      const a = andamento(f), [cls, txt] = situacao(f), pct = a.lista.length ? (a.prog / a.lista.length) * 100 : 0;
      return h("div", { class: "prazo-lin" },
        h("div", { class: "topo" }, h("div", { class: "nome" }, f.nome, h("small", {}, ` · ${f.periodo}`)), tag(cls, txt)),
        a.lista.length ? [regua(pct, "var(--primary)"), h("div", { class: "meta" }, `${a.dom} de ${plural(a.lista.length, "assunto concluído", "assuntos concluídos")} · ${hm(a.min)} estudados`)]
          : h("div", { class: "meta" }, "Nenhum assunto com prazo nesta fase."),
        f === atual && a.pendentes.length ? h("div", { class: "meta" }, h("b", {}, "Próximos: "), a.pendentes.slice(0, 4).map((x) => `${x.titulo} (${fmt(x.prazo)})`).join(" · ")) : null);
    }),
    falta.length ? h("button", { class: "btn sec", onclick: (e) => carregarRoteiro(e.currentTarget) }, `Adicionar ${plural(falta.length, "item do roteiro", "itens do roteiro")} como assuntos`) : null,
    detalhes("datasRoteiro", "Ajustar datas das fases", [formDatasFases()]),
    h("p", { class: "meta" }, "Os assuntos do roteiro recebem como prazo o fim da fase. Marque como Dominado (ou cumpra a meta de itens) ao concluir; você pode editar prazos e metas na aba Assuntos."));
}
