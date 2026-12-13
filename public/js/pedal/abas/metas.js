// Aba Metas: metas de volume por mês e por ano (em km), no mesmo estilo das metas de Leitura.
// O alvo semanal exclusivo continua na aba Análises (editor próprio, com o espelho do Tempo).
import { R } from "../config.js";
import { D, S, anunciar, renderizar } from "../estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "../sync.js";
import { semanasFechadas, totalPeriodo } from "../dados.js";
import { km1 } from "../formato.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { $, h } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { n1, plural } from "../../lib/formato.js";

function barra(pct, cor) {
  return h("div", { class: "bar" }, h("i", { style: `width:${Math.min(100, Math.max(0, pct))}%;background:${cor}` }));
}

function painelPeriodo(titulo, sub, acumulado, meta, proj, textoProj, diasRest, ritmo) {
  const pct = meta > 0 ? Math.round((acumulado / meta) * 100) : 0;
  const bateu = meta > 0 && acumulado >= meta;
  return h("div", { class: "painel" + (bateu ? "" : " neutro") },
    h("div", { class: "topo" }, h("span", { class: "tit" }, titulo, h("small", {}, sub))),
    h("div", { class: "linha-info" },
      h("b", {}, `${km1(acumulado)} km`), h("span", { class: "mut" }, meta > 0 ? ` de ${km1(meta)} km` : " sem meta definida")),
    barra(pct, bateu ? "var(--ok)" : "var(--primary)"),
    h("div", { class: "linha-info mut" },
      bateu ? `✅ Meta batida — ${km1(acumulado - meta)} km além do alvo.`
        : meta > 0 ? `Faltam ${km1(Math.max(0, meta - acumulado))} km para a meta.`
          : "Defina um alvo abaixo para acompanhar o progresso."),
    meta > 0 && !bateu ? h("div", { class: "linha-info mut" }, `Ritmo necessário: ${km1((meta - acumulado) / (diasRest + 1))} km/dia · seu ritmo: ${km1(ritmo)} km/dia.`) : null,
    proj != null ? h("div", { class: "linha-info mut" }, textoProj(proj)) : null,
  );
}

export function telaMetas() {
  const hoje = D.hoje;
  const iniMes = hoje.slice(0, 7) + "-01";
  const iniAno = hoje.slice(0, 4) + "-01-01";
  const mAct = totalPeriodo(D.saidas, iniMes, hoje).km;
  const aAct = totalPeriodo(D.saidas, iniAno, hoje).km;
  const ult30 = totalPeriodo(D.saidas, somaDias(hoje, -29), hoje).km;
  const mediaDia30 = ult30 / 30;
  const dnoM = new Date(hoje + "T12:00:00Z");
  const diasRestMes = Math.max(0, (new Date(Date.UTC(dnoM.getUTCFullYear(), dnoM.getUTCMonth() + 1, 0))).getUTCDate() - dnoM.getUTCDate());
  const diasRestAno = Math.max(0, dias(hoje, hoje.slice(0, 4) + "-12-31"));
  const projMes = mAct + mediaDia30 * diasRestMes;
  const projAno = aAct + mediaDia30 * diasRestAno;

  const metaMes = Number(D.meta?.mesKm) || 0;
  const metaAno = Number(D.meta?.anoKm) || 0;

  // Sugestão: média das últimas 4 semanas fechadas escalada para o período (mês/ano cheio).
  const fechadas = semanasFechadas(D.saidas, hoje, 5).slice(-4);
  const media4 = fechadas.reduce((t, w) => t + w.km, 0) / 28;
  const sgMes = Math.max(1, Math.round(media4 * 30 * 0.9));
  const sgAno = Math.max(10, Math.round(media4 * 365 * 0.9));

  const usarSug = () => {
    const im = $("f-pedal-mes"), ia = $("f-pedal-ano");
    if (im) im.value = String(sgMes);
    if (ia) ia.value = String(sgAno);
    anunciar(`Sugestões aplicadas: ~${sgMes} km/mês e ~${sgAno} km/ano (ritmo das últimas 4 semanas fechadas com folga de 10%).`);
  };

  const salvar = async () => {
    const im = $("f-pedal-mes"), ia = $("f-pedal-ano");
    const mv = im ? Number(im.value) : NaN, av = ia ? Number(ia.value) : NaN;
    if (!(mv > 0) || !(av > 0)) return mostrarErro("Informe alvos maiores que zero (em km).");
    if (mv > 5000 || av > 60000) return mostrarErro("O máximo é 5.000 km no mês e 60.000 km no ano.");
    const botoes = document.querySelectorAll("#p-metas button");
    botoes.forEach((b) => (b.disabled = true));
    inicioGravacao();
    try {
      const r = await chamar(R + "/meta", { mesKm: mv, anoKm: av }, "POST");
      D.meta = { ...D.meta, ...(r.meta || {}) };
      S.recarregar = true;
      anunciar(`Metas salvas: ${km1(mv)} km/mês e ${km1(av)} km/ano.`);
      renderizar();
    } catch (e) {
      botoes.forEach((b) => (b.disabled = false));
      if (!e.login) { S.recarregar = true; falhaGravacao("salvar as metas de pedal", e); }
    } finally { fimGravacao(); }
  };

  return [
    h("div", { class: "card" },
      h("h2", { class: "u-mt0" }, "Metas de volume (km)"),
      h("p", { class: "mut" }, "Alvos de longo prazo no mesmo estilo da Leitura: acompanhe o mês e o ano e receba a projeção pelo seu ritmo recente. A meta semanal exclusiva continua na aba Análises."),
      h("div", { class: "grid" },
        h("div", {}, campoNum("Meta do mês (km)", "f-pedal-mes", metaMes)),
        h("div", {}, campoNum("Meta do ano (km)", "f-pedal-ano", metaAno, 60000)),
      ),
      h("div", { class: "acoes u-mt8" },
        h("button", { class: "btn sec peq", type: "button", onclick: usarSug }, "Usar sugestões"),
        h("button", { class: "btn", type: "button", onclick: salvar }, "Salvar metas")),
      h("p", { class: "mut u-mt8" }, `Sugestão agora: ~${n1(sgMes)} km/mês e ~${n1(sgAno)} km/ano — calculada pelas últimas 4 semanas fechadas com folga de 10%.`),
    ),
    painelPeriodo("Meta do mês", `${fmt(iniMes)} até ${fmt(hoje)} · dia ${dnoM.getUTCDate()} do mês`, mAct, metaMes, projMes,
      (p) => `Projeção pelo ritmo dos últimos 30 dias: fecha o mês com ≈ ${km1(p)} km.`, diasRestMes, mediaDia30),
    painelPeriodo("Meta do ano", `${iniAno} até ${fmt(hoje)}`, aAct, metaAno, projAno,
      (p) => `Projeção pelo ritmo dos últimos 30 dias: encerra o ano com ≈ ${km1(p)} km.`, diasRestAno, mediaDia30),
  ];
}

function campoNum(rotulo, id, valor, max = 5000) {
  return h("label", { for: id }, rotulo,
    h("input", { id, type: "number", min: "1", max: String(max), step: "1", inputmode: "numeric", value: valor || "", placeholder: "ex.: 180" }));
}
