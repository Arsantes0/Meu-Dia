import { MSG_DEMORA, MSG_SEM_REDE, humanizaErro } from "./erro-humano.js";
// Chamadas à API do Worker (o site e a API ficam no mesmo endereço).
// Cada página cria a sua com criaApi({ chaveUltimaGravacao, aoSessaoExpirada, mensagemHttp? }).
// mensagemHttp(status) é o texto do erro quando o servidor não manda uma mensagem própria.
// Informa ao status de sincronização (faixa "Tudo salvo · Salvando… · Sem conexão", em comum.js) o que está acontecendo.
const avisa = (...a) => { try { if (typeof window.statusSync === "function") window.statusSync(...a); } catch {} };
export function criaApi({ chaveUltimaGravacao, aoSessaoExpirada, mensagemHttp = () => "Não foi possível concluir agora. Tente de novo em instantes." }) {
  const marcaGravacao = () => { try { localStorage.setItem(chaveUltimaGravacao, String(Date.now())); } catch {} };
  const gravouHaPouco = () => { try { return Date.now() - Number(localStorage.getItem(chaveUltimaGravacao) || 0) < 60000; } catch { return true; } };
  async function chamar(caminho, corpo, metodo) {
    if (!metodo) metodo = corpo ? "POST" : "GET"; // com corpo e sem método informado é POST (GET com corpo o navegador recusa)
    const grava = metodo !== "GET";
    if (grava) { marcaGravacao(); avisa("inicio", true); }
    let r;
    try {
      r = await fetch(caminho, {
        method: metodo || "GET", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: corpo ? JSON.stringify(corpo) : undefined,
        signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(20000) : undefined,
      });
    } catch (e) {
      // tempo esgotado não é falta de internet: o servidor só demorou a responder
      const demora = e?.name === "TimeoutError" || e?.name === "AbortError";
      avisa("fim", grava, demora ? "servidor" : "rede");
      throw new Error(demora ? MSG_DEMORA : MSG_SEM_REDE);
    }
    finally { if (grava) marcaGravacao(); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { avisa("fim", grava, "sessao"); aoSessaoExpirada("Sessão expirada. Entre novamente."); const e = new Error("Sessão expirada. Entre novamente."); e.login = true; throw e; }
    if (!r.ok) { avisa("fim", grava, "servidor"); throw new Error(humanizaErro(r.status, d.erro) || mensagemHttp(r.status)); }
    avisa("fim", grava, "ok");
    return d;
  }
  return { chamar, marcaGravacao, gravouHaPouco };
}
