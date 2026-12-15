// Check-in noturno (Fase 12 · Projeto Foco) — dois controles opcionais (Energia e Clareza)
// + nota curta, um registro por dia, editável. Pode ser pulado: ausência não gera cobrança.
// Persistência na configuração geral do app (decisão do dono · opção B): sincroniza entre
// aparelhos e passa a entrar nos exportes/backup existentes. Este módulo mistura as funções
// PURAS (testáveis direto) com uma fábrica de store minimalista (deps injetadas).
import { hojeBR } from "../lib/datas.js";

/** Validação leve de data AAAA-MM-DD (mesma ideia da checagem do servidor). */
const dataOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? "")) && Number.isFinite(Date.parse(String(s) + "T00:00:00Z"));

export const NIVEIS = [1, 2, 3, 4, 5];
export const ROTULOS_NIVEL = { 1: "muito baixa", 2: "baixa", 3: "média", 4: "alta", 5: "muito alta" };
export const MAX_NOTA = 500;
const DIAS_MAX = 400; // teto defensivo igual ao servidor

/** Normaliza um rascunho de registro. Devolve { e?, c?, nota? } ou null quando está vazio. */
export function normalizarRegistro(r) {
  if (!r || typeof r !== "object") return null;
  const out = {};
  const e = Number(r.e), c = Number(r.c);
  if (Number.isInteger(e) && e >= 1 && e <= 5) out.e = e;
  if (Number.isInteger(c) && c >= 1 && c <= 5) out.c = c;
  const nota = String(r.nota ?? "").trim();
  if (nota) out.nota = nota.slice(0, MAX_NOTA);
  if (!out.e && !out.c && !out.nota) return null;
  return out;
}

/** Rótulo longo e acessível para aria-label/título de cada controle. */
export function rotuloNivel(dimensao, n) {
  const nome = dimensao === "c" ? "Clareza" : "Energia";
  if (!(n >= 1 && n <= 5)) return `${nome}: nenhum`;
  return `${nome} ${n} de 5 (${ROTULOS_NIVEL[n]})`;
}

/** Texto curto para exibir o estado do dia ("Energia 4 · Clareza 3"). */
export function resumoRegistro(reg) {
  if (!reg) return "";
  const partes = [];
  if (reg.e) partes.push("Energia " + reg.e);
  if (reg.c) partes.push("Clareza " + reg.c);
  if (!partes.length && reg.nota) partes.push("Nota registrada");
  return partes.join(" · ");
}

/** Filtra apenas chaves AAAA-MM-DD com objeto válido (robustez contra dados corrompidos). */
export function registrosValidos(obj) {
  const out = {};
  if (!obj || typeof obj !== "object") return out;
  for (const [d, reg] of Object.entries(obj)) {
    if (!dataOk(d) || !reg || typeof reg !== "object") continue;
    const norm = normalizarRegistro(reg);
    if (norm) out[d] = norm;
  }
  return out;
}

/**
 * Fábrica do store do check-in. deps:
 *   - getHoje(): string AAAA-MM-DD do "agora" (injetável p/ testes)
 *   - chamar(caminho, corpo, metodo): função de rede (GET/PUT /api/config)
 *   - aoMudar(): callback chamado após qualquer mutação (para renderizar)
 */
export function criarCheckin(deps) {
  const { getHoje = hojeBR, chamar, aoMudar = () => {} } = deps || {};
  let registros = {};
  let carregando = false;
  let salvando = false;

  async function lerConfigFresh() {
    const r = await chamar("/api/config");
    return r && r.config && typeof r.config === "object" ? r.config : {};
  }

  async function carregar() {
    if (carregando) return;
    carregando = true;
    try {
      const cfg = await lerConfigFresh();
      registros = registrosValidos(cfg.checkins);
    } catch {
      registros = {}; // falha silenciosa: card permanece opcional
    } finally {
      carregando = false;
      aoMudar();
    }
  }

  let pendente = null; // { d, reg } escolhido na tela e ainda não confirmado (reg null = limpar)
  let falhou = false;

  // Envia sempre a escolha mais recente: toques feitos durante o envio entram na volta seguinte.
  async function gravar(d, reg) {
    pendente = { d, reg };
    falhou = false;
    if (salvando) { aoMudar(); return true; }
    salvando = true;
    aoMudar(); // a escolha aparece na hora, sem esperar a rede
    try {
      while (pendente) {
        const alvo = pendente;
        const cfg = await lerConfigFresh();
        const chk = registrosValidos(cfg.checkins);
        if (alvo.reg) chk[alvo.d] = alvo.reg; else delete chk[alvo.d];
        // teto defensivo: mantém apenas os últimos DIAS_MAX dias (reduz custo de armazenamento)
        const chaves = Object.keys(chk).sort();
        while (chaves.length > DIAS_MAX) delete chk[chaves.shift()];
        cfg.checkins = chk;
        await chamar("/api/config", cfg, "PUT");
        registros = chk;
        if (pendente === alvo) pendente = null;
      }
      return true;
    } catch {
      falhou = true;
      if (pendente && !pendente.reg) pendente = null; // não limpou: volta a mostrar o registro
      return false;
    } finally {
      salvando = false;
      aoMudar(); // depois de liberar, para o "Salvando…" sumir da tela
    }
  }

  async function salvar(reg, dataDia) {
    const norm = normalizarRegistro(reg);
    if (!norm) return false;
    return gravar(dataDia || getHoje(), norm);
  }

  /** Remove o registro do dia (a ausência é um estado legítimo — nunca cobra). */
  async function remover(dataDia) {
    return gravar(dataDia || getHoje(), null);
  }

  return {
    registros: () => registros,
    deHoje: () => (pendente && pendente.d === getHoje() ? pendente.reg : registros[getHoje()]) || null,
    salvando: () => salvando,
    falhou: () => falhou,
    carregado: () => !carregando,
    ocupado: () => carregando || salvando,
    carregar, salvar, remover,
  };
}
