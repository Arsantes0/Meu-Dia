import { $, h } from "./dom.js";
import { limparCacheGet } from "./cache-condicional.js";

// Login por senha (o Worker troca a senha por um cookie de sessão).

// Chamadas de rede compartilhadas entre todas as telas de entrada e saída do app.
export async function postarSenha(senha) {
  try {
    const r = await fetch("/api/auth", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha }) });
    const d = await r.json().catch(() => ({}));
    return r.ok ? { ok: true } : { ok: false, erro: d.erro || "Erro " + r.status };
  } catch { return { ok: false, erro: "Sem conexão com a internet agora. Tente entrar de novo quando ela voltar." }; }
}
export async function postarSair() {
  try { await fetch("/api/sair", { method: "POST", credentials: "same-origin" }); } catch {}
  limparCacheGet();
}

// Mostra o formulário de senha no lugar do conteúdo (#app).
export function mostrarFormLogin(aoEnviar) {
  const inp = h("input", { type: "password", placeholder: "Senha", "aria-label": "Senha", autocomplete: "current-password", required: true, style: "flex:1 1 200px" });
  $("app").replaceChildren(h("form", { class: "novo", onsubmit: aoEnviar }, inp, h("button", { class: "btn" }, "Entrar")));
  inp.focus();
}
// Trata o envio do formulário. Devolve null (campo vazio), { ok: true } ou { ok: false, erro }.
export async function tentarEntrar(ev) {
  ev.preventDefault();
  const inp = ev.target.querySelector("input"), btn = ev.target.querySelector("button");
  if (!inp.value) return null;
  btn.disabled = true;
  const r = await postarSenha(inp.value);
  if (!r.ok) { btn.disabled = false; return r; }
  try { localStorage.setItem("tempo_logado", "true"); } catch {} // mantém os outros sites cientes da sessão
  return { ok: true };
}
export async function encerrarSessao() {
  await postarSair();
  try { localStorage.setItem("tempo_logado", "false"); } catch {}
}
