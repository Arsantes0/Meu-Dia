// Sugestões de melhorias do site — aba da página Tarefas.
// Ficam salvas na configuração geral do app (linha "__config__" no Notion) e podem ser exportadas
// em Markdown, prontas para colar na conversa com a IA. Este módulo mantém o próprio estado e pede
// redesenho ao main.js através do gancho renderizar().
import { chamar } from "../sync.js";
import { renderizar } from "../estado.js";
import { $, h, confirmar } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { hojeBR } from "../../lib/datas.js";

let lista = [];        // espelho local de config.sugestoes
let carregando = false;
let carregada = false;
let erroCarga = false;
let rascunho = "";     // texto já digitado mas ainda não adicionado (sobrevive aos redesenhos)
let avisoTexto = "";
let avisoSeq = 0;
let editandoId = null;   // sugestão em modo de edição na tela

// ===== Carregamento / persistência =====
export async function carregarSugestoes() {
  if (carregando) return;
  carregando = true;
  try {
    const r = await chamar("/api/config");
    const cfg = r && r.config && typeof r.config === "object" ? r.config : {};
    lista = Array.isArray(cfg.sugestoes) ? cfg.sugestoes.map((x) => ({ ...x })) : [];
    carregada = true;
    erroCarga = false;
  } catch {
    erroCarga = true;
  } finally {
    carregando = false;
    aplicarRotuloSug();
    renderizar();
  }
}

async function obterConfig() {   // lê fresco a cada escrita: não perde metas ajustadas em outras páginas
  const r = await chamar("/api/config");
  return r && r.config && typeof r.config === "object" ? r.config : {};
}

async function persistir() {
  const cfg = await obterConfig();
  cfg.sugestoes = lista;
  await chamar("/api/config", cfg, "PUT");
}

function tentarSalvar(msgOk) {
  persistir()
    .then(() => { if (msgOk) aviso(msgOk); })
    .catch(() => {
      mostrarErro("Não consegui salvar as sugestões agora — os ajustes seguem na tela e serão tentados de novo sozinhos.");
    });
}

// ===== Ações =====
function adicionarDoFormulario() {
  const el = $("f-sug-texto");
  const texto = String(el?.value ?? "").trim();
  if (!texto) { aviso("Escreva a sugestão antes de adicionar."); return; }
  const item = { id: uid(), texto: texto.slice(0, 2000), estado: "ativa", criado: hojeBR() };
  lista.unshift(item);
  rascunho = "";
  if (el) el.value = "";
  const parecida = achouParecida(texto);
  renderizar();
  const baseAviso = item.texto.length >= 2000 ? "Sugestão adicionada (texto limitado a 2 mil caracteres)." : "Sugestão adicionada ✔";
  aviso(baseAviso + (parecida ? ` Parece-se com "${parecida.texto.length > 48 ? parecida.texto.slice(0, 48) + "…" : parecida.texto}". Vale conferir se não é caso de juntar.` : ""));
  tentarSalvar(null);
}

function alternar(id) {
  const x = ach(id);
  if (!x) return;
  x.estado = x.estado === "ativa" ? "concluida" : "ativa";
  renderizar();
  tentarSalvar(x.estado === "ativa" ? "Sugestão reativada." : "Marcada como concluída.");
}

function remover(id) {
  const i = lista.findIndex((x) => x.id === id);
  if (i < 0) return;
  lista.splice(i, 1);
  renderizar();
  tentarSalvar("Sugestão apagada.");
}

// Limpa apenas as sugestões já concluídas (mantém o que está ativo)
function limparConcluidas() {
  const n = lista.filter((x) => x.estado === "concluida").length;
  if (!n) { aviso("Não há sugestões concluídas para limpar."); return; }
  lista = lista.filter((x) => x.estado !== "concluida");
  editandoId = null;
  renderizar();
  tentarSalvar(`Removidas ${n} sugestão(ões) concluída(s).`);
}

function iniciarEdicao(id) { editandoId = id; renderizar(); }
function cancelarEdicao() { editandoId = null; renderizar(); }
function salvarEdicao(id, novoTexto) {
  const x = ach(id);
  if (!x) return;
  const t = String(novoTexto ?? "").trim();
  if (!t) { aviso("A sugestão não pode ficar vazia."); return; }
  x.texto = t.slice(0, 2000);
  editandoId = null;
  renderizar();
  tentarSalvar("Sugestão atualizada ✔");
}

const ach = (id) => lista.find((x) => x.id === id);
const uid = () => "sg" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Detecta texto parecido com alguma sugestão ativa (aviso de possível duplicidade, não bloqueia)
const normSug = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
function achouParecida(novoTexto) {
  const alvo = normSug(novoTexto);
  const palavrasA = alvo.split(/\s+/).filter((w) => w.length >= 4);
  const conjA = new Set(palavrasA);
  for (const x of lista) {
    if (x.estado === "concluida") continue;
    const palavrasB = normSug(x.texto).split(/\s+/).filter((w) => w.length >= 4);
    if (!palavrasB.length) continue;
    const conjB = new Set(palavrasB);
    let hits = 0;
    for (const w of conjA) if (conjB.has(w)) hits++;
    const jac = hits / new Set([...palavrasA, ...palavrasB]).size;
    if (jac >= 0.5 || alvo.includes(normSug(x.texto)) || normSug(x.texto).includes(alvo)) return x;
  }
  return null;
}

// Prioridades: alta > média > baixa > sem prioridade. Ordenação estável dentro do mesmo nível.
const ORDEM_PRIO = { alta: 0, media: 1, baixa: 2 };
const pesoPrio = (x) => (x.prioridade != null && ORDEM_PRIO[x.prioridade] !== undefined ? ORDEM_PRIO[x.prioridade] : 3);
const PRIO_ROTULO = { alta: "alta", media: "média", baixa: "baixa" };
const ordenaComPrioridade = (arr) => [...arr].sort((a, b) => {
  const d = pesoPrio(a) - pesoPrio(b);
  if (d !== 0) return d;
  return String(b.criado || "").localeCompare(String(a.criado || "")); // mais recentes primeiro
});

function setPrio(id, valor) {
  const x = ach(id);
  if (!x) return;
  x.prioridade = valor || undefined;         // sem prioridade não ocupa espaço no JSON
  if (!x.prioridade) delete x.prioridade;
  renderizar();
  persistir().catch(() => {});               // salva silencioso
}

// ===== Exportação =====
export function gerarMarkdown(itens, hoje) {
  const ativos = itens.filter((x) => x.estado !== "concluida");
  const cabecalho = [
    "# Sugestões para o site “Meu Dia”",
    `Exportadas em ${dataBR(hoje)} · ${ativos.length} sugestão(ões) ativa(s)`,
    "",
    "Por favor, considere as sugestões abaixo na próxima atualização do site.",
    "",
  ];
  if (!ativos.length) return cabecalho.join("\n") + "\nNenhuma sugestão ativa no momento.\n";
  const corpo = ativos.map((x, i) => {
    const partes = String(x.texto).split("\n");
    const linhas = [`${i + 1}. ${partes[0]}`];
    for (const l of partes.slice(1)) linhas.push("   " + l);
    const pr = x.prioridade && PRIO_ROTULO[x.prioridade] ? ` · prioridade ${PRIO_ROTULO[x.prioridade]}` : "";
    linhas.push(`   *(criada em ${dataBR(x.criado)}${pr})*`);
    return linhas.join("\n");
  }).join("\n\n");
  return cabecalho.join("\n") + corpo + "\n\n_Fim das sugestões ativas._\n";
}

function baixarAtivas() {
  const ativos = lista.filter((x) => x.estado !== "concluida");
  if (!ativos.length) { aviso("Nenhuma sugestão ativa para exportar."); return; }
  const md = gerarMarkdown(lista, hojeBR());
  baixar(new Blob([md], { type: "text/markdown;charset=utf-8" }), `sugestoes-meus-dia-${hojeBR()}.md`);
  aviso(`Exportadas ${ativos.length} sugestão(ões) ativa(s).`);
}

async function copiarAtivas() {
  const ativos = lista.filter((x) => x.estado !== "concluida");
  if (!ativos.length) { aviso("Nenhuma sugestão ativa para copiar."); return; }
  try {
    await navigator.clipboard.writeText(gerarMarkdown(lista, hojeBR()));
    aviso("Copiado — é só colar na conversa com a IA.");
  } catch {
    aviso("Não deu para copiar neste navegador; use a exportação (.md).");
  }
}

// ===== Renderização =====
export function telaSugestoes() {
  if (!carregada && !carregando) carregarSugestoes();
  const ativos = ordenaComPrioridade(lista.filter((x) => x.estado !== "concluida"));
  const feitos = ordenaComPrioridade(lista.filter((x) => x.estado === "concluida"));
  const blocos = [];

  blocos.push(h("div", { class: "card sug" },
    h("h2", { class: "u-mt0" }, "Melhorias para o site"),
    h("p", { class: "mut" }, "Anote o que você quer mudar ou acrescentar no app. As sugestões ativas ficam listadas abaixo e saem daqui exportadas de uma vez para a conversa com a IA."),
    h("label", { for: "f-sug-texto", class: "mut" }, "Nova sugestão"),
    areaTexto({
      id: "f-sug-texto", class: "sug-area", rows: "3", maxlength: "2000",
      placeholder: "Ex.: melhorar o gráfico semanal do Pedal com cores por tipo de pedal.",
      oninput: (e) => { rascunho = e.target.value; },
      onkeydown: (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); adicionarDoFormulario(); } },
    }, rascunho),
    h("div", { class: "acoes" }, h("button", { class: "btn", type: "button", onclick: adicionarDoFormulario }, "Adicionar sugestão")),
  ));

  blocos.push(h("div", { class: "sug-toolbar" },
    h("span", { class: "mut" }, `${ativos.length} ativa(s) · ${feitos.length} concluída(s)`),
    h("span", { class: "sug-acoes" },
      h("button", { class: "btn sec peq", type: "button", onclick: copiarAtivas }, "Copiar texto"),
      h("button", { class: "btn sec peq", type: "button", onclick: baixarAtivas }, "⬇ Exportar ativas (.md)"),
      h("button", { class: "btn sec peq", type: "button", onclick: (e) => confirmar(e.currentTarget, limparConcluidas, "Confirmar limpeza?") }, "Limpar concluídas"),
    ),
  ));
  blocos.push(h("p", { class: "mut", id: "sug-aviso" }, avisoTexto));

  if (erroCarga && !lista.length) {
    blocos.push(h("div", { class: "card vazio" },
      "Não foi possível carregar as sugestões.",
      h("button", { class: "btn sec peq", type: "button", onclick: carregarSugestoes }, "Tentar de novo"),
    ));
  } else if (carregando && !lista.length) {
    blocos.push(h("div", { class: "card vazio" }, "Carregando suas sugestões…"));
  } else if (!lista.length) {
    blocos.push(h("div", { class: "card vazio" }, "Nenhuma sugestão ainda — descreva a primeira logo acima."));
  } else if (ativos.length) {
    const box = h("div", { class: "card" }, h("h2", { class: "u-mt0" }, "Sugestões ativas"));
    ativos.forEach((x) => box.append(itemBloco(x)));
    blocos.push(box);
  } else {
    blocos.push(h("div", { class: "card vazio" }, "Nada ativo no momento — veja as concluídas abaixo."));
  }

  if (feitos.length) {
    const det = h("details", { class: "sug" }, h("summary", { class: "mut" }, `Concluídas (${feitos.length})`));
    feitos.forEach((x) => det.append(itemBloco(x, true)));
    blocos.push(det);
  }
  return blocos;
}

// Controle de prioridade da sugestão (define a ordem na lista e o rótulo na exportação)
function campoPrioridade(x) {
  const sel = h("select", { "aria-label": "Prioridade da sugestão", onchange: (e) => setPrio(x.id, e.target.value) },
    h("option", { value: "" }, "Sem prioridade"),
    h("option", { value: "alta" }, "Alta"),
    h("option", { value: "media" }, "Média"),
    h("option", { value: "baixa" }, "Baixa"));
  sel.value = x.prioridade || "";   // seleciona o valor atual (atributo value não marca a opção)
  return h("label", { class: "sug-prio" }, "Prioridade ", sel);
}

function itemBloco(x, concluida = false) {
  const editando = editandoId === x.id;
  return h("div", { class: "sug" + (concluida ? " sug-concluida" : "") },
    editando
      ? areaTexto({
          class: "sug-area", rows: "3", maxlength: "2000", id: "sug-edit-" + x.id,
          onkeydown: (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); salvarEdicao(x.id, e.target.value); } },
        }, x.texto, true)
      : h("div", { class: "sug-txt" }, x.texto),
    h("div", { class: "sug-rodape" },
      h("span", {}, `criada em ${dataBR(x.criado)}`),
      campoPrioridade(x),
      h("span", { class: "sug-acoes" },
        ...(editando
          ? [h("button", { class: "btn peq", type: "button", onclick: () => salvarEdicao(x.id, $("sug-edit-" + x.id)?.value ?? x.texto) }, "Salvar"),
             h("button", { class: "btn sec peq", type: "button", onclick: cancelarEdicao }, "Cancelar")]
          : [h("button", { class: "btn sec peq", type: "button", onclick: () => iniciarEdicao(x.id) }, "Editar"),
             h("button", { class: "btn sec peq", type: "button", onclick: () => alternar(x.id) }, concluida ? "Reativar" : "Concluir"),
             h("button", { class: "btn sec peq", type: "button", onclick: (e) => confirmar(e.currentTarget, () => remover(x.id), "Apagar mesmo?") }, "Apagar")]),
      ),
    ),
  );
}

// Rótulo da aba com o nº de sugestões ativas (chamado pelo main.js e após cada mudança)
export function aplicarRotuloSug() {
  const b = $("t-sug");
  if (!b) return;
  const n = lista.filter((x) => x.estado !== "concluida").length;
  const rot = n ? `Sugestões (${n})` : "Sugestões";
  if (b.textContent !== rot) b.textContent = rot;
}

// <textarea> não lê o atributo "value": o texto precisa ir na propriedade .value.
// Sem isso o campo de edição abria vazio e a "edição" virava uma reescrita.
// focar = true: ao abrir a edição, o cursor vai para o fim do texto original.
function areaTexto(attrs, texto, focar = false) {
  const el = h("textarea", attrs);
  el.value = String(texto ?? "");
  if (focar) setTimeout(() => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }, 0);
  return el;
}

// ===== Utilidades pequenas =====
function aviso(msg) {
  avisoTexto = msg;
  const seq = ++avisoSeq;
  atualizarAvisoDOM();
  setTimeout(() => { if (seq === avisoSeq) { avisoTexto = ""; atualizarAvisoDOM(); } }, 4000);
}

function atualizarAvisoDOM() {
  const el = $("sug-aviso");
  if (el) el.textContent = avisoTexto;
}

const dataBR = (iso) => {
  const s = String(iso || "");
  return s.length === 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : s;
};

function baixar(blob, nome) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = nome; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
