// Resumo semanal opcional: uma notificação/badge UMA vez por semana (domingo, ~20:30),
// aproveitando a agenda persistente do Service Worker (infraestrutura dos lembretes).
// O texto é montado aqui (puro) a partir dos dados já carregados pelo app — nenhuma
// requisição nova ao Notion é feita só para isso. Prefere ficar desligado até a pessoa
// ligar no painel 🔔 Lembretes ("Resumo semanal"). Se ligado, quem atualiza o conteúdo é
// a página Tempo, sempre que ela sincroniza dados; o texto usado vai num snapshot local,
// para o painel conseguir reagendar mesmo sem os dados completos à mão.
import { somaDias } from "./datas.js";
import { definirItens, limparProdutor } from "./agenda.js";

const PRODUTOR = "resumo-semanal";
const CHAVE = "resumo:semana";
const K_PREF = "resumo_sem_ativo";
const K_SNAP = "resumo_sem_snapshot";
const HORA = "20:30"; // noite de domingo

const dois = (n) => String(n).padStart(2, "0");
const isoLocal = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

/** Segunda-feira da semana de `dataISO` (semana começa na segunda). */
export function inicioSemana(dataISO) {
  const d = new Date(dataISO + "T12:00:00Z");
  const dow = d.getUTCDay(); // 0 = domingo
  return somaDias(dataISO, -((dow + 6) % 7));
}

/** Próximo domingo às 20:30 locais (ISO string). */
export function proximoAgendamento(agora = new Date()) {
  const base = new Date(agora.getTime());
  const diasAteDom = (7 - base.getDay()) % 7 || 7; // domingo = daqui a N dias (nunca hoje antes das 20:30)
  const alvo = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diasAteDom);
  const [H, M] = HORA.split(":").map(Number);
  alvo.setHours(H, M, 0, 0);
  if (alvo <= base) alvo.setDate(alvo.getDate() + 7);
  return isoLocal(alvo) + "T" + HORA;
}

/** Preferência do usuário (ligada/desligada). Não muda nada sozinho. */
export function lerPref() {
  try { return localStorage.getItem(K_PREF) === "1"; } catch { return false; }
}
export function salvarPref(on) {
  try { on ? localStorage.setItem(K_PREF, "1") : localStorage.removeItem(K_PREF); } catch {}
}

/** Snapshot: último texto calculado (para o painel reexibir/reagendar). */
export function lerSnapshot() {
  try {
    const s = localStorage.getItem(K_SNAP);
    return s ? JSON.parse(s) : null;
  } catch { return null; }
}
export function gravarSnapshot(snap) {
  try { localStorage.setItem(K_SNAP, JSON.stringify(snap)); } catch {}
}

/**
 * Monta o texto da notificação a partir dos dados da semana.
 * registros: [{ data, categoria, minutos }] • leitura: { livros:[], sessoes:[] }
 * Retorna { titulo, corpo, linhas } (corpo ≤ ~180 chars, amigável para notificação).
 */
export function montarTexto(res, { registros = [], leitura = null, estudoMinutos = 0 } = {}) {
  const ini = inicioSemana(res.hoje);
  const meu = (s) => s >= ini && s <= res.hoje;
  const porCat = {};
  let total = 0;
  for (const r of registros || []) {
    if (!meu(r.data)) continue;
    porCat[r.categoria] = (porCat[r.categoria] || 0) + (r.minutos || 0);
    total += r.minutos || 0;
  }
  const partes = Object.entries(porCat)
    .filter(([, m]) => m > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([c, m]) => `${c} ${m >= 60 ? Math.round(m / 60 * 10) / 10 + "h" : m + "min"}`);
  const linhas = [];
  if (total > 0) linhas.push(`Você registrou ${partes.join(" · ")}.`);
  else linhas.push("Nenhum registro nesta semana — abrir o Tempo leva menos de um minuto.");

  const sessL = ((leitura?.sessoes) || []).filter((s) => s.data && meu(s.data));
  const paginas = sessL.reduce((s, x) => s + (x.paginas || 0), 0);
  const minL = sessL.reduce((s, x) => s + (x.minutos || 0), 0);
  if (paginas > 0 || minL > 0) {
    const pagsTxt = paginas > 0 ? `${paginas} pág.` : "";
    const minTxt = minL > 0 ? `${minL >= 60 ? Math.round(minL / 60 * 10) / 10 + "h" : minL + "min"}` : "";
    const combo = [pagsTxt, minTxt].filter(Boolean).join(" e ");
    linhas.push(`Leitura: ${combo}${sessL.length > 1 ? ` (${sessL.length} sessões)` : ""}.`);
  } else if (total > 0) linhas.push("Leitura: sem páginas registradas esta semana.");

  if (estudoMinutos > 0) linhas.push(`Estudo: ${Math.round(estudoMinutos / 60 * 10) / 10}h no total.`);
  const titulo = "Seu resumo da semana chegou 📊";
  const corpo = linhas.join(" ").slice(0, 180);
  return { titulo, corpo, linhas };
}

/** Publica (ou reapresenta) o item agendado no Service Worker. */
export async function publicarResumo(corpo, semanaInicio) {
  const atMs = new Date(proximoAgendamento()).getTime();
  return definirItens(PRODUTOR, [{
    chave: CHAVE,
    titulo: "Seu resumo da semana chegou 📊",
    corpo: corpo || "Abra o app para ver como foi sua semana.",
    url: "/tempo",
    tag: PRODUTOR,
    atMs,
  }]);
}

/** Remove o item agendado (desligar o resumo). */
export async function limparResumo() {
  return limparProdutor(PRODUTOR);
}
