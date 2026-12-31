// Cartão "Banco de horas" da aba Hoje.
import { chamar } from "../api.js";
import { aviso } from "../aviso.js";
import { TAXA_PADRAO, calcBanco, ordemParaZerar } from "../banco-horas.js";
import { COR, PROD } from "../config.js";
import { addDias, hojeStr, maxD, rotulo } from "../datas.js";
import { S, renderizar } from "../estado.js";
import { fmt } from "../formato.js";
import { cfgPayload } from "../metas.js";
import { fimGravacao, inicioGravacao } from "../sync.js";
import { resultado } from "../../lib/portais-ui.js";
import { ls } from "../../lib/ls.js";
import { $ } from "../../lib/dom.js";

export function renderBanco(mp, hoje) {
  const b = S.banco, el = $("banco-resumo");
  // não sobrescreve o formulário enquanto ele está aberto (a tela é redesenhada a cada sincronização)
  if (!$("banco-cfg").open) {
    $("banco-desde").value = b?.desde || hoje;
    PROD.forEach((c, i) => { $("banco-t" + i).value = b?.taxa?.[c] ?? TAXA_PADRAO; });
  }
  $("banco-off").hidden = !b;
  $("banco-salvar").textContent = b ? "Salvar" : "Ativar banco";
  if (!b) { el.innerHTML = `<p class="mut">Estudo, leitura e atividade física viram minutos para assistir. Ajuste as regras abaixo e ative.</p>`; return; }
  if (b.desde > hoje) { el.innerHTML = `<p class="mut">A contagem começa em ${rotulo(b.desde)}.</p>`; return; }
  const portais = resultado(mp, hoje, b.desde).min;
  const x = calcBanco(mp, b, hoje, 400, portais), neg = x.saldo < 0;
  el.innerHTML = `<div class="banco-saldo${neg ? " neg" : ""}">${fmt(Math.abs(x.saldo))}</div>
    <div>${neg ? "devendo" : "disponíveis para assistir"}</div>
    ${neg ? marcadorZerar(x.paraZerar) : ""}
    <div class="mut u-mt4">Hoje: ganhou ${fmt(x.ganhoHoje)}, gastou ${fmt(x.gastoHoje)}. Desde ${rotulo(maxD(b.desde, addDias(hoje, -399)))}: ganhou ${fmt(x.ganho)}, gastou ${fmt(x.gasto)}. Portais: ${portais < 0 ? "−" : "+"}${fmt(Math.abs(portais))}.</div>
    ${x.semAssistir ? `<div class="mut u-mt4">${x.semAssistir} dia(s) sem lançar Assistir: se você assistiu nesses dias, registre para o saldo ficar certinho.</div>` : ""}`;
}

function marcadorZerar(p) {
  const itens = ordemParaZerar(p);
  if (!itens.length) return `<div class="banco-zerar">Nenhuma atividade rende minutos. Ajuste as regras do banco.</div>`;
  return `<div class="banco-zerar"><b>Para zerar, faça uma destas:</b><ul class="banco-zerar-lista">${itens.map(([c, m]) =>
    `<li><i class="dot" data-bg="${COR[c]}"></i>${fmt(m)} de ${c}</li>`).join("")}</ul></div>`;
}

async function gravar(novo, ok) {
  const antes = S.banco;
  S.banco = novo; renderizar();
  inicioGravacao();
  try {
    await chamar("/api/config", { ...cfgPayload(), banco: novo || {} }, "PUT");
    ls.set("tempo_banco", novo);
    aviso(ok, true);
  } catch (e) {
    S.banco = antes; renderizar();
    if (!e.login) aviso("Não foi possível salvar o banco: " + e.message, false);
  } finally { fimGravacao(); }
}

export function salvarBanco() {
  const taxa = {};
  PROD.forEach((c, i) => {
    const v = $("banco-t" + i).value;
    taxa[c] = v === "" ? TAXA_PADRAO : Math.min(120, Math.max(0, Math.round(Number(v)) || 0));
  });
  const desde = $("banco-desde").value || hojeStr();
  $("banco-cfg").open = false;
  return gravar({ desde, taxa }, "Banco de horas salvo ✅");
}
export const desativarBanco = () => { $("banco-cfg").open = false; return gravar(null, "Banco de horas desativado"); };
