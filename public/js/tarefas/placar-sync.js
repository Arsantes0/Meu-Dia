// Sincronização do placar diário (meta dos 70%) com o Notion — linha "__placar__" da base de tarefas.
// O registro vive neste aparelho (localStorage); aqui ele vai para a nuvem e volta, para o histórico
// sobreviver à troca de aparelho ou à limpeza dos dados locais. Envio com debounce; chegada fundida.
import { R } from "./config.js";
import { S, renderizar } from "./estado.js";
import { aplicarPlacarNuvem, estadoPlacarLocal } from "../lib/impulso.js";

export function criarControlePlacarSync({ chamar, endpoint }) {
  let baixando = false; // uma busca por vez
  let timer = null;
  let ultimoEnviado = ""; // último payload gravado (evita POST repetido)
  let tentativas = 0;     // limite de reenvios seguidos numa mesma sessão

  async function baixar() { // ao carregar os dados: traz o placar da nuvem para este aparelho
    if (baixando || !S.logado) return;
    baixando = true;
    try {
      const r = await chamar(endpoint);
      const placar = r && r.placar;
      if (placar) {
        if (aplicarPlacarNuvem(placar)) renderizar();
        ultimoEnviado = JSON.stringify(estadoPlacarLocal()); // o que acabou de chegar conta como "enviado"
      }
    } catch { /* falha silenciosa: tenta de novo no próximo carregamento */ }
    finally { baixando = false; }
  }

  function agendar() { // toda mudança local manda o placar para a nuvem logo depois
    if (!S.logado) return;
    clearTimeout(timer);
    timer = setTimeout(enviar, 1200);
  }

  async function enviar() {
    if (!S.logado) return;
    const estado = estadoPlacarLocal();
    if (!Object.keys(estado.dias).length) return; // nada anotado ainda: não há o que gravar
    const texto = JSON.stringify(estado);
    if (texto === ultimoEnviado) return; // já está igual na nuvem
    try {
      await chamar(endpoint, estado); // POST; entra na fila de reenvio se a rede cair
      ultimoEnviado = texto;
      tentativas = 0;
    } catch (e) {
      if (!e.login && ++tentativas < 8) timer = setTimeout(enviar, 6000); // nova tentativa em instantes
    }
  }

  return { baixar, agendar };
}
