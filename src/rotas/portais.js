// POST /api/portais { acao, ... } — portais (dungeons) guardados na configuração.
import { gravaConfig, lerConfig } from "../configuracao.js";
import { agir, segunda } from "../../public/js/lib/portais.js";
import { limpaImperio } from "../../public/js/lib/imperio.js";
import { somaDias } from "../../public/js/lib/datas.js";
import { HttpErr, corpo, hojeBR, json } from "../util.js";

// Só avança: um aparelho atrasado não refaz o que já contou.
function guardaImperio(atual, recebido, hoje) {
  const imp = limpaImperio(recebido);
  if (!imp || imp.prox > somaDias(segunda(hoje), 7)) throw new HttpErr(400, "Reino inválido.");
  return atual.imp && imp.v <= (atual.imp.v || 0) ? atual : { ...atual, imp };
}

export async function rotasPortais({ req, env, rota }) {
  if (!(rota === "/api/portais" && req.method === "POST")) return null;
  const b = await corpo(req), cfg = await lerConfig(env), hoje = hojeBR();
  if (!cfg?.banco || cfg.banco.desde > hoje) return json({ portais: null });
  let portais;
  if (b.acao === "reino") portais = guardaImperio(cfg.portais || {}, b.imp, hoje);
  else try { portais = agir(cfg.portais || {}, b, cfg, hoje); } catch (e) { throw new HttpErr(400, e.message); }
  if (JSON.stringify(portais) !== JSON.stringify(cfg.portais)) await gravaConfig(env, { ...cfg, portais });
  return json({ portais });
}
