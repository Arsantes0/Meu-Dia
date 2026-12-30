// Fila de reenvio automática: quando uma gravação falha por falta de rede (ou o
// servidor responde 5xx/tempo esgotado), a operação fica guardada em IndexedDB e é
// reaproveitada sozinha quando a conexão volta — sem perder a conclusão/tarefa e sem
// duplicar nada no servidor (cada operação carrega uma chave de idempotência própria,
// conferida pelo Worker em src/idempotencia.js).
//
// Eventos disparados em window (para a faixa de status de comum.js):
//   "fila:delta"          -> { pendentes: número }  (contador mudou)
//   "fila:sincronizada"   -> { }                    (um item foi enviado com sucesso)
//   "fila:sem-sessao"     -> { }                    (precisa entrar de novo para enviar)
import { registrarAcao } from "./uso.js"; // medição local de uso (Fase 1 · Projeto Foco)

const DB_NOME = "meudia-fila";
const LOJA = "ops";
const VERSAO_DB = 1;
const MS_TENTATIVA_BASE = 30 * 1000;       // primeira espera entre tentativas
const MS_TENTATIVA_MAX = 4 * 3600 * 1000;  // teto de espera
const IDADE_MAX_MS = 30 * 24 * 3600 * 1000; // descarta operações mais velhas que isto

let dbPromise = null;
let contando = 0;            // cópia rápida do tamanho da fila
let rodando = false;         // evita duas execuções simultâneas
let pausaAteSessao = false;  // parou num 401: aguarda nova sessão/online
let timerProxima = null;
let forcar = false;          // próxima execução ignora a espera entre tentativas
let ultimoErro = "";         // motivo da última falha, mostrado na faixa de status
let repetir = false;         // pediram uma execução enquanto outra rodava
let ultimaForcada = 0;

// /api/config grava a configuração INTEIRA: só a versão mais nova pode ficar na fila,
// senão um envio antigo apaga o que foi salvo depois (ex.: uma sugestão nova).
const substituiAnteriores = (op) => op.metodo === "PUT" && op.url === "/api/config";

/** Abre (uma vez) o banco da fila; se falhar, devolve null (fila desabilitada). */
function abrirDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NOME, VERSAO_DB);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(LOJA)) db.createObjectStore(LOJA, { keyPath: "chave" });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function gerarChave() {
  try { return crypto.randomUUID(); } catch {}
  return "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function emitirDelta() {
  if (typeof window === "undefined") return;
  try { window.dispatchEvent(new CustomEvent("fila:delta", { detail: { pendentes: contando, erro: ultimoErro } })); } catch {}
}

/** Espera exponencial com suavização + jitter leve (evita "todos juntos" ao voltar a luz). */
function esperarMs(reg) {
  const base = Math.min(MS_TENTATIVA_BASE * Math.pow(2, Math.min(reg.tentativas || 0, 10)), MS_TENTATIVA_MAX);
  const jitter = base * (0.5 + Math.random()); // entre 0,5x e 1,5x
  return Math.min(base + jitter, MS_TENTATIVA_MAX);
}

/** Grava um item na fila (usado por api.js quando a rede falha numa gravação). */
export async function adicionar(op) {
  const db = await abrirDB(); if (!db) return null;
  const chave = op.chave || gerarChave();
  const registro = {
    chave, url: op.url, metodo: op.metodo, corpo: op.corpo,
    criadoEm: Date.now(), tentativas: 0,
  };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LOJA, "readwrite");
      const loja = tx.objectStore(LOJA);
      if (substituiAnteriores(registro)) {
        const req = loja.getAll();
        req.onsuccess = () => {
          for (const x of req.result) if (x.url === registro.url && x.metodo === registro.metodo) loja.delete(x.chave);
          loja.put(registro);
        };
      } else loja.put(registro);
      tx.oncomplete = async () => { await recontar(db); planejar(); resolve(chave); };
      tx.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

/**
 * Chave da ÚLTIMA operação da fila, se for idêntica a esta (tentativa manual logo após uma falha).
 * Se outra ação entrou depois (ex.: desfazer), esta é uma operação nova.
 */
export async function chavePendente({ url, metodo, corpo }) {
  const db = await abrirDB(); if (!db) return null;
  const ultimo = (await listar(db)).pop();
  if (!ultimo || ultimo.url !== url || ultimo.metodo !== metodo) return null;
  return JSON.stringify(ultimo.corpo ?? null) === JSON.stringify(corpo ?? null) ? ultimo.chave : null;
}

/** Remove um item após envio bem-sucedido (ou limpeza). */
export async function remover(chave) {
  const db = await abrirDB(); if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LOJA, "readwrite");
      tx.objectStore(LOJA).delete(chave);
      tx.oncomplete = async () => { await recontar(db); resolve(); };
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
}

/** Lista todos os registros, ordenados por antiguidade (ordem de chegada preserva sentido). */
function listar(db) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LOJA, "readonly");
      const req = tx.objectStore(LOJA).getAll();
      tx.oncomplete = () => resolve((req.result || []).sort((a, b) => a.criadoEm - b.criadoEm));
      tx.onerror = () => resolve([]);
    } catch { resolve([]); }
  });
}

/** Contagem real do banco (reenfileirar a mesma chave não soma duas vezes). */
async function recontar(db) {
  const regs = await listar(db);
  contando = regs.length;
  ultimoErro = regs.map((x) => x.ultimoErro).filter(Boolean).pop() || "";
  emitirDelta();
}

/** Chamado por api.js quando uma requisição dá certo: o servidor está acessível. */
export async function conexaoConfirmada({ url, metodo, iniciadaEm }) {
  const db = await abrirDB(); if (!db) return;
  const regs = await listar(db);
  if (!regs.length) return;
  // uma gravação mais nova da configuração já chegou: as antigas não podem passar por cima
  if (substituiAnteriores({ url, metodo })) {
    for (const x of regs) {
      if (x.url === url && x.metodo === metodo && x.criadoEm <= iniciadaEm) await remover(x.chave);
    }
  }
  // tenta o resto já, sem esperar o intervalo (no máximo uma vez por minuto)
  if (Date.now() - ultimaForcada > 60000) { ultimaForcada = Date.now(); forcar = true; planejar(); }
}

/** O item ainda está na fila? (pode ter sido substituído enquanto o loop rodava) */
function existe(db, chave) {
  return new Promise((resolve) => {
    try {
      const req = db.transaction(LOJA, "readonly").objectStore(LOJA).count(chave);
      req.onsuccess = () => resolve(req.result > 0);
      req.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

/** Executa uma tentativa de reenvio de UM item, mantendo a mesma chave de idempotência. */
async function tentarEnviar(reg) {
  let r;
  try {
    r = await fetch(reg.url, {
      method: reg.metodo,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Idempotencia-Key": reg.chave },
      body: reg.corpo ? JSON.stringify(reg.corpo) : undefined,
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(20000) : undefined,
    });
  } catch (e) {
    // rede caiu de novo: adia e tenta outra hora
    reg.tentativas++;
    reg.ultimoErro = e?.name === "TimeoutError" ? "o servidor não respondeu em 20 s" : "falha de rede";
    return { tipo: "rede" };
  }
  if (r.status === 401 || r.status === 403) return { tipo: "sessao" };
  if (r.ok) return { tipo: "ok" };
  if (r.status >= 500) {
    reg.tentativas++;
    const d = await r.json?.().catch(() => null);
    reg.ultimoErro = "erro " + r.status + (d?.erro ? ": " + String(d.erro).slice(0, 200) : "");
    return { tipo: "servidor" };
  }
  // 4xx: o pedido não vai passar sozinho tentando de novo; abandona.
  return { tipo: "rejeitado" };
}

/** Loop sequencial FIFO: envia na ordem, respeitando backoff de cada item. */
async function executarLoop() {
  if (rodando) { repetir = true; return; }
  rodando = true;
  const semEspera = forcar;
  forcar = false;
  try {
    const db = await abrirDB(); if (!db) { rodando = false; return; }
    let regs = await listar(db);
    // sobras de versões anteriores: da configuração, fica só a gravação mais nova
    const unicas = regs.filter(substituiAnteriores);
    for (const velha of unicas.slice(0, -1)) await remover(velha.chave);
    regs = await listar(db);
    contando = regs.length; emitirDelta();
    if (!regs.length) { rodando = false; return; }
    const agora = Date.now();
    for (const reg of regs) {
      if (agora - reg.criadoEm > IDADE_MAX_MS) { await remover(reg.chave); continue; }
      if (pausaAteSessao) break;
      if (!semEspera && (reg.proximoEm || reg.criadoEm) > agora) continue; // ainda não é a hora deste
      if (!(await existe(db, reg.chave))) continue;
      const res = await tentarEnviar(reg);
      if (res.tipo === "ok") {
        await remover(reg.chave);
        try { registrarAcao(); } catch {} // medição local de uso: conta também as ações que completaram pela fila
        if (typeof window !== "undefined") {
          try { window.dispatchEvent(new CustomEvent("fila:sincronizada")); } catch {}
        }
        continue;
      }
      if (res.tipo === "sessao") {
        pausaAteSessao = true;
        if (typeof window !== "undefined") {
          try { window.dispatchEvent(new CustomEvent("fila:sem-sessao")); } catch {}
        }
        break;
      }
      if (res.tipo === "rejeitado") { await remover(reg.chave); continue; }
      // rede/servidor: marca o próximo momento e segue olhando os próximos itens
      reg.proximoEm = Date.now() + Math.round(esperarMs(reg));
      if (!(await existe(db, reg.chave))) continue;
      const tx = db.transaction(LOJA, "readwrite");
      tx.objectStore(LOJA).put(reg);
      await new Promise((res2) => { tx.oncomplete = res2; tx.onerror = res2; });
      await recontar(db); // leva o motivo da falha até a faixa de status
      break; // um por ciclo; o próximo dispara no tempo do menor próximoEm
    }
    // agenda o próximo despertar conforme o menor "proximoEm" pendente
    const restante = await listar(db);
    if (restante.length && !pausaAteSessao) {
      // item ainda sem tentativa (sem proximoEm) não pode esperar pelo intervalo dos outros
      const menor = Math.min(...restante.map((x) => x.proximoEm || Date.now()));
      programar(Math.max(1000, menor - Date.now()));
    } else {
      // tudo pronto/enviado; mantém vigilância leve caso voltem pendências
      programar(60 * 1000);
    }
  } finally {
    rodando = false;
    if (repetir) { repetir = false; programar(0); }
  }
}

function programar(ms) {
  clearTimeout(timerProxima);
  const seguro = Math.min(Math.max(ms, 1000), 2147483647);
  timerProxima = setTimeout(executarLoop, seguro);
}
function planejar() {
  programar(0);
}

/* ---------- gatilhos externos (só fazem sentido dentro do navegador) ---------- */
if (typeof window !== "undefined") {
  window.addEventListener("online", () => { pausaAteSessao = false; forcar = true; planejar(); });
  window.addEventListener("storage", (e) => { if (e.key && /logad/i.test(e.key)) planejar(); });
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (!document.hidden) planejar(); });
}

// Contagem inicial assim que o módulo é avaliado
(async function iniciarContagem() {
  const db = await abrirDB(); if (!db) return;
  const regs = await listar(db);
  contando = regs.length;
  emitirDelta();
  forcar = true; // abriu a página: vale uma tentativa imediata
  planejar();
})();

/** Leitura simples da contagem atual (para UI). */
export function contar() { return contando; }
