// Worker: site de monitoramento de tempo -> API do Notion
// Segredos: NOTION_TOKEN e SENHA | Texto: DB_TEMPO (ID da base)
// Opcionais: DS_TEMPO, DS_SESSOES, DS_LIVROS (IDs de data source; evitam uma consulta extra), DB_LEITURA_SESSOES, DB_LEITURA_LIVROS, MIN_POR_PAGINA (padrão 2),
//            TOKEN_SECRET (segredo separado para assinar a sessão; padrão: usa SENHA),
//            RATE_KV (binding de Workers KV para limitar tentativas de login e guardar IDs de data source)
// Tarefas (site em /tarefas): DB_TAREFAS (ID da base "Tarefas unificadas"); opcional: DS_TAREFAS (ID do data source)
// Leitura (site em /leitura): usa DB_LEITURA_SESSOES e DB_LEITURA_LIVROS; as metas (diária, mensal, anual e por livro)
//        ficam na linha "__config__" da base de tempo, junto das outras configurações (nenhuma variável nova)
// Estudo (site em /estudo): DB_ESTUDO_ASSUNTOS e DB_ESTUDO_SESSOES (as duas juntas ativam as rotas /api/estudo/*)
// Pedal (site em /pedal): DB_PEDAL (ID da base "Pedal"); opcional: DS_PEDAL. Meta semanal fica na configuração geral.
// Crônica (card no Tempo): DB_CRONICA; segredo GEMINI_API_KEY; opcional GEMINI_MODELO (nome do modelo).
// Datas: sempre "AAAA-MM-DD" no calendário de Brasília. Quem decide o "hoje" é o site (America/Sao_Paulo);
//        o Worker só confere se a data existe e nunca converte fuso.
// O site (index.html, tarefas.html, leitura.html) e os arquivos do app (PWA) ficam na pasta public/ (Static Assets);
// este arquivo só tem a API, a sessão e os cabeçalhos de segurança. Deploy: git push (Cloudflare builds) ou "npx wrangler deploy"
// Notion-Version 2025-09-03 (bases com "data sources")
//
// Organização: este arquivo só tem o roteador, a sessão e os cabeçalhos de segurança.
//   src/colunas.js       nomes das colunas do Notion
//   src/util.js          resposta JSON, erros, validação
//   src/notion.js        cliente do Notion, cache e data sources
//   src/auth.js          senha, cookie de sessão, limite de tentativas
//   src/configuracao.js  metas e configurações (linha "__config__")
//   src/rotas/*.js       uma rota por assunto: tempo, leitura, estudo, tarefas
//   public/js/estudo/revisao.js  regra das revisões espaçadas (compartilhada com o navegador)
import { SESSAO_SEG, bloqueado, criaToken, falhou, lerCookie, senhaOk, setCookie, tokenOk } from "./auth.js";
import { guardarVista, lerVista, respostaDaVista } from "./idempotencia.js";
import { limpaPorRota } from "./notion.js";
import { rotasEstudo } from "./rotas/estudo.js";
import { rotasLeitura } from "./rotas/leitura.js";
import { rotasTarefas } from "./rotas/tarefas.js";
import { rotasTempo } from "./rotas/tempo.js";
import { rotasPedal } from "./rotas/pedal.js";
import { rotasPortais } from "./rotas/portais.js";
import { rotasCronica } from "./rotas/cronica.js";
import { rotasDiario } from "./rotas/diario.js";
import { rotasIa } from "./rotas/ia.js";
import { HEADERS_BASE, HttpErr, corpo, json, etagDe, mensagemAmiga } from "./util.js";
import { rotasObservabilidade } from "./rotas/observabilidade.js";

// Cabeçalhos de segurança do site (base compartilhada com a API + extras das páginas)
const SEG = {
  ...HEADERS_BASE,
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};

const ROTAS = [rotasTempo, rotasLeitura, rotasEstudo, rotasTarefas, rotasPedal, rotasPortais, rotasCronica, rotasDiario, rotasIa, rotasObservabilidade];

// Cache condicional para GETs de API: calcula o ETag pelo corpo da resposta e devolve
// 304 (sem corpo) quando o cliente já tem exatamente essa versão — evita retransferência.
async function comCondicao(req, resposta) {
  if (resposta.status !== 200) return resposta;
  const tipo = resposta.headers.get("Content-Type") || "";
  if (!tipo.includes("application/json")) return resposta;
  const corpoTexto = await resposta.clone().text();
  const etag = await etagDe(corpoTexto);
  const cabecalhos = new Headers(resposta.headers);
  cabecalhos.set("ETag", etag);
  // a CDN pode devolver o ETag marcado como fraco (W/"…") ao comprimir a resposta
  if ((req.headers.get("If-None-Match") || "").replace(/^W\//, "") === etag) {
    return new Response(null, { status: 304, headers: cabecalhos });
  }
  return new Response(corpoTexto, { status: 200, headers: cabecalhos });
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: HEADERS_BASE });

    const url = new URL(req.url);
    const rota = url.pathname;

    // A página inicial é o Foco; o Tempo fica em /tempo
    if (rota === "/") return Response.redirect(url.origin + "/foco" + url.search, 302);
    
    // Qualquer rota que não seja /api/ vem da pasta public/ (páginas, manifest, sw.js, ícones)
    if (!rota.startsWith("/api/")) {
      const r = await env.ASSETS.fetch(req);
      const h = new Headers(r.headers);
      if ((h.get("Content-Type") || "").includes("text/html")) for (const [k, v] of Object.entries(SEG)) h.set(k, v);
      if (rota === "/sw.js") h.set("Cache-Control", "no-cache");
      // HSTS na origem própria (só faz sentido servindo em https; deixa o navegador
      // lembrar que este site deve ser acessado sempre cifrado)
      if (url.protocol === "https:") h.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
      return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
    }

    const grava = req.method !== "GET";
    const fresco = url.searchParams.get("fresco") === "1";
    try {
      // ----- login: troca a senha por um cookie de sessão (a senha não fica guardada no aparelho) -----
      if (rota === "/api/auth") {
        if (req.method !== "POST") throw new HttpErr(405, "Método não permitido");
        const ip = req.headers.get("CF-Connecting-IP") || "?";
        if (await bloqueado(env, ip)) throw new HttpErr(429, "Muitas tentativas. Aguarde 10 minutos.");
        const b = await corpo(req);
        if (!(await senhaOk(env, typeof b.senha === "string" ? b.senha : ""))) { await falhou(env, ip); throw new HttpErr(401, "Senha incorreta"); }
        return json({ ok: true }, 200, { "Set-Cookie": setCookie(await criaToken(env), SESSAO_SEG) });
      }
      if (rota === "/api/sair") {
        if (req.method !== "POST") throw new HttpErr(405, "Método não permitido");
        return json({ ok: true }, 200, { "Set-Cookie": setCookie("", 0) });
      }

      // Todas as outras rotas exigem sessão válida
      if (!(await tokenOk(env, lerCookie(req)))) throw new HttpErr(401, "Não autenticado");

      // Deduplicação de retries (X-Idempotencia-Key): quem tenta de novo uma gravação
      // que talvez tenha se perdido na rede recebe exatamente a primeira resposta
      // registrada para aquela chave — nada executa duas vezes. Sem a chave, tudo
      // funciona como sempre.
      const idemKey = req.headers.get("X-Idempotencia-Key") || null;
      if (idemKey && !fresco) {
        const vista = await lerVista(env, idemKey, rota);
        if (vista) return respostaDaVista(vista);
      }

      if (grava) limpaPorRota(rota); // só o que a rota escrita afeta (antes; e de novo no "finally")

      const c = { req, env, url, rota, fresco, grava, ctx };
      for (const tratar of ROTAS) {
        const resposta = await tratar(c);
        if (resposta) {
          if (idemKey && grava && resposta.status < 500) {
            // memoriza a resposta desta gravação para eventuais reenvios
            await guardarVista(env, idemKey, rota, resposta).catch(() => {});
          }
          // GETs ganham ETag; clientes que já têm a versão recebem 304
          if (!grava) return await comCondicao(req, resposta);
          return resposta;
        }
      }
      return json({ erro: "Rota não encontrada" }, 404);
    } catch (e) {
      const status = e instanceof HttpErr ? e.status : 500;
      const amigo = e instanceof HttpErr ? e.message : mensagemAmiga(e);
      return json({ erro: e.name === "TimeoutError" ? "O Notion demorou demais para responder" : amigo }, status);
    } finally {
      if (grava) limpaPorRota(rota); // descarta o que possa ter sido lido enquanto a gravação acontecia
    }
  },
};
