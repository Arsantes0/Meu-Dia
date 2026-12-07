// Carregamento dos dados e controle das gravações (núcleo compartilhado).
import { salvaCache } from "./cache.js";
import { R, ULT } from "./config.js";
import { D, S, hooks, renderizar } from "./estado.js";
import { criaSincronizador } from "../lib/sincronizar.js";

const s = criaSincronizador({ R, ULT, D, S, hooks, renderizar, salvaCache });
export const chamar = s.chamar;
export const marcaGravacao = s.marcaGravacao;
export const gravouHaPouco = s.gravouHaPouco;
export const carregar = s.carregar;
export const inicioGravacao = s.inicioGravacao;
export const fimGravacao = s.fimGravacao;
export const falhaGravacao = s.falhaGravacao;
export const op = s.op;
