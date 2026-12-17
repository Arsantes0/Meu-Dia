// Sincronização do registro por hora (Faixa do Dia) entre aparelhos.
// Baixa o que está na nuvem, funde com este aparelho e só envia se houver algo que a nuvem ainda não tem.
// Falhou? O registro continua no aparelho e vai na próxima tentativa.
import { gravarLog, lerLog } from "./uso.js";
import { compactar, expandir, fundir } from "./uso-merge.js";

const URL_USO = "/api/tarefas/uso";
let ocupado = false, timer = null;

export async function sincronizarUso() {
  if (ocupado || typeof location === "undefined") return;
  try { if (localStorage.getItem("tempo_logado") === "false") return; } catch {}
  ocupado = true;
  try {
    // fetch direto (e não criaApi): sincronizar não é uma ação do usuário e não pode entrar no registro
    const r = await fetch(URL_USO, { credentials: "same-origin" });
    if (!r.ok) return;
    const nuvem = fundir({}, (await r.json()).dias);
    const log = lerLog(), local = fundir({}, compactar(log));
    const junto = fundir(local, nuvem);
    let mudou = false;
    for (const [data, v] of Object.entries(junto)) {
      if (JSON.stringify(v) === JSON.stringify(local[data])) continue;
      log[data] = expandir(data, v);
      mudou = true;
    }
    if (mudou) {
      gravarLog(log);
      window.dispatchEvent(new Event("uso-sincronizado"));
    }
    if (JSON.stringify(junto) !== JSON.stringify(nuvem)) {
      await fetch(URL_USO, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dias: junto }) });
    }
  } catch { /* sem conexão: tenta de novo depois */ }
  finally { ocupado = false; }
}

/** Agenda uma sincronização (várias ações seguidas viram um envio só). */
export function agendarSyncUso(ms = 2500) {
  if (typeof location === "undefined") return;
  clearTimeout(timer);
  timer = setTimeout(sincronizarUso, ms);
}
