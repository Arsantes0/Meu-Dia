// Sugestões de melhorias do site — aba da página Tarefas.
// Ficam salvas na configuração geral do app (linha "__config__" no Notion) e podem ser exportadas
// em Markdown, prontas para colar na conversa com a IA. Este módulo mantém o próprio estado e pede
// redesenho ao main.js através do gancho renderizar().
import { chamar } from "../sync.js";
import { renderizar } from "../estado.js";
import { $, h, confirmar } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { hojeBR } from "../../lib/datas.js";

import { baixarArquivo as baixar, criarZip } from "../../lib/exportar.js";
let lista = [];        // espelho local de config.sugestoes
let carregando = false;
let carregada = false;
let erroCarga = false;
let rascunho = "";     // texto já digitado mas ainda não adicionado (sobrevive aos redesenhos)
let avisoTexto = "";
let avisoSeq = 0;
let editandoId = null;   // sugestão em modo de edição na tela
let imgsRascunho = [];   // prints escolhidos para a nova sugestão (data URL; só sobem ao Notion ao adicionar)
let enviando = false;    // enviando imagens agora (trava os botões para não duplicar)
const MAX_IMGS = 4;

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
async function adicionarDoFormulario() {
  if (enviando) return;
  const el = $("f-sug-texto");
  const texto = String(el?.value ?? "").trim();
  if (!texto) { aviso("Escreva a sugestão antes de adicionar."); return; }
  const ids = [];
  if (imgsRascunho.length) {
    enviando = true; renderizar();
    try {
      for (let i = 0; i < imgsRascunho.length; i++) {
        aviso(`Enviando imagem ${i + 1} de ${imgsRascunho.length}…`);
        ids.push(await enviarImagem(imgsRascunho[i]));
      }
    } catch (e) {
      ids.forEach(apagarImagemRemota);   // não deixa imagem órfã no Notion
      enviando = false; renderizar();
      mostrarErro(e);
      return;
    }
    enviando = false;
  }
  const item = { id: uid(), texto: texto.slice(0, 2000), estado: "ativa", criado: hojeBR() };
  if (ids.length) item.imgs = ids;
  lista.unshift(item);
  rascunho = "";
  imgsRascunho = [];
  if (el) el.value = "";
  const parecida = achouParecida(texto);
  renderizar();
  const baseAviso = item.texto.length >= 2000 ? "Sugestão adicionada (texto limitado a 2 mil caracteres)." : "Sugestão adicionada ✔";
  aviso(baseAviso + (parecida ? ` Parece-se com "${parecida.texto.length > 48 ? parecida.texto.slice(0, 48) + "…" : parecida.texto}". Vale conferir se não é caso de juntar.` : ""));
  tentarSalvar(null);
}

// ===== Imagens (prints) =====
const urlImg = (id) => `/api/sugestao/imagem?id=${encodeURIComponent(id)}`;

// Visualizador de prints em tela cheia (dialog nativo): abre ao clicar na miniatura de uma sugestão.
let luzDialog = null;
function garantirLuz() {
  if (luzDialog && luzDialog.isConnected) return luzDialog;
  const d = document.createElement("dialog");
  d.className = "sug-luz";
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });       // clique fora fecha
  d.addEventListener("keydown", (e) => { if (e.key === "Escape") d.close(); }); // ESC também fecha
  document.body.appendChild(d);
  luzDialog = d;
  return d;
}
function abrirLuz(imgs, idx = 0) {
  if (!imgs || !imgs.length) return;
  const d = garantirLuz();
  let i = Math.max(0, Math.min(idx, imgs.length - 1));
  const mover = (delta) => { i = (i + delta + imgs.length) % imgs.length; desenhar(); };
  function desenhar() {
    d.replaceChildren();
    d.append(
      h("button", { class: "sug-luz-x", type: "button", "aria-label": "Fechar imagem", onclick: () => d.close() }, "✕"),
      h("img", { src: urlImg(imgs[i]), alt: `Print ${i + 1} da sugestão` }),
      imgs.length > 1
        ? h("div", { class: "sug-luz-nav" },
            h("button", { class: "btn sec peq", type: "button", "aria-label": "Print anterior", onclick: () => mover(-1) }, "‹"),
            h("span", { class: "sug-luz-count" }, `${i + 1} de ${imgs.length}`),
            h("button", { class: "btn sec peq", type: "button", "aria-label": "Próximo print", onclick: () => mover(1) }, "›"))
        : null,
    );
  }
  desenhar();
  if (!d.open) d.showModal();
}

// Reduz o print no aparelho (lado maior 1600 px, JPEG) para caber no envio sem perder a leitura do texto na tela
async function reduzirImagem(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error("Escolha um arquivo de imagem.");
  const bmp = typeof createImageBitmap === "function" ? await createImageBitmap(file).catch(() => null) : null;
  let img = bmp;
  if (!img) img = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error("Não foi possível ler a imagem.")); }; i.src = u; });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  if (bmp && bmp.close) bmp.close();
  let q = 0.85, url = c.toDataURL("image/jpeg", q);
  while (url.length > 1_400_000 && q > 0.4) { q -= 0.15; url = c.toDataURL("image/jpeg", q); }
  if (url.length > 1_900_000) throw new Error("Imagem grande demais. Escolha uma menor.");
  return url;
}

// Envio direto (sem a fila de reenvio: o corpo é grande demais para ficar guardado no aparelho)
async function enviarImagem(dataUrl) {
  let r;
  try {
    r = await fetch("/api/sugestao/imagem", {
      method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imagem: dataUrl }), signal: AbortSignal.timeout(30000),
    });
  } catch { throw new Error("Não consegui enviar a imagem agora (sem conexão ou demora). Tente de novo."); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error("Sessão expirada. Entre novamente.");
  if (!r.ok || !d.id) throw new Error(d.erro || "Não foi possível enviar a imagem.");
  return d.id;
}

function apagarImagemRemota(id) { chamar(urlImg(id), null, "DELETE").catch(() => {}); }

function escolherArquivos(aoEscolher) {
  const inp = h("input", { type: "file", accept: "image/*", multiple: "", style: "display:none" });
  inp.addEventListener("change", () => { const fs = [...(inp.files || [])]; inp.remove(); if (fs.length) aoEscolher(fs); });
  document.body.append(inp); inp.click();
}

async function lerArquivos(files, vagas) {
  if (files.length > vagas) aviso(`Cada sugestão aceita até ${MAX_IMGS} imagens; usei as ${vagas} primeiras.`);
  const out = [];
  for (const f of files.slice(0, vagas)) {
    try { out.push(await reduzirImagem(f)); } catch (e) { mostrarErro(e); }
  }
  return out;
}

function escolherParaRascunho() {
  const vagas = MAX_IMGS - imgsRascunho.length;
  if (vagas <= 0) { aviso(`Máximo de ${MAX_IMGS} imagens por sugestão.`); return; }
  escolherArquivos(async (fs) => { imgsRascunho.push(...await lerArquivos(fs, vagas)); renderizar(); });
}

function escolherParaSugestao(id) {
  const x = ach(id);
  if (!x || enviando) return;
  const vagas = MAX_IMGS - (x.imgs?.length || 0);
  if (vagas <= 0) { aviso(`Máximo de ${MAX_IMGS} imagens por sugestão.`); return; }
  escolherArquivos(async (fs) => {
    const novas = await lerArquivos(fs, vagas);
    if (!novas.length) return;
    enviando = true; renderizar();
    const ids = [];
    try {
      for (let i = 0; i < novas.length; i++) { aviso(`Enviando imagem ${i + 1} de ${novas.length}…`); ids.push(await enviarImagem(novas[i])); }
    } catch (e) { mostrarErro(e); }
    enviando = false;
    if (ids.length) { x.imgs = [...(x.imgs || []), ...ids]; tentarSalvar(`${ids.length === 1 ? "Imagem anexada" : ids.length + " imagens anexadas"} ✔`); }
    renderizar();
  });
}

function tirarImagem(id, imgId) {
  const x = ach(id);
  if (!x) return;
  x.imgs = (x.imgs || []).filter((i) => i !== imgId);
  if (!x.imgs.length) delete x.imgs;
  apagarImagemRemota(imgId);
  renderizar();
  tentarSalvar("Imagem removida.");
}

function alternar(id) {
  const x = ach(id);
  if (!x) return;
  x.estado = x.estado === "ativa" ? "concluida" : "ativa";
  renderizar();
  tentarSalvar(x.estado === "ativa" ? "Sugestão reativada." : "Marcada como concluída.");
}

// Marca TODAS as sugestões ativas como concluídas de uma vez (V120).
function concluirAtivas() {
  const ativos = lista.filter((x) => x.estado !== "concluida");
  if (!ativos.length) { aviso("Não há sugestões ativas para concluir."); return; }
  ativos.forEach((x) => { x.estado = "concluida"; });
  editandoId = null;
  renderizar();
  tentarSalvar(`${ativos.length} sugestão(ões) marcada(s) como concluída(s).`);
}

function remover(id) {
  const i = lista.findIndex((x) => x.id === id);
  if (i < 0) return;
  (lista[i].imgs || []).forEach(apagarImagemRemota);
  lista.splice(i, 1);
  renderizar();
  tentarSalvar("Sugestão apagada.");
}

// Limpa apenas as sugestões já concluídas (mantém o que está ativo)
function limparConcluidas() {
  const n = lista.filter((x) => x.estado === "concluida").length;
  if (!n) { aviso("Não há sugestões concluídas para limpar."); return; }
  lista.filter((x) => x.estado === "concluida").forEach((x) => (x.imgs || []).forEach(apagarImagemRemota));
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
// caminhos: { idDaImagem: "imagens/sug1-1.jpg" } (só no .zip); sem ele, o texto apenas avisa quantas imagens existem.
function gerarMarkdown(itens, hoje, caminhos = null) {
  const ativos = itens.filter((x) => x.estado !== "concluida");
  const cabecalho = [
    "# Sugestões para o site “Meu Dia”",
    `Exportadas em ${dataBR(hoje)} · ${ativos.length} sugestão(ões) ativa(s)`,
    "",
    "Por favor, considere as sugestões abaixo na próxima atualização do site.",
    ...(caminhos ? ["Os prints citados estão na pasta `imagens/` deste pacote.", ""] : [""]),
  ];
  if (!ativos.length) return cabecalho.join("\n") + "\nNenhuma sugestão ativa no momento.\n";
  const corpo = ativos.map((x, i) => {
    const partes = String(x.texto).split("\n");
    const linhas = [`${i + 1}. ${partes[0]}`];
    for (const l of partes.slice(1)) linhas.push("   " + l);
    const imgs = x.imgs || [];
    if (imgs.length && caminhos) {
      linhas.push("");
      imgs.forEach((id, j) => { if (caminhos[id]) linhas.push(`   ![Print ${j + 1} da sugestão ${i + 1}](${caminhos[id]})`); });
      linhas.push("");
    } else if (imgs.length) {
      linhas.push(`   *(${imgs.length} imagem(ns) anexada(s) no app — use “Exportar com imagens (.zip)” para levá-las)*`);
    }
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
  const comImg = ativos.reduce((n, x) => n + (x.imgs?.length || 0), 0);
  aviso(`Exportadas ${ativos.length} sugestão(ões) ativa(s).` + (comImg ? ` ${comImg} imagem(ns) ficaram de fora: use o .zip para levá-las.` : ""));
}

// Pacote .zip: sugestoes.md + pasta imagens/ com os prints (o .md já aponta para eles)
async function baixarZipAtivas() {
  if (enviando) return;
  const ativos = lista.filter((x) => x.estado !== "concluida");
  if (!ativos.length) { aviso("Nenhuma sugestão ativa para exportar."); return; }
  enviando = true; renderizar();
  try {
    const caminhos = {}, arqs = [], falhas = [];
    let n = 0;
    for (const [i, x] of ativos.entries()) {
      for (const [j, id] of (x.imgs || []).entries()) {
        n++; aviso(`Reunindo imagens… ${n}`);
        try {
          const r = await fetch(urlImg(id), { credentials: "same-origin" });
          const ct = r.headers.get("Content-Type") || "";
          if (!r.ok || !/^image\//.test(ct)) throw new Error("falhou");
          const ext = /png/.test(ct) ? "png" : /webp/.test(ct) ? "webp" : /gif/.test(ct) ? "gif" : "jpg";
          const nome = `imagens/sugestao-${i + 1}-print-${j + 1}.${ext}`;
          arqs.push({ nome, dados: new Uint8Array(await r.arrayBuffer()) });
          caminhos[id] = nome;
        } catch { falhas.push(`sugestão ${i + 1}, print ${j + 1}`); }
      }
    }
    const md = gerarMarkdown(lista, hojeBR(), caminhos);
    arqs.unshift({ nome: "sugestoes.md", dados: new TextEncoder().encode(md) });
    baixar(criarZip(arqs), `sugestoes-meus-dia-${hojeBR()}.zip`);
    aviso(`Pacote exportado: ${ativos.length} sugestão(ões) e ${arqs.length - 1} imagem(ns).` + (falhas.length ? ` Não consegui baixar: ${falhas.join("; ")}.` : ""));
  } catch (e) {
    mostrarErro(e);
  } finally {
    enviando = false; renderizar();
  }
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
    h("div", { class: "sug-imgs" },
      imgsRascunho.map((u, i) => h("span", { class: "sug-img" },
        h("img", { src: u, alt: `Print ${i + 1} (ainda não enviado)`, loading: "lazy" }),
        h("button", { class: "sug-img-x", type: "button", "aria-label": `Remover print ${i + 1}`, onclick: () => { imgsRascunho.splice(i, 1); renderizar(); } }, "✕"))),
    ),
    h("div", { class: "acoes" },
      h("button", { class: "btn", type: "button", disabled: enviando ? "" : false, onclick: adicionarDoFormulario }, enviando ? "Enviando…" : "Adicionar sugestão"),
      h("button", { class: "btn sec", type: "button", disabled: enviando ? "" : false, onclick: escolherParaRascunho }, imgsRascunho.length ? `📷 Imagens (${imgsRascunho.length}/${MAX_IMGS})` : "📷 Anexar imagem"),
    ),
  ));

  blocos.push(h("div", { class: "sug-toolbar" },
    h("span", { class: "mut" }, `${ativos.length} ativa(s) · ${feitos.length} concluída(s)`),
    h("span", { class: "sug-acoes" },
      h("button", { class: "btn sec peq", type: "button", onclick: copiarAtivas }, "Copiar texto"),
      h("button", { class: "btn sec peq", type: "button", onclick: baixarAtivas }, "⬇ Exportar ativas (.md)"),
      h("button", { class: "btn sec peq", type: "button", disabled: enviando ? "" : false, onclick: baixarZipAtivas }, "⬇ Exportar com imagens (.zip)"),
      ...(ativos.length ? [h("button", { class: "btn sec peq", type: "button", disabled: enviando ? "" : false, onclick: (e) => confirmar(e.currentTarget, concluirAtivas, `Marcar ${ativos.length} ativa(s) como concluída(s)?`) }, "✔ Concluir todas")] : []),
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
    (x.imgs || []).length ? h("div", { class: "sug-imgs" }, x.imgs.map((id, j) => h("span", { class: "sug-img" },
      h("a", { href: urlImg(id), target: "_blank", rel: "noopener", "aria-label": `Abrir print ${j + 1} em tamanho real`, onclick: (e) => { e.preventDefault(); abrirLuz(x.imgs, j); } },
        h("img", { src: urlImg(id), alt: `Print ${j + 1} da sugestão`, loading: "lazy" })),
      h("button", { class: "sug-img-x", type: "button", "aria-label": `Remover print ${j + 1}`, onclick: (e) => confirmar(e.currentTarget, () => tirarImagem(x.id, id), "?") }, "✕")))) : null,
    h("div", { class: "sug-rodape" },
      h("span", {}, `criada em ${dataBR(x.criado)}`),
      campoPrioridade(x),
      h("span", { class: "sug-acoes" },
        ...(editando
          ? [h("button", { class: "btn peq", type: "button", onclick: () => salvarEdicao(x.id, $("sug-edit-" + x.id)?.value ?? x.texto) }, "Salvar"),
             h("button", { class: "btn sec peq", type: "button", onclick: cancelarEdicao }, "Cancelar")]
          : [h("button", { class: "btn sec peq", type: "button", onclick: () => iniciarEdicao(x.id) }, "Editar"),
             concluida ? null : h("button", { class: "btn sec peq", type: "button", disabled: enviando ? "" : false, onclick: () => escolherParaSugestao(x.id) }, "📷 Imagem"),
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

// baixa-arquivo veio de lib/exportar.js (helper compartilhado)
