// Chamadas à API do Worker (o site e a API ficam no mesmo endereço).
// Cada página cria a sua com criaApi({ chaveUltimaGravacao, aoSessaoExpirada, mensagemHttp? }).
// mensagemHttp(status) é o texto do erro quando o servidor não manda uma mensagem própria.
// Informa ao status de sincronização (faixa "Tudo salvo · Salvando… · Sem conexão", em comum.js) o que está acontecendo.
// Falhas de rede/servidor viram entradas numa FILA de reenvio (js/lib/fila-sync.js):
// são tentadas de novo sozinhas quando a conexão volta, SEM duplicar nada — cada
// operação carrega a própria chave de idempotência (mantida nos reenvios), e o
// Worker memoriza a primeira resposta daquela chave (src/idempotencia.js).
import { MSG_DEMORA, MSG_SEM_REDE, humanizaErro } from "./erro-humano.js";
import { adicionar, chavePendente, conexaoConfirmada, remover } from "./fila-sync.js";
import { ls } from "./ls.js";
import { registrarAcao } from "./uso.js";
import { agendarSyncUso } from "./uso-sync.js";
import { lerCacheGet, guardarCacheGet } from "./cache-condicional.js";

const avisa = (...a) => { try { if (typeof window.statusSync === "function") window.statusSync(...a); } catch {} };

// Sinaliza o carimbo "Atualizado às HH:MM" do cabeçalho (comum.js) após uma leitura bem-sucedida
const sinalizarAtualizacao = () => { try { if (typeof window.marcarAtualizacao === "function") window.marcarAtualizacao(); } catch {} };

// Chave NOVA a cada operação: repetir de propósito uma ação (concluir → desfazer → concluir)
// precisa executar de novo. Só o reenvio de uma operação que ainda está na fila reaproveita
// a chave dela (ver chavePendente em fila-sync.js).
function novaChave() {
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
    if (grava) { marcaGravacao(); avisa("inicio", true); }
    const pendente = grava ? await chavePendente({ url: caminho, metodo, corpo }).catch(() => null) : null;
    const idemKey = grava ? pendente || novaChave() : null;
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
    if (r.status === 304 && esperado) { // nada mudou: reaproveita a resposta anterior
      avisa("fim", grava, "ok"); sinalizarAtualizacao();
      await conexaoConfirmada({ url: caminho, metodo, iniciadaEm }).catch(() => {});
      return esperado.dados;
    }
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
    if (pendente) await remover(pendente).catch(() => {}); // o reenvio manual já resolveu o item da fila
    if (!grava) { sinalizarAtualizacao(); guardarCacheGet(caminho, r.headers.get("ETag"), d); }
    await conexaoConfirmada({ url: caminho, metodo, iniciadaEm }).catch(() => {});
    if (grava) { try { registrarAcao(); agendarSyncUso(); } catch {} } // medição local de uso (Fase 1 · Projeto Foco): só ações reais contam
    return d;
  }
  return { chamar, marcaGravacao, gravouHaPouco };
}
