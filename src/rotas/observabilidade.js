// Observabilidade mínima e privacy-first: contagem de exceções do app e status da API.
// Os eventos vêm do navegador (comum.js → POST /api/eventos) e são gravados, se houver,
// num binding do Workers Analytics Engine (`env.ANALYTICS_ENGINE`, via wrangler.toml).
// Nada aqui guarda IP nem dados pessoais; a finalidade é apenas contar ocorrências
// para descobrir um problema antes que ele vire reclamação.
import { HEADERS_BASE, HttpErr, corpo, json } from "../util.js";

const VERSAO_API = "v74";

/** POST /api/eventos — { tipo, onde?, msg? }: conta um evento anonimizado. */
async function registrarEvento(env, corpo_) {
  const tipo = String(corpo_?.tipo ?? "").slice(0, 40);
  const onde = String(corpo_?.onde ?? "").slice(0, 80);
  const msg = String(corpo_?.msg ?? "").slice(0, 160);
  if (!tipo) throw new HttpErr(400, "Falta o tipo do evento");
  try {
    if (env.ANALYTICS_ENGINE && typeof env.ANALYTICS_ENGINE.writeDataPoint === "function") {
      env.ANALYTICS_ENGINE.writeDataPoint({
        indexes: [], doubles: [], blobs: [tipo, onde], timestamps: [Math.floor(Date.now() / 1000)],
      });
    }
    // Sem binding configurado: nada é persistido; o endpoint continua respondendo OK
    // (assim o app nunca depende deste recurso para funcionar).
  } catch {
    // observabilidade nunca derruba o app nem devolve erro ao usuário final
  }
  return json({ ok: true }, 204);
}

/** GET /api/status — barato e útil para sondas externas (uptime em segundos). */
async function statusApi(env) {
  let uptime = null;
  try { uptime = Math.round(process.uptime()); } catch {}
  return json({ status: "ok", versao: VERSAO_API, uptime_seg: uptime }, 200, { ...HEADERS_BASE });
}

export async function rotasObservabilidade(c) {
  const { req, env, rota } = c;
  if (req.method === "GET" && rota === "/api/status") return await statusApi(env);
  if (req.method === "POST" && rota === "/api/eventos") {
    const b = await corpo(req);
    return await registrarEvento(env, b);
  }
  return undefined;
}
