// Carregamento dos dados e controle das gravações em andamento.
import { filaPend, salvaCache, tiraPendente } from "./cache.js";
import { R, ULT } from "./config.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { criaSincronizador } from "../lib/sincronizar.js";

// Refaz mudanças de status que ficaram pendentes (o servidor ajusta o status ao registrar leitura)
async function reenviaStatus(s) {
  if (S.reenviando) return;
  const fila = Object.entries(filaPend());
  if (!fila.length) return;
  S.reenviando = true;
  let mudou = false;
  for (const [id, status] of fila) {
    try { await s.chamar("/api/livro", { id, status }, "PATCH"); tiraPendente(id); mudou = true; }
    catch (e) { if (e.message === "Registro não encontrado") tiraPendente(id); if (e.login) break; }
  }
  S.reenviando = false;
  if (mudou && S.logado) s.carregar(true);
}

const s = criaSincronizador({ R, ULT, D, S, hooks, renderizar, salvaCache, onCarregado: () => reenviaStatus(s) });
export const chamar = s.chamar;
export const marcaGravacao = s.marcaGravacao;
export const gravouHaPouco = s.gravouHaPouco;
export const carregar = s.carregar;
export const inicioGravacao = s.inicioGravacao;
export const fimGravacao = s.fimGravacao;
export const falhaGravacao = s.falhaGravacao;
