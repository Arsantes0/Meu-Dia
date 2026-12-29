// Ajudantes gerais: resposta JSON, erro HTTP, validação de entrada.

// Cabeçalhos de segurança aplicados em TODAS as respostas de API (as páginas têm
// os seus no worker.js; a API passou a receber os equivalentes: nosniff, referrer
// restrito e permissões negadas para câmera/microfone/localização, que não são usados).
export const HEADERS_BASE = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

export class HttpErr extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...HEADERS_BASE, ...extra },
  });

export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export const txt = (arr) => (arr || []).map((t) => t.plain_text).join("");

// ----- validação de entrada -----
export const ID_RE = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

export const semTracos = (s) => String(s || "").replace(/-/g, "").toLowerCase();

export const num = (v) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? Number(v) : NaN);

export const dataOk = (s) => { try { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s; } catch { return false; } };

export const limpa = (s, max = 200) => String(s ?? "").trim().slice(0, max);

export async function corpo(req) {
  try {
    const b = await req.json();
    if (!b || typeof b !== "object" || Array.isArray(b)) throw 0;
    return b;
  } catch { throw new HttpErr(400, "Corpo da requisição inválido (esperado JSON)"); }
}

// datas: o mesmo código roda no navegador e aqui (fuso de São Paulo)
export { hojeBR, somaDias, dias as diasEntre } from "../public/js/lib/datas.js";

// ETag fraco para cache condicional: resumo SHA-256 do corpo da resposta (hexadecimal, 24 dígitos)
export async function etagDe(texto) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  const b = new Uint8Array(buf);
  let hex = "";
  for (let i = 0; i < 12; i++) hex += b[i].toString(16).padStart(2, "0");
  return '"' + hex + '"';
}

// ---- Mensagens amigáveis para erros técnicos (não vazam jargão ao usuário) ----
const AMIGO = {
  limite: "Muitas tentativas seguidas; aguarde um instante e tente de novo.",
  demora: "O servidor de dados está demorando para responder; seus dados estão a salvo, tente novamente em instantes.",
  rede: "Não consegui alcançar o servidor de dados agora; tente de novo quando a conexão estiver melhor.",
  permissao: "Sem autorização para acessar esses dados no servidor; se persistir, confira a configuração da integração.",
  nao_encontrado: "Não localizei isso no servidor de dados; pode ter sido apagado ou movido em outro aparelho.",
  envio: "Algo no envio não foi aceito pelo servidor de dados; confirme os campos e tente novamente.",
};

// Categoriza mensagens técnicas conhecidas; "" quando nada corresponde.
export function classificarErro(msg) {
  const t = String(msg || "");
  if (/rate[ _-]?limit|too many requests|429/i.test(t)) return "limite";
  if (/timeout|timed out|demorou|ETIMEDOUT/i.test(t)) return "demora";
  if (/fetch failed|ECONNREFUSED|ENOTFOUND|network error|sem conexão/i.test(t)) return "rede";
  if (/unauthorized|forbidden|invalid[_-]?key|restricted_resource|permission|permiss/i.test(t)) return "permissao";
  if (/object_not_found|not found|does not exist|não encontrei/i.test(t)) return "nao_encontrado";
  if (/validation_error|invalid request|body\.|properties|database_id|data_source/i.test(t)) return "envio";
  return "";
}

// Converte erro cru em frase segura; mantém mensagens curtas já legíveis e usa o fallback no fim.
export function mensagemAmiga(err, fallback) {
  const t = typeof err === "string" ? err : (err && err.message) || "";
  const cat = classificarErro(t);
  if (cat) return AMIGO[cat];
  if (t && t.length <= 160) return t;
  return fallback || "Não foi possível concluir agora; tente novamente em instantes.";
}
