// Formas de avisar: faixa na tela, som baixo, vibração e notificação do aparelho.
let ctx = null;
// navegadores só liberam o som depois de um toque da pessoa: prepara no primeiro toque ou tecla
function destrava() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch {}
}
["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, destrava, { once: false, passive: true }));

// duas notas suaves e curtas, volume baixo
export function somSuave() {
  try {
    if (!ctx || ctx.state !== "running") return;
    const t0 = ctx.currentTime;
    [[523.25, 0], [659.25, 0.45]].forEach(([f, atraso]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + atraso);
      g.gain.exponentialRampToValueAtTime(0.09, t0 + atraso + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + atraso + 0.9);
      o.connect(g).connect(ctx.destination); o.start(t0 + atraso); o.stop(t0 + atraso + 1);
    });
  } catch {}
}
export function vibra() { try { if (navigator.vibrate) navigator.vibrate([180, 90, 180]); } catch {} }

// notificação do aparelho: só quando a página está em segundo plano (na tela a faixa já avisa)
export async function notificar(titulo, corpo, url, tag) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted" || !document.hidden) return;
    const opc = { body: corpo, tag, icon: "/icon-192.png", badge: "/icon-192.png", data: { url } };
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg && reg.showNotification) await reg.showNotification(titulo, opc);
    else new Notification(titulo, opc);
  } catch {}
}

// Notificação imediata para testes/feedback — vale mesmo com a página aberta.
export async function notificarTesteLocal(titulo, corpo, url) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    const opc = { body: corpo, icon: "/icon-192.png", data: { url: url || "/tarefas" } };
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg && reg.showNotification) await reg.showNotification(titulo, opc);
    else new Notification(titulo, opc);
    return true;
  } catch { return false; }
}

// faixa suave dentro da página (sem vermelho, sem culpa); uma por id
export function mostraAviso(id, texto, { url, botao } = {}) {
  const raiz = document.querySelector("main"); if (!raiz) return;
  const antigo = document.querySelector(`[data-aviso="${id}"]`); if (antigo) antigo.remove();
  const el = document.createElement("div");
  el.className = "aviso-suave"; el.dataset.aviso = id; el.setAttribute("role", "status");
  const s = document.createElement("span"); s.textContent = texto; el.append(s);
  if (url && botao && location.pathname.replace(/\/$/, "") !== url) { const a = document.createElement("a"); a.href = url; a.textContent = botao; el.append(a); }
  const x = document.createElement("button"); x.type = "button"; x.textContent = "Entendi"; x.addEventListener("click", () => el.remove()); el.append(x);
  const ref = document.querySelector(".calma") || document.querySelector(".produtos");
  if (ref) ref.after(el); else raiz.prepend(el);
}
