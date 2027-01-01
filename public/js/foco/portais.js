// Cartão dos portais do dia no Foco.
import { desenhar, sincronizar } from "../lib/portais-ui.js";

const el = document.getElementById("portais-foco");
let mp = {}, desde = null;
const pintar = () => { if (desde) { el.hidden = false; desenhar(el, mp, desde, false); } };
document.addEventListener("portais:mudou", pintar);
try {
  const r = await fetch("/api/tudo", { credentials: "same-origin" });
  if (r.ok) {
    const d = await r.json();
    for (const x of d.registros) { mp[x.data] ??= {}; mp[x.data][x.categoria] = (mp[x.data][x.categoria] || 0) + (x.minutos || 0); }
    desde = d.config?.banco?.desde || null;
    if (desde) await sincronizar(mp, desde, d.config.banco, d.config.periodo);
  }
} catch { /* sem conexão: o cartão fica escondido */ }
