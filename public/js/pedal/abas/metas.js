// Aba Metas: metas de volume por mês e por ano (em km), no mesmo estilo das metas de Leitura.
// O alvo semanal exclusivo continua na aba Análises (editor próprio, com o espelho do Tempo).
import { R } from "../config.js";
import { D, S, anunciar, renderizar } from "../estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "../sync.js";
import { segundaDe, semanasFechadas, totalPeriodo } from "../dados.js";
import { km1 } from "../formato.js";
import { dias, fmt, somaDias } from "../../lib/datas.js";
import { $, h } from "../../lib/dom.js";
import { mostrarErro } from "../../lib/erro.js";
import { n1, plural } from "../../lib/formato.js";
import { FOLGA_MAX } from "../../lib/trava-meta.js";

function barra(pct, cor) {
  return h("div", { class: "bar" }, h("i", { style: `width:${Math.min(100, Math.max(0, pct))}%;background:${cor}` }));
}

// V122: veredito do andamento real x ritmo ideal na época atual (para mês e ano).
function vereditoRitmo(acum, meta, decorridos, totalDias) {
  if (!(meta > 0) || !(totalDias > 0)) return null;
  const esperado = meta * Math.min(1, decorridos / totalDias);
  const dif = acum - esperado;
  const difPct = Math.round((dif / esperado) * 100); // sobre o esperado até hoje, não sobre a meta inteira
  const km = n1(Math.abs(dif));
  if (difPct >= 5) return `🚀 ${difPct}% acima do ritmo ideal até aqui (${km} km à frente).`;
  if (difPct <= -5) return `⚠️ ${-difPct}% abaixo do ritmo ideal até aqui (${km} km atrás). Vale pedalar mais nesta semana.`;
  return `🙂 Em linha com o plano — mantenha o ritmo.`;
}

function painelPeriodo(titulo, sub, acumulado, meta, proj, textoProj, diasRest, ritmo, avaliacao) {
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
    avaliacao ? h("div", { class: "linha-info mut" }, avaliacao) : null,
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

  // V122: vereditos de ritmo para mês e ano (comparação com o ideal proporcional da época)
  const anosF = Number(hoje.slice(0, 4));
  const ehBissexto = anosF % 4 === 0 && (anosF % 100 !== 0 || anosF % 400 === 0);
  const diasTotMes = new Date(Date.UTC(anosF, Number(hoje.slice(5, 7)), 0)).getUTCDate();
  const avM = vereditoRitmo(mAct, metaMes, dnoM.getUTCDate(), diasTotMes);
  const avA = vereditoRitmo(aAct, metaAno, dias(iniAno, hoje) + 1, ehBissexto ? 366 : 365);

  // Resumo da meta SEMANAL exclusiva também dentro da aba Metas (coerência entre páginas)
  const segIni = segundaDe(hoje);
  const semAct = totalPeriodo(D.saidas, segIni, hoje).km;
  const metaSem = Number(D.meta?.semanaKm) || 0;
  const pctSem = metaSem > 0 ? Math.round((semAct / metaSem) * 100) : 0;
  const bateuSem = metaSem > 0 && semAct >= metaSem;
  const semBloco = h("div", { class: "painel" + (bateuSem || !metaSem ? "" : " neutro") },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "Meta semanal (alvo exclusivo)", h("small", {}, `${fmt(segIni)} até ${fmt(hoje)} · edição na aba Análises`))),
    h("div", { class: "linha-info" },
      h("b", {}, `${km1(semAct)} km`), h("span", { class: "mut" }, metaSem > 0 ? ` de ${km1(metaSem)} km` : " sem alvo exclusivo — segue a meta de Atividade física do Tempo")),
    barra(pctSem, bateuSem ? "var(--ok)" : "var(--primary)"),
    h("div", { class: "linha-info mut" },
      metaSem > 0
        ? (bateuSem ? `✅ Semana já batida — ${km1(semAct - metaSem)} km além do alvo.` : `Faltam ${km1(metaSem - semAct)} km para bater a semana.`)
        : "Defina um alvo exclusivo em km na aba Análises para acompanhar por aqui."));

  // Sugestão: média das últimas 4 semanas fechadas escalada para o período (mês/ano cheio).
  const fechadas = semanasFechadas(D.saidas, hoje, 5).slice(-4);
  const media4 = fechadas.reduce((t, w) => t + w.km, 0) / 28;
  const sgMes = Math.max(1, Math.round(media4 * 30 * 0.9));
  const sgAno = Math.max(10, Math.round(media4 * 365 * 0.9));

  // V157 · trava idêntica à da Leitura (lib/trava-meta.js): cumprindo no limite (entre 100% e
  // FOLGA_MAX% do ritmo ideal até aqui) não sugerir ajuste novo — só recomendar manter.
  const espMes = metaMes > 0 ? metaMes * Math.min(1, dnoM.getUTCDate() / diasTotMes) : 0;
  const pctMes = espMes > 0 ? Math.round((mAct / espMes) * 100) : null;
  const espAno = metaAno > 0 ? metaAno * Math.min(1, (dias(iniAno, hoje) + 1) / (ehBissexto ? 366 : 365)) : 0;
  const pctAno = espAno > 0 ? Math.round((aAct / espAno) * 100) : null;
  const trM = pctMes != null && pctMes >= 100 && pctMes <= FOLGA_MAX;
  const trA = pctAno != null && pctAno >= 100 && pctAno <= FOLGA_MAX;

  const usarSug = () => {
    const im = $("f-pedal-mes"), ia = $("f-pedal-ano");
    const feitos = [];
    if (!trM && im) { im.value = String(sgMes); feitos.push(`${sgMes} km/mês`); }
    if (!trA && ia) { ia.value = String(sgAno); feitos.push(`${sgAno} km/ano`); }
    if (!feitos.length) return anunciar("As duas metas estão sendo cumpridas no limite — nada novo para sugerir por enquanto.");
    anunciar(`Sugestões aplicadas: ${feitos.join(" e ")} (ritmo das últimas 4 semanas fechadas com folga de 10%).`);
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
        (trM && trA) ? null : h("button", { class: "btn sec peq", type: "button", onclick: usarSug }, "Usar sugestões"),
        h("button", { class: "btn", type: "button", onclick: salvar }, "Salvar metas")),
      h("p", { class: "mut u-mt8" },
        (trM || trA)
          ? ((trM && trA)
              ? `Você está cumprindo no limite (mês: ${pctMes}% · ano: ${pctAno}% do ritmo ideal). Manter os alvos atuais é uma boa escolha — novas sugestões aparecem quando sobrar folga (acima de ${FOLGA_MAX}%).`
              : (trM
                  ? `Manter ${km1(metaMes)} km/mês (mês em ${pctMes}% do ritmo ideal, sem folga); a sugestão nova volta quando sobrar folga (acima de ${FOLGA_MAX}%). O alvo anual segue com sugestão ativa.`
                  : `Manter ${km1(metaAno)} km/ano (ano em ${pctAno}% do ritmo ideal, sem folga); a sugestão nova volta quando sobrar folga (acima de ${FOLGA_MAX}%). O alvo mensal segue com sugestão ativa.`))
          : `Sugestão agora: ~${n1(sgMes)} km/mês e ~${n1(sgAno)} km/ano — calculada pelas últimas 4 semanas fechadas com folga de 10%.`),
    ),
    semBloco,
    painelPeriodo("Meta do mês", `${fmt(iniMes)} até ${fmt(hoje)} · dia ${dnoM.getUTCDate()} do mês`, mAct, metaMes, projMes,
      (p) => `Projeção pelo ritmo dos últimos 30 dias: fecha o mês com ≈ ${km1(p)} km.`, diasRestMes, mediaDia30, avM),
    painelPeriodo("Meta do ano", `${iniAno} até ${fmt(hoje)}`, aAct, metaAno, projAno,
      (p) => `Projeção pelo ritmo dos últimos 30 dias: encerra o ano com ≈ ${km1(p)} km.`, diasRestAno, mediaDia30, avA),
  ];
}

function campoNum(rotulo, id, valor, max = 5000) {
  return h("label", { for: id }, rotulo,
    h("input", { id, type: "number", min: "1", max: String(max), step: "1", inputmode: "numeric", value: valor || "", placeholder: "ex.: 180" }));
}
