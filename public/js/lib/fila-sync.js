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
  try { window.dispatchEvent(new CustomEvent("fila:delta", { detail: { pendentes: contando } })); } catch {}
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
      tx.objectStore(LOJA).put(registro);
      tx.oncomplete = () => { contando++; emitirDelta(); planejar(); resolve(chave); };
      tx.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

/** Remove um item após envio bem-sucedido (ou limpeza). */
export async function remover(chave) {
  const db = await abrirDB(); if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LOJA, "readwrite");
      tx.objectStore(LOJA).delete(chave);
      tx.oncomplete = () => { contando = Math.max(0, contando - 1); emitirDelta(); resolve(); };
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
    return { tipo: "rede" };
  }
  if (r.status === 401 || r.status === 403) return { tipo: "sessao" };
  if (r.ok) return { tipo: "ok" };
  if (r.status >= 500) { reg.tentativas++; return { tipo: "servidor" }; }
  // 4xx: o pedido não vai passar sozinho tentando de novo; abandona.
  return { tipo: "rejeitado" };
}

/** Loop sequencial FIFO: envia na ordem, respeitando backoff de cada item. */
async function executarLoop() {
  if (rodando) return;
  rodando = true;
  try {
    const db = await abrirDB(); if (!db) { rodando = false; return; }
    const regs = await listar(db);
    if (!regs.length) { contando = 0; emitirDelta(); rodando = false; return; }
    const agora = Date.now();
    for (const reg of regs) {
      if (agora - reg.criadoEm > IDADE_MAX_MS) { await remover(reg.chave); continue; }
      if (pausaAteSessao) break;
      if ((reg.proximoEm || reg.criadoEm) > agora) continue; // ainda não é a hora deste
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
      const tx = db.transaction(LOJA, "readwrite");
      tx.objectStore(LOJA).put(reg);
      await new Promise((res2) => { tx.oncomplete = res2; tx.onerror = res2; });
      break; // um por ciclo; o próximo dispara no tempo do menor próximoEm
    }
    // agenda o próximo despertar conforme o menor "proximoEm" pendente
    const restante = (await listar(db)).filter((x) => x.proximoEm);
    if (restante.length) {
      const menor = Math.min(...restante.map((x) => x.proximoEm));
      programar(Math.max(1000, menor - Date.now()));
    } else {
      // tudo pronto/enviado; mantém vigilância leve caso voltem pendências
      programar(60 * 1000);
    }
  } finally {
    rodando = false;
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
  window.addEventListener("online", () => { pausaAteSessao = false; planejar(); });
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
  planejar();
})();

/** Leitura simples da contagem atual (para UI). */
export function contar() { return contando; }
