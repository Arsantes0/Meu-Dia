// Ponte entre as páginas e o Service Worker para a AGENDA de avisos: lembretes e
// fins de cronômetro passam a ter timers próprios no SW (que seguem vivos com a
// página fechada, enquanto o navegador mantiver o Service Worker acordado) e o
// ícone do app ganha contagem de pendências (badge). Sem suporte/permissão, tudo
// permanece como era antes — aviso dentro do app + arquivo .ics para a agenda.
async function pegarRegistracao() {
  try { return await navigator.serviceWorker.getRegistration(); } catch { return null; }
}

export async function postarComando(cmd) {
  try {
    const reg = await pegarRegistracao();
    if (!reg || !reg.controller) return false;
    reg.controller.postMessage(cmd);
    return true;
  } catch { return false; }
}

/** Substitui todos os horários de um produtor ("lembrnetes", "tempo-cronometro", "estudo-cronometro"...). */
export async function definirItens(produtor, itens) {
  return postarComando({ type: "agenda-set", produtor, itens: itens || [] });
}

/** Apaga os itens de um produtor (usado ao pausar/encerrar um cronômetro). */
export async function limparProdutor(produtor) {
  return postarComando({ type: "agenda-remove", produtor });
}

/** Zera o contador exibido no ícone do app (chamado quando o app volta a ficar visível). */
export async function resetBadge() {
  return postarComando({ type: "badge-reset" });
}

/** Empurra um teste imediato de notificação (para o botão "Testar notificação"). */
export async function notificarTeste(titulo, corpo, url) {
  return definirItens("teste-notificacao", [{
    chave: "teste-" + Date.now(),
    titulo: titulo || "Notificação funcionando ✅",
    corpo: corpo || "Se você viu isto, os avisos do app estão ativos.",
    url: url || "/tarefas",
    atMs: Date.now() + 3000,
  }]);
}

// ---------- montagem do plano de lembretes ----------
/** Converte "HH:MM" em ms absolutos do dia local indicado. */
function msDoDiaLocal(dataISO, hora) {
  const [H, M] = String(hora || "00:00").split(":").map(Number);
  const d = new Date(dataISO + "T00:00:00");
  if (isNaN(d.getTime())) return NaN;
  d.setHours(H, M, 0, 0);
  return d.getTime();
}

const dois = (n) => String(n).padStart(2, "0");
const isoLocal = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

/**
 * Gera as próximas instâncias (nos próximos `horizonteDias`) de um lembrete,
 * como itens agendáveis: { chave, titulo, corpo, url, tag, atMs }.
 * Só entram horários futuros (> agora + margem), evitando eco imediato.
 */
export function planoDeLembrete(l, agora, horizonteDias = 7) {
  const out = [];
  if (!l || !l.ativo) return out;
  const base = new Date(agora.getTime());
  for (let i = 0; i <= horizonteDias; i++) {
    const dia = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const aplicavel = l.dias !== "semana" || (dia.getDay() >= 1 && dia.getDay() <= 5);
    if (!aplicavel) continue;
    const atMs = msDoDiaLocal(isoLocal(dia), l.hora);
    if (atMs <= agora.getTime() + 15 * 1000) continue; // já passou (ou quase) nesta rodada
    out.push({
      chave: `lmt:${l.id}:${isoLocal(dia)}`,
      titulo: "Lembrete · " + (l.hora || ""),
      corpo: (l.texto || "").slice(0, 180) || "Gerente de Tempo",
      url: l.url || "/tarefas",
      tag: "lembrete-" + l.id,
      atMs,
    });
  }
  return out;
}

/** Reagrupa o plano completo de todos os lembretes ativos de uma vez. */
export function planoCompleto(lista, agora, horizonteDias = 7) {
  return lista.flatMap((l) => planoDeLembrete(l, agora, horizonteDias));
}

/** Envia o plano de lembretes ao Service Worker (rotina chamada pelo painel). */
export async function publicarPlano(lista, agora = new Date(), horizonteDias = 7) {
  return definirItens("lembrnetes", planoCompleto(lista, agora, horizonteDias));
}

/** Um único item futuro para o fim de um cronômetro com contagem regressiva. */
export async function agendarFimCronometro(produtor, rotulo, nome, restaMs, url) {
  if (!(restaMs > 0)) { await limparProdutor(produtor); return false; }
  return definirItens(produtor, [{
    chave: produtor + ":fim",
    titulo: rotulo,
    corpo: nome || "",
    url: url || "/tempo",
    tag: produtor + "-fim",
    atMs: Date.now() + restaMs,
  }]);
}
