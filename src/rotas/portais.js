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

// Recompensas compradas com o tesouro. Gastar sobe a versão do reino, para um aparelho atrasado não devolver as moedas.
export function premiar(atual, b) {
  const nao = (m) => { throw new HttpErr(400, m); };
  const premios = atual.premios || [];
  if (b.acao === "premio-criar") {
    const n = String(b.n || "").trim().slice(0, 40), c = Math.round(Number(b.c));
    if (!n || !(c >= 1 && c <= 1e6)) nao("Dê um nome e um preço em moedas.");
    if (premios.length >= 20) nao("Há recompensas demais.");
    return { ...atual, premios: [...premios, { i: "r" + Date.now().toString(36), n, c }] };
  }
  const p = premios.find((x) => x.i === b.id);
  if (!p) nao("Recompensa não encontrada.");
  if (b.acao === "premio-apagar") return { ...atual, premios: premios.filter((x) => x !== p) };
  if (!atual.imp || atual.imp.tes < p.c) nao("Moedas insuficientes.");
  return { ...atual, imp: { ...atual.imp, tes: atual.imp.tes - p.c, v: (atual.imp.v || 0) + 1 } };
}

export async function rotasPortais({ req, env, rota }) {
  if (!(rota === "/api/portais" && req.method === "POST")) return null;
  const b = await corpo(req), cfg = await lerConfig(env), hoje = hojeBR();
  if (!cfg?.banco || cfg.banco.desde > hoje) return json({ portais: null });
  let portais;
  if (b.acao === "reino") portais = guardaImperio(cfg.portais || {}, b.imp, hoje);
  else if (String(b.acao).startsWith("premio-")) portais = premiar(cfg.portais || {}, b);
  else try { portais = agir(cfg.portais || {}, b, cfg, hoje); } catch (e) { throw new HttpErr(400, e.message); }
  if (JSON.stringify(portais) !== JSON.stringify(cfg.portais)) await gravaConfig(env, { ...cfg, portais });
  return json({ portais });
}
