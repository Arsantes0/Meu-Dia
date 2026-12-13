// Aba Histórico: une Semanas e Meses numa só tela com alternador (Fase 4 da reorganização).
import { renderSemanas } from "./semanas.js";
import { renderMeses } from "./meses.js";
import { S, renderizar } from "../estado.js";
import { $ } from "../../lib/dom.js";
import { ls } from "../../lib/ls.js";
import { addDias, addMes, hojeStr, inicioSemana, minD, rotulo } from "../datas.js";

import { baixarArquivo, csvEsc } from "../../lib/exportar.js";
let ligado = false;

function modoInicial() {
  const s = ls.get("tempo_hist_modo", null);
  return s === "mes" || s === "sem" ? s : (S.histModo || "sem");
}
function initToggle() {
  if (ligado) return;
  const bSem = $("his-sem"), bMes = $("his-mes");
  if (!bSem || !bMes) return;
  ligado = true;
  const aplic = (m) => {
    S.histModo = m;
    document.querySelectorAll("[data-his]").forEach((el) => { el.hidden = el.dataset.his !== m; });
    bSem.setAttribute("aria-selected", String(m === "sem"));
    bMes.setAttribute("aria-selected", String(m === "mes"));
  };
  bSem.addEventListener("click", () => { ls.set("tempo_hist_modo", "sem"); aplic("sem"); renderizar(); });
  bMes.addEventListener("click", () => { ls.set("tempo_hist_modo", "mes"); aplic("mes"); renderizar(); });
  // Link antigo (#meses) abre direto na visão de mês; senão retoma a última escolha salva
  if (String(location.hash || "") === "#meses") aplic("mes");
  else aplic(modoInicial());
}

export function renderHistorico(mp, hoje, d0, iniAtual) {
  initToggle();
  if (S.histModo === "mes") renderMeses(mp, hoje, d0);
  else renderSemanas(mp, hoje, d0, iniAtual);
}


// Exporta os registros carregados do período visível (semana ou mês aberto) como CSV.
// Formato pensado para planilhas pt-BR: separador ";" e BOM UTF-8 (Excel abre acentos certos).
export function exportarCSV() {
  const hoje = hojeStr();
  let ini, fim;
  if (S.histModo === "mes") {
    const mIni = addMes(hoje, S.mesOff);
    ini = mIni; fim = minD(addDias(addMes(mIni, 1), -1), hoje);
  } else {
    const w0 = inicioSemana(hoje);
    ini = addDias(w0, S.semOff * 7);
    fim = minD(addDias(ini, 6), hoje);
  }
  const linhas = S.registros
    .filter((r) => !r.externo && r.data >= ini && r.data <= fim)
    .sort((a, b) => a.data.localeCompare(b.data) || String(a.categoria).localeCompare(String(b.categoria), "pt-BR"));
  // escape padronizado (csvEsc)
  const cab = ["Data", "Categoria", "Nome", "Minutos", "Livro", "Páginas"];
  const csv = "\uFEFF" + [cab, ...linhas.map((r) => [r.data, r.categoria, r.nome || "", r.minutos ?? "", r.livro || "", r.paginas ?? ""].map(csvEsc).join(";"))].join("\r\n");
  baixarArquivo(csv, `tempo-dados-${hoje}.csv`, "text/csv;charset=utf-8");
  return { n: linhas.length, ini, fim };
}
