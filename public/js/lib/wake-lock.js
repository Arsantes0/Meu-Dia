// WakeLock opcional: mantém a tela acesa durante um cronômetro ativo, para o Android
// não suspender o app no meio de um registro. Falha calada em qualquer aparelho que
// não suporte ou que bloqueie o recurso — nunca atrapalha o fluxo principal.
let lockAtual = null;

export async function ligarWakeLock(motivo = "registro") {
  try {
    if (!navigator.wakeLock) return false;
    if (lockAtual) return true;
    lockAtual = await navigator.wakeLock.request("screen");
    lockAtual.addEventListener("release", () => { lockAtual = null; }, { once: true });
    return true;
  } catch {
    lockAtual = null;
    return false;
  }
}

export async function soltarWakeLock() {
  try {
    if (lockAtual) await lockAtual.release();
  } catch {}
  lockAtual = null;
}

export function wakeLockAtivo() { return !!lockAtual; }
