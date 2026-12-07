// Carregamento dos dados e controle das gravações em andamento.
import { salvaCache } from "./cache.js";
import { R, ULT } from "./config.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { criaSincronizador } from "../lib/sincronizar.js";

const s = criaSincronizador({ R, ULT, D, S, hooks, renderizar, salvaCache, url: R + "/dados" });
export const chamar = s.chamar;
export const carregar = s.carregar;
export const inicioGravacao = s.inicioGravacao;
export const fimGravacao = s.fimGravacao;
export const falhaGravacao = s.falhaGravacao;
