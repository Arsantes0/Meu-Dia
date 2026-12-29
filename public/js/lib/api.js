// Chamadas à API do Worker (o site e a API ficam no mesmo endereço).
// Cada página cria a sua com criaApi({ chaveUltimaGravacao, aoSessaoExpirada, mensagemHttp? }).
// mensagemHttp(status) é o texto do erro quando o servidor não manda uma mensagem própria.
// Informa ao status de sincronização (faixa "Tudo salvo · Salvando… · Sem conexão", em comum.js) o que está acontecendo.
// Falhas de rede/servidor viram entradas numa FILA de reenvio (js/lib/fila-sync.js):
// são tentadas de novo sozinhas quando a conexão volta, SEM duplicar nada — cada
// pedido carrega uma chave de idempotência calculada a partir da URL + corpo, e o
// Worker memoriza a primeira resposta daquela chave (src/idempotencia.js).
import { MSG_DEMORA, MSG_SEM_REDE, humanizaErro } from "./erro-humano.js";
import { adicionar, conexaoConfirmada } from "./fila-sync.js";
import { ls } from "./ls.js";
import { registrarAcao } from "./uso.js";
import { agendarSyncUso } from "./uso-sync.js";
import { lerCacheGet, guardarCacheGet } from "./cache-condicional.js";

const avisa = (...a) => { try { if (typeof window.statusSync === "function") window.statusSync(...a); } catch {} };

// Sinaliza o carimbo "Atualizado às HH:MM" do cabeçalho (comum.js) após uma leitura bem-sucedida
const sinalizarAtualizacao = () => { try { if (typeof window.marcarAtualizacao === "function") window.marcarAtualizacao(); } catch {} };

// Chave estável para cada pedido: mesma URL + mesmo corpo => mesma chave. Assim um
// reenvio (automático ou manual) é reconhecido como repetição pelo servidor.
async function chaveDoPedido(caminho, corpo) {
  const texto = caminho + "|" + JSON.stringify(corpo ?? null);
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
    const b = new Uint8Array(buf);
    let hex = "";
    for (let i = 0; i < 12; i++) hex += b[i].toString(16).padStart(2, "0");
    return "idem" + hex;
  } catch {}
  try { return "idem" + crypto.randomUUID(); } catch {}
  return "idem" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function criaApi({ chaveUltimaGravacao, aoSessaoExpirada, mensagemHttp = () => "Não foi possível concluir agora. Tente de novo em instantes." }) {
  const marcaGravacao = () => ls.set(chaveUltimaGravacao, Date.now());
  const gravouHaPouco = () => Date.now() - ls.get(chaveUltimaGravacao, 0) < 60000;
  agendarSyncUso(); // ao abrir a página: traz o que foi registrado em outros aparelhos
  async function chamar(caminho, corpo, metodo) {
    if (!metodo) metodo = corpo ? "POST" : "GET"; // com corpo e sem método informado é POST (GET com corpo o navegador recusa)
    const grava = metodo !== "GET";
    const idemKey = grava ? await chaveDoPedido(caminho, corpo) : null;
    if (grava) { marcaGravacao(); avisa("inicio", true); }
    const iniciadaEm = Date.now();
    const esperado = metodo === "GET" ? lerCacheGet(caminho) : null;
    let r;
    try {
      r = await fetch(caminho, {
        method: metodo || "GET", credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...(idemKey ? { "X-Idempotencia-Key": idemKey } : {}), ...(esperado && esperado.etag ? { "If-None-Match": esperado.etag } : {}) },
        body: corpo ? JSON.stringify(corpo) : undefined,
        signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(20000) : undefined,
      });
    } catch (e) {
      // tempo esgotado não é falta de internet: o servidor só demorou a responder
      const demora = e?.name === "TimeoutError" || e?.name === "AbortError";
      if (grava) {
        // A resposta pode ter se perdido no caminho: enfileira a MESMA operação para
        // tentar de novo mais tarde; se ela já tiver chegado, o servidor devolve a
        // primeira resposta (deduplicação pela chave acima).
        adicionar({ chave: idemKey, url: caminho, metodo, corpo }).catch(() => {});
      }
      avisa("fim", grava, demora ? "servidor" : "rede");
      throw new Error(demora ? MSG_DEMORA : MSG_SEM_REDE);
    }
    finally { if (grava) marcaGravacao(); }
    if (r.status === 304 && esperado) { avisa("fim", grava, "ok"); sinalizarAtualizacao(); return esperado.dados; } // nada mudou: reaproveita a resposta anterior
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { avisa("fim", grava, "sessao"); aoSessaoExpirada("Sessão expirada. Entre novamente."); const e = new Error("Sessão expirada. Entre novamente."); e.login = true; throw e; }
    if (!r.ok) {
      if (grava && r.status >= 500) {
        // erro passageiro do servidor: tenta de novo sozinho mais tarde (mesma chave)
        adicionar({ chave: idemKey, url: caminho, metodo, corpo }).catch(() => {});
      }
      avisa("fim", grava, "servidor");
      throw new Error(humanizaErro(r.status, d.erro) || mensagemHttp(r.status));
    }
    avisa("fim", grava, "ok");
    if (!grava) { sinalizarAtualizacao(); guardarCacheGet(caminho, r.headers.get("ETag"), d); }
    await conexaoConfirmada({ url: caminho, metodo, iniciadaEm }).catch(() => {});
    if (grava) { try { registrarAcao(); agendarSyncUso(); } catch {} } // medição local de uso (Fase 1 · Projeto Foco): só ações reais contam
    return d;
  }
  return { chamar, marcaGravacao, gravouHaPouco };
}
