// Chamadas à API do Worker (o site e a API ficam no mesmo endereço).
// Cada página cria a sua com criaApi({ chaveUltimaGravacao, aoSessaoExpirada, mensagemHttp? }).
// mensagemHttp(status) é o texto do erro quando o servidor não manda uma mensagem própria.
export function criaApi({ chaveUltimaGravacao, aoSessaoExpirada, mensagemHttp = (status) => "Falha na conexão (" + status + ")" }) {
  const marcaGravacao = () => { try { localStorage.setItem(chaveUltimaGravacao, String(Date.now())); } catch {} };
  const gravouHaPouco = () => { try { return Date.now() - Number(localStorage.getItem(chaveUltimaGravacao) || 0) < 60000; } catch { return true; } };
  async function chamar(caminho, corpo, metodo) {
    const grava = metodo && metodo !== "GET";
    if (grava) marcaGravacao();
    let r;
    try {
      r = await fetch(caminho, {
        method: metodo || "GET", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: corpo ? JSON.stringify(corpo) : undefined,
        signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(20000) : undefined,
      });
    } catch { throw new Error("Sem conexão com o servidor"); }
    finally { if (grava) marcaGravacao(); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { aoSessaoExpirada("Sessão expirada. Entre novamente."); const e = new Error("Sessão expirada. Entre novamente."); e.login = true; throw e; }
    if (!r.ok) throw new Error(d.erro || mensagemHttp(r.status));
    return d;
  }
  return { chamar, marcaGravacao, gravouHaPouco };
}
