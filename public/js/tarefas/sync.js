// Carregamento dos dados e controle das gravações em andamento.
import { salvaCache } from "./cache.js";
import { R, ULT } from "./config.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { criaSincronizador } from "../lib/sincronizar.js";
import { criarControlePlacarSync } from "./placar-sync.js";

const s = criaSincronizador({ R, ULT, D, S, hooks, renderizar, salvaCache, url: R + "/dados", onCarregado: () => controlePlacar.baixar() });
const controlePlacar = criarControlePlacarSync({ chamar: (...a) => s.chamar(...a), endpoint: R + "/placar" });
export const chamar = s.chamar;
export const carregar = s.carregar;
export const inicioGravacao = s.inicioGravacao;
export const fimGravacao = s.fimGravacao;
export const falhaGravacao = s.falhaGravacao;
export const agendarEnvioPlacar = controlePlacar.agendar;
