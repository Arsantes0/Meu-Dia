// POST /api/portais { acao, ... } — portais (dungeons) guardados na configuração.
import { gravaConfig, lerConfig } from "../configuracao.js";
import { agir } from "../../public/js/lib/portais.js";
import { HttpErr, corpo, hojeBR, json } from "../util.js";

export async function rotasPortais({ req, env, rota }) {
  if (!(rota === "/api/portais" && req.method === "POST")) return null;
  const b = await corpo(req), cfg = await lerConfig(env), hoje = hojeBR();
  if (!cfg?.banco || cfg.banco.desde > hoje) return json({ portais: null });
  let portais;
  try { portais = agir(cfg.portais || {}, b, cfg, hoje); } catch (e) { throw new HttpErr(400, e.message); }
  if (JSON.stringify(portais) !== JSON.stringify(cfg.portais)) await gravaConfig(env, { ...cfg, portais });
  return json({ portais });
}
