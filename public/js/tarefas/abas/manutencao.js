// Aba Manutenção: tarefas de ciclo longo, filtros e cadastro de nova tarefa.
import { concluir, desfazer } from "../acoes.js";
import { EM_BREVE, MIN_MANUT, PERIODOS, R, TIPOS_SUGERIDOS } from "../config.js";
import { atrasada, ehManut, emBreve, feitaHoje, rotuloRepete, situacao, troca, tiposFormulario } from "../dados.js";
import { btnEditar, chipsComodos, formEditar, listaComodos } from "../edicao.js";
import { D, S, anunciar, renderizar } from "../estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "../sync.js";
import { btnDia, btnPular, btnPrioridade, campo, campoDataRapida } from "../ui.js";
import { dias, somaDias } from "../../lib/datas.js";
import { $, botaoLimpar, h } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { plural } from "../../lib/formato.js";
import { passaBusca } from "../../lib/busca-tarefa.js";

const baseTarefas = () => (S.busca ? D.tarefas.filter((t) => passaBusca(t, S.busca)) : D.tarefas);
export const semTipo = (t) => !t.tipo && t.status !== "Feito" && !String(t.id).startsWith("tmp:");
const FILTROS_SIT = [["Todas", () => true], ["Pendentes", atrasada], ["Nunca feitas", (t) => !t.ultima]];

// Diagnóstico das recorrentes: saúde = parte das que têm vencimento e estão em dia
function painel(lista) {
  const ativas = lista.filter((t) => t.status !== "Feito" && t.venc);
  const ok = ativas.filter((t) => !atrasada(t)).length;
  const pct = ativas.length ? Math.round((ok / ativas.length) * 100) : null;
  const nivel = pct == null ? "" : pct >= 80 ? "boa" : pct >= 50 ? "media" : "ruim";
  const numero = (n, rot) => h("div", {}, h("b", {}, n), h("span", {}, rot));
  const semData = lista.filter((t) => t.status !== "Feito" && !t.venc).length;
  return h("div", { class: "painel " + nivel },
    h("div", { class: "numeros" },
      numero(lista.length, "tarefas"), numero(lista.filter(atrasada).length, "pendentes"),
      numero(lista.filter(emBreve).length, `vencem em até ${EM_BREVE} dias`), numero(lista.filter((t) => !t.ultima).length, "nunca feitas")),
    h("div", {}, pct == null ? "Saúde do ciclo: sem tarefas com vencimento." : `Saúde do ciclo: ${{ boa: "boa", media: "pede um pouco de atenção", ruim: "pede atenção" }[nivel]} — ${pct}% em dia (${ok} de ${ativas.length})` + (semData ? ` · ${semData} sem data` : "")),
    h("div", { class: "regua", "aria-hidden": "true" }, h("i", { "data-w": pct || 0 })));
}

// Classificação em lote das tarefas sem tipo (V120/V122): aplica o tipo escolhido de uma vez em todas elas.
// Exportado para uso também pela aba Hoje ("Todas") — mesma ferramenta, mesmo comportamento.
export function painelClassificarSemTipo(extra = null) {
  const sem = D.tarefas.filter(semTipo);
  if (!sem.length) return null;
  const tiposUnicos = [...new Set([...TIPOS_SUGERIDOS, ...tiposFormulario()])];
  const sel = h("select", { "aria-label": "Tipo para aplicar às tarefas sem tipo" },
    tiposUnicos.map((x) => h("option", { value: x, selected: x === (S.tipoLote || tiposUnicos[0]) ? "" : false }, x)));
  sel.onchange = () => { S.tipoLote = sel.value; }; // o tipo escolhido sobrevive aos redesenhos (ex.: ao filtrar)
  const prog = h("span", { class: "mut" }, "");
  const btn = h("button", { class: "btn peq", type: "button" }, `Classificar ${sem.length} tarefa(s)`);
  btn.onclick = async () => {
    if (btn.disabled) return;
    const tipo = sel.value;
    btn.disabled = true;
    prog.textContent = "Aplicando…";
    inicioGravacao();
    let feitos = 0, falhas = 0;
    for (let i = 0; i < sem.length; i += 3) {
      const lote = sem.slice(i, i + 3);
      await Promise.all(lote.map(async (t) => {
        try {
          await chamar(R + "/editar", { id: t.id, tipo });
          troca(t.id, { ...t, tipo });
          feitos++;
        } catch { falhas++; }
      }));
      prog.textContent = `Aplicando… ${Math.min(feitos + falhas, sem.length)}/${sem.length}`;
    }
    S.recarregar = true; // antes de fimGravacao, que é quem dispara a recarga
    fimGravacao();
    if (falhas) mostrarErro(`Classifiquei ${feitos} tarefa(s); ${falhas} não salvou agora.`);
    else anunciar(`${feitos} tarefa(s) classificada(s) como “${tipo}”.`);
  };
  return h("div", { class: "painel", style: "padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap" },
    h("span", { class: "mut" }, `🏷️ ${plural(sem.length, "tarefa sem tipo", "tarefas sem tipo")}:`),
    extra, sel, btn, prog);
}

export function telaManutencao() {
  const rec = baseTarefas().filter(ehManut);
  const SEM_TIPO = "__sem_tipo__";
  const nSemTipo = D.tarefas.filter(semTipo).length;
  const chipsTipo = [["Todas", "Todas"], ...tiposFormulario().map((x) => [x, x]), ...(nSemTipo ? [[SEM_TIPO, `Sem tipo (${nSemTipo})`]] : [])];
  if (!chipsTipo.some(([v]) => v === S.tipoFiltro)) S.tipoFiltro = "Todas";
  // "Sem tipo" lista todas as tarefas sem tipo (inclusive as que não são de manutenção), como o número do chip
  const doTipo = S.tipoFiltro === SEM_TIPO ? baseTarefas().filter(semTipo) : rec.filter((t) => S.tipoFiltro === "Todas" || t.tipo === S.tipoFiltro);
  const filtroSit = FILTROS_SIT.find(([n]) => n === S.sitFiltro)[1];
  const lista = doTipo.filter((t) => filtroSit(t) || t.id === S.editId).map((t) => ({ t, s: situacao(t) }))
    .sort((a, b) => (a.s.restantes ?? 1e9) - (b.s.restantes ?? 1e9));
  const atrasadas = rec.filter(atrasada).length;
  const nunca = rec.filter((t) => !t.ultima).length;
  $("resumo").textContent = `${rec.length} tarefas de manutenção · ${atrasadas ? plural(atrasadas, "pendente", "pendentes") : "nenhuma pendente"}` + (nunca ? ` · ${nunca} nunca feitas` : "") + (nSemTipo ? ` · ${plural(nSemTipo, "tarefa sem tipo", "tarefas sem tipo")}` : "");

  const chips = (rotulo, opcoes, atual, escolher) => [h("div", { class: "filtro" }, rotulo),
    h("div", { class: "chips", role: "group", "aria-label": rotulo }, opcoes.map(([valor, texto]) => h("button", { class: "chip", "aria-pressed": String(valor === atual), onclick: () => { escolher(valor); renderizar(); } }, texto)))];
  const itens = lista.map(({ t, s }) => {
    if (S.editId === t.id) return formEditar(t);
    const detalhe = !t.ultima ? "nunca concluída" : `há ${plural(dias(t.ultima, D.hoje), "dia", "dias")}`;
    const cic = t.repete ? rotuloRepete(t) : t.ciclo ? `ciclo de ${t.ciclo}` : "sem repetição";
    const venc = s.restantes == null ? cic : `${cic} · ` + (s.restantes === 0 ? "vence hoje" : s.restantes > 0 ? `vence em ${plural(s.restantes, "dia", "dias")}` : `pendente há ${plural(-s.restantes, "dia", "dias")}`);
    return h("div", { class: "item " + s.cls + (t.pend ? " pend" : "") },
      h("div", { class: "corpo" },
        h("div", { class: "nome" }, t.nome),
        h("div", { class: "meta" }, [t.tipo, ...t.comodos].filter(Boolean).join(" · "), " ", btnPrioridade(t)),
        h("div", { class: "meta" }, campoDataRapida(t), " · ", h("span", { class: "sit" }, s.texto), " · ", detalhe, " · ", venc, t.pend ? " · salvando…" : null),
        h("div", { class: "regua", "aria-hidden": "true" }, h("i", { "data-w": s.pct }))),
      h("div", { class: "acoes" },
        feitaHoje(t) ? h("button", { class: "btn sec", disabled: t.pend ? "" : false, onclick: () => desfazer(t.id) }, "Desfazer")
                     : h("button", { class: "btn", disabled: t.pend ? "" : false, onclick: () => concluir(t.id) }, "Concluí hoje"),
        btnDia(t),
        btnPular(t),
        btnEditar(t)));
  });
  return [painel(doTipo),
    ...chips("Tipo", chipsTipo, S.tipoFiltro, (v) => { S.tipoFiltro = v; }),
    ...chips("Situação", FILTROS_SIT.map(([n, f]) => [n, `${n} (${doTipo.filter(f).length})`]), S.sitFiltro, (v) => { S.sitFiltro = v; }),
    painelClassificarSemTipo(),
    ...(itens.length ? itens : [h("p", { class: "vazio" }, "Nenhuma tarefa com esses filtros.")])].filter(Boolean); // sem tarefa sem tipo, o painel é null
}

const mTipo = h("select", { name: "tipo" }, h("option", { value: "Doméstica" }, "Doméstica"));
const mComodos = h("input", { name: "comodos", placeholder: "ex.: Cozinha, Banheiro" });
const mChips = h("div", {});
const mCiclo = h("input", { name: "ciclo", type: "number", min: 7, max: 3650, inputmode: "numeric", required: true, value: 30 });
const mUltima = h("input", { name: "ultima", type: "date" });
const mVencInp = h("input", { name: "venc", type: "date" });

const formManut = h("form", { class: "item editar" },
  h("div", { class: "linha" }, campo("Tarefa", h("input", { name: "nome", required: true, maxlength: 200, placeholder: "ex.: Limpar filtro do ar-condicionado" }))),
  h("div", { class: "linha" }, campo("Tipo", mTipo), campo("Cômodos (separe por vírgula)", mComodos)),
  mChips,
  h("div", { class: "linha" },
    campo("Prioridade", h("select", { name: "prioridade" }, ["Média", "Alta", "Baixa"].map((p) => h("option", { value: p }, p)))),
    campo("Repete a cada (dias)", mCiclo)),
  h("div", { class: "chips mini", role: "group", "aria-label": "Períodos comuns" },
    PERIODOS.map((p) => h("button", { type: "button", class: "chip", onclick: () => { mCiclo.value = p[1]; } }, p[0]))),
  h("div", { class: "linha" },
    campo("Última vez que fez (opcional)", h("span", { class: "campo-com-limpar" }, mUltima, botaoLimpar(mUltima, "a última vez"))),
    campo("Próximo vencimento (opcional)", h("span", { class: "campo-com-limpar" }, mVencInp, botaoLimpar(mVencInp, "o vencimento")))),
  h("div", { class: "meta" }, "Sem vencimento e sem última conclusão, a tarefa fica sem data. Com última conclusão, o vencimento cai um ciclo depois."),
  h("div", { class: "linha" }, h("button", { class: "btn" }, "Adicionar tarefa")));

export const caixaManut = h("details", {}, h("summary", {}, "＋ Nova tarefa de manutenção"), formManut);
caixaManut.hidden = true;
export function atualizaFormManut() {
  caixaManut.hidden = !(S.logado && S.temDados && S.aba === "manut");
  if (caixaManut.hidden) return;
  mUltima.max = D.hoje;
  const escolhido = mTipo.value || "Doméstica";
  mTipo.replaceChildren(...tiposFormulario().map((x) => h("option", { value: x }, x)));
  mTipo.value = escolhido;
  const assinatura = [...new Set(D.tarefas.flatMap((t) => t.comodos))].sort().join("|");
  if (assinatura !== S.assinaturaComodos) {
    S.assinaturaComodos = assinatura;
    const chips = chipsComodos(mComodos);
    mChips.replaceChildren(...(chips ? [chips] : []));
  }
}

async function criarManut(ev) {
  ev.preventDefault();
  if (!S.temDados) return;
  const el = formManut.elements, v = Object.fromEntries(new FormData(formManut));
  const nome = v.nome.trim(), ciclo = Math.round(Number(v.ciclo));
  if (!nome) return mostrarErro("Informe o nome da tarefa.");
  if (!(ciclo >= MIN_MANUT && ciclo <= 3650)) return mostrarErro("Na manutenção, o ciclo deve ser de 7 a 3650 dias.");
  if (v.ultima && v.ultima > D.hoje) return mostrarErro("A última conclusão não pode estar no futuro.");
  const tipo = v.tipo;
  const comodos = [...new Set(listaComodos(v.comodos))];
  const venc = v.venc || (v.ultima ? somaDias(v.ultima, ciclo) : null);
  const envio = { nome, tipo, comodos, prioridade: v.prioridade, ciclo, venc: venc || undefined, ultima: v.ultima || undefined };
  const tmp = { id: "tmp:" + ++S.seqTmp, nome, tipo, comodos, prioridade: v.prioridade, ciclo, ultima: v.ultima || null, venc: venc || null, status: "A fazer", pend: true };
  inicioGravacao(); D.tarefas.push(tmp);
  S.tipoFiltro = "Todas"; S.sitFiltro = "Todas"; // para a tarefa nova não ficar escondida
  formManut.reset(); mTipo.value = "Doméstica"; renderizar();
  try {
    const r = await chamar(R + "/criar", envio);
    troca(tmp.id, r.tarefa);
  } catch (e) {
    D.tarefas = D.tarefas.filter((t) => t.id !== tmp.id);
    if (!e.login && !el.nome.value) for (const [k, val] of Object.entries(v)) el[k].value = val;
    falhaGravacao("criar a tarefa " + nome, e);
  } finally { fimGravacao(); }
}
formManut.addEventListener("submit", criarManut);
// volta ao estado inicial quando a sessão termina
export function reiniciaManut() { formManut.reset(); caixaManut.open = false; caixaManut.hidden = true; }
