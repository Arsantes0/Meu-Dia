// Revisão semanal (Fase 13 · Projeto Foco) — checklist guiado em três etapas, pausável a
// qualquer momento: cada passo é salvo num rascunho local e retomado exatamente de onde parou
// (fechar o app no meio NÃO perde progresso). A conclusão vai para a configuração geral
// (decisão do dono · mesma política do check-in): sincroniza e entra no backup.
import { hojeBR, somaDias } from "../lib/datas.js";

export const ETAPAS = [
  { id: "revisar", titulo: "1 · Revisar", pergunta: "O que andou bem nesta semana?" },
  { id: "ajustar", titulo: "2 · Ajustar", pergunta: "O que vale ajustar daqui pra frente?" },
  { id: "semana", titulo: "3 · Registrar", pergunta: "Uma frase para guardar esta semana." },
];
const MAX_TEXTO = 2000;

/** Segunda-feira (AAAA-MM-DD) da semana que contém `hoje`. */
export function semanaInicio(hoje) {
  const dow = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7; // segunda = 0
  return somaDias(hoje, -dow);
}

/** Rascunho inicial vazio, ancorado na semana. */
export function novoRascunho(semanaIni) {
  return { semanaIni, etapa: 0, textos: { revisar: "", ajustar: "", frase: "" } };
}

/** Valida/converte um rascunho preenchido no registro final (mesmo limite do servidor). */
export function normalizarConclusao(rascunho) {
  if (!rascunho || !rascunho.semanaIni) return null;
  const feitos = [String(rascunho.textos?.revisar ?? "").trim().slice(0, MAX_TEXTO)].filter(Boolean);
  const ajustes = String(rascunho.textos?.ajustar ?? "").trim().slice(0, MAX_TEXTO);
  const frase = String(rascunho.textos?.frase ?? "").trim().slice(0, MAX_TEXTO);
  if (!feitos.length && !ajustes && !frase) return null;
  return { feitos, ajustes, frase };
}

/** Status legível para o cartão: registra/vista/em-andamento/nova. */
export function statusRevisao(rascunho, registro) {
  if (registro) return { chave: "pronta", rotulo: "Revisão registrada ✓" };
  const temAlgo = rascunho && Object.values(rascunho.textos).some((t) => t && t.trim());
  if (temAlgo) return { chave: "andando", rotulo: `Em andamento — etapa ${(rascunho.etapa ?? 0) + 1} de ${ETAPAS.length}` };
  return { chave: "nova", rotulo: "Pausada quando quiser; nunca cobra" };
}

/**
 * Fábrica do store da revisão. deps:
 *   - getHoje(): AAAA-MM-DD de agora
 *   - chamar(caminho, corpo, metodo): rede (GET/PUT /api/config)
 *   - storage: item local (default localStorage do global)
 *   - aoMudar(): callback pós-mutação
 */
export function criarRevisao(deps) {
  const { getHoje = hojeBR, chamar, storage = globalThis.localStorage, aoMudar = () => {} } = deps || {};
  const K_RASCUNHO = "foco_revisao_rascunho_v1";
  let rascunho = null;
  let registros = {};       // revisões concluídas por semana
  let carregando = false;
  let ocupado = false;
  let erroUltimo = null;

  function lerLocal() {
    try { const raw = storage && storage.getItem && storage.getItem(K_RASCUNHO); return raw ? JSON.parse(raw) : null; }
    catch { return null; }
  }
  function gravarLocal(r) {
    try {
      if (!r) { storage && storage.removeItem && storage.removeItem(K_RASCUNHO); return; }
      storage && storage.setItem && storage.setItem(K_RASCUNHO, JSON.stringify(r));
    } catch { /* quota/full: silencioso, sessão continua na memória */ }
  }

  /** Garante rascunho vivo da SEMANA CORRENTE (rascunho antigo simplesmente é aposentado). */
  function alinharSemana() {
    const ini = semanaInicio(getHoje());
    const loc = lerLocal();
    if (!loc || loc.semanaIni !== ini) { rascunho = novoRascunho(ini); gravarLocal(rascunho); }
    else rascunho = loc;
    return rascunho;
  }

  async function carregar() {
    if (carregando) return;
    carregando = true;
    try {
      const r = await chamar("/api/config");
      const cfg = r && r.config && typeof r.config === "object" ? r.config : {};
      registros = cfg.revisoesSemanais && typeof cfg.revisoesSemanais === "object" ? cfg.revisoesSemanais : {};
    } catch { registros = {}; }
    finally {
      carregando = false;
      alinharSemana();
      aoMudar();
    }
  }

  /** Muda o texto de uma etapa (sem mover o ponteiro) — salva o rascunho imediatamente. */
  function setTexto(etapaIdx, texto) {
    if (!rascunho) return;
    const chave = ["revisar", "ajustar", "frase"][etapaIdx] || "frase";
    rascunho.textos[chave] = String(texto ?? "");
    gravarLocal(rascunho);
  }

  /** Move o ponteiro de etapa e persiste. É isto que torna o fechamento no meio inofensivo. */
  function irPara(etapaIdx) {
    if (!rascunho) return;
    rascunho.etapa = Math.max(0, Math.min(ETAPAS.length - 1, Number(etapaIdx) || 0));
    gravarLocal(rascunho);
    aoMudar();
  }

  /** Conclui: valida, grava na config geral (sync/backup) e aposenta o rascunho. */
  async function concluir() {
    if (ocupado || !rascunho) return { ok: false, motivo: "ok" };
    const reg = normalizarConclusao(rascunho);
    if (!reg) return { ok: false, motivo: "vazio" };
    ocupado = true;
    try {
      const cfgFull = await chamar("/api/config");
      const cfg = cfgFull && cfgFull.config && typeof cfgFull.config === "object" ? cfgFull.config : {};
      const rs = cfg.revisoesSemanais && typeof cfg.revisoesSemanais === "object" ? { ...cfg.revisoesSemanais } : {};
      rs[rascunho.semanaIni] = { ...reg, feitoEm: getHoje() };
      cfg.revisoesSemanais = rs;
      await chamar("/api/config", cfg, "PUT");
      registros = rs;
      rascunho = novoRascunho(semanaInicio(getHoje())); // semana seguinte começará do zero
      gravarLocal(null);
      erroUltimo = null;
      return { ok: true };
    } catch (e) {
      erroUltimo = "Salvamos o seu progresso aqui neste aparelho; falta subir para a conta.";
      return { ok: false, motivo: "rede" };
    } finally {
      ocupado = false;
      aoMudar(); // depois de liberar, para os botões não ficarem travados
    }
  }

  // Já começa com um rascunho alinhado à semana corrente — a UI pode desenhar antes da rede responder.
  try { alinharSemana(); } catch { /* dia inválido extremo: alinha na primeira carga */ }

  return {
    carregar,
    rascunho: () => rascunho,
    registroDaSemana: () => (rascunho ? registros[rascunho.semanaIni] : null) || null,
    historico: (n = 12) => Object.entries(registros)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, n)
      .map(([sem, reg]) => ({ semanaIni: sem, ...reg })),
    status: () => statusRevisao(rascunho, registros[rascunho?.semanaIni]),
    etapaAtual: () => rascunho?.etapa ?? 0,
    ocupado: () => ocupado,
    erroUltimo: () => erroUltimo,
    setTexto, irPara, concluir,
  };
}
