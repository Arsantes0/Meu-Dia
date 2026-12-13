// Preferências de lembretes e avisos: só neste aparelho (localStorage).
import { normaliza } from "./core.js";
import { ls } from "../lib/ls.js";
const K = "lembretes_cfg";
export function lerCfg() {
  const c0 = ls.get(K, {});
  const c = c0 && typeof c0 === "object" ? c0 : {};
  return { som: c.som !== false, vibra: c.vibra !== false, notif: c.notif !== false, lista: normaliza(c.lista) };
}
export function gravaCfg(c) { ls.set(K, c); }
const KF = "lembretes_feitos";
export function lerFeitos() { const f0 = ls.get(KF, {}); return f0 && typeof f0 === "object" ? f0 : {}; }
export function gravaFeito(id, dia) { const f = lerFeitos(); f[id] = dia; ls.set(KF, f); }
