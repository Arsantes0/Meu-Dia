// Autenticação: senha → cookie de sessão assinado (HMAC) e limite de tentativas de login.
// ----- autenticação: senha -> cookie de sessão assinado (HMAC), HttpOnly -----
const COOKIE = "tempo_sessao";
export const SESSAO_SEG = 30 * 24 * 3600, JANELA_MS = 6e5, MAX_FALHAS = 5;
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const de64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const chave = (env) => crypto.subtle.importKey("raw", enc.encode(env.TOKEN_SECRET || env.SENHA), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
export async function criaToken(env) {
  const exp = String(Math.floor(Date.now() / 1000) + SESSAO_SEG);
  return exp + "." + b64u(await crypto.subtle.sign("HMAC", await chave(env), enc.encode(exp)));
}
export async function tokenOk(env, tok) {
  try {
    const [exp, sig] = String(tok || "").split(".");
    if (!env.SENHA || !/^\d{1,12}$/.test(exp || "") || !sig || Number(exp) < Date.now() / 1000) return false;
    return await crypto.subtle.verify("HMAC", await chave(env), de64u(sig), enc.encode(exp)); // comparação em tempo constante
  } catch { return false; }
}
export const lerCookie = (req) => {
  const c = (req.headers.get("Cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  return c ? c.slice(COOKIE.length + 1) : "";
};
export const setCookie = (valor, seg) => `${COOKIE}=${valor}; Path=/api; Max-Age=${seg}; HttpOnly; Secure; SameSite=Strict`;
export async function senhaOk(env, recebida) {
  if (!env.SENHA) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(recebida || "")),
    crypto.subtle.digest("SHA-256", enc.encode(env.SENHA)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i];
  return d === 0;
}
// Limite de tentativas de login: usa Workers KV (binding RATE_KV) se existir; senão, memória da instância.
// Para proteção forte, crie também uma regra de Rate Limiting da Cloudflare para POST /api/auth.
const falhasMem = new Map();
async function falhasDe(env, ip) {
  const agora = Date.now();
  const a = env.RATE_KV ? (await env.RATE_KV.get("rl:" + ip, "json").catch(() => null)) || [] : falhasMem.get(ip) || [];
  return a.filter((t) => agora - t < JANELA_MS);
}
export const bloqueado = async (env, ip) => (await falhasDe(env, ip)).length >= MAX_FALHAS;
export async function falhou(env, ip) {
  const a = await falhasDe(env, ip);
  a.push(Date.now());
  if (env.RATE_KV) await env.RATE_KV.put("rl:" + ip, JSON.stringify(a), { expirationTtl: 600 }).catch(() => {});
  else falhasMem.set(ip, a);
}
