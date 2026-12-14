// Peças de HTML (texto) reutilizadas pelas abas.
import { ESTADO } from "./config.js";
import { rotulo } from "./datas.js";
import { vz } from "./metas.js";
import { esc } from "../lib/dom.js";

export const curto = (c) => c.replace("Atividade física", "Ativ. fís.");
export const pilula = (k, texto) => `<span class="pill ${ESTADO[k].pill}"><span aria-hidden="true">${ESTADO[k].g}</span>${texto || ESTADO[k].t}</span>`;
export const pilulaTela = (ok, texto) => `<span class="pill ${ok ? "ok" : "bad"}"><span aria-hidden="true">${ok ? "✓" : "▲"}</span>${texto}</span>`;
export const calc = (titulo, corpo) => `<details><summary>${titulo}</summary><div class="u-lh155 mut" >${corpo}</div></details>`;

export const linhaQuebra = (b) => b.livre
  ? `<div class="qb"><span class="qb-d">sem. ${rotulo(b.d)}</span><span>pausa de <b>${b.perdida} ${b.perdida === 1 ? "semana" : "semanas"}</b> · só ${b.v} de ${b.m} min na semana</span></div>`
  : b.sem
  ? `<div class="qb"><span class="qb-d">sem. ${rotulo(b.d)}</span><span>pausa de <b>${b.perdida} ${b.perdida === 1 ? "semana" : "semanas"}</b> · só ${b.v} de ${b.m} ${vz(b.m)}</span></div>`
  : `<div class="qb"><span class="qb-d">${rotulo(b.d)}</span><span>pausa de <b>${b.perdida} ${b.perdida === 1 ? "dia" : "dias"}</b> seguidos · ${b.v > 0 ? `abaixo da meta (${b.v} de ${b.m} min)` : "sem registro"}</span></div>`;

// área invisível que cobre a coluna inteira: mostra o <title> no mouse e o painel no toque/teclado
export const alvo = (x, y, w, h, k, texto) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent" tabindex="0" role="button" aria-pressed="false" aria-label="${texto}" data-k="${k}" data-det="${texto}"><title>${texto}</title></rect>`;
