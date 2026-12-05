// Preferências de lembretes e avisos: só neste aparelho (localStorage).
import { normaliza } from "./core.js";
const K = "lembretes_cfg";
export function lerCfg() {
  let c = null; try { c = JSON.parse(localStorage.getItem(K)); } catch {}
  c = c && typeof c === "object" ? c : {};
  return { som: c.som !== false, vibra: c.vibra !== false, notif: c.notif !== false, lista: normaliza(c.lista) };
}
export function gravaCfg(c) { try { localStorage.setItem(K, JSON.stringify(c)); } catch {} }
const KF = "lembretes_feitos";
export function lerFeitos() { try { const f = JSON.parse(localStorage.getItem(KF)); return f && typeof f === "object" ? f : {}; } catch { return {}; } }
export function gravaFeito(id, dia) { const f = lerFeitos(); f[id] = dia; try { localStorage.setItem(KF, JSON.stringify(f)); } catch {} }
