// Componente compartilhado "Progresso desta semana" (usado nas abas Hoje e Análises do Pedal).
import { D, S, renderizar, anunciar } from "./estado.js";
import { int, km1 } from "./formato.js";
import { segundaDe, semanaCorrente, semanasLista, totalPeriodo } from "./dados.js";
import { dias, somaDias } from "../lib/datas.js";
import { h } from "../lib/dom.js";
import { hm } from "../lib/formato.js";

// Impulso da semana: sequência de semanas com saída, risco de perdê-la, comparação com a semana
// passada NO MESMO PONTO da semana (não com ela inteira) e quanto falta por dia para a meta.
const kmTxt = (x) => km1(Math.abs(x)) + " km";
function impulsoPedal(saidas, hoje, metaKm) {
  const ini = segundaDe(hoje), pos = dias(ini, hoje); // 0 = segunda … 6 = domingo
  const restam = 7 - pos; // dias que ainda dá para usar, contando hoje
  const lista = semanasLista(saidas, hoje, 53); // da mais antiga para a atual
  const atual = lista[lista.length - 1];
  let i = atual.n > 0 ? lista.length - 1 : lista.length - 2, seq = 0;
  while (i >= 0 && lista[i].n > 0) { seq++; i--; }
  const garantida = atual.n > 0, emRisco = !garantida && seq > 0;
  const antIni = somaDias(ini, -7);
  const antAteAqui = totalPeriodo(saidas, antIni, somaDias(antIni, pos));
  const antTotal = totalPeriodo(saidas, antIni, somaDias(antIni, 6));
  const dKm = atual.km - antAteAqui.km;

  const semanas = seq === 1 ? "semana seguida" : "semanas seguidas";
  const msg = emRisco
    ? `Sua sequência de ${seq} ${semanas} segue viva, mas esta semana ainda não teve saída. Restam ${restam} ${restam === 1 ? "dia (hoje)" : "dias, contando hoje"}: uma saída curta já garante.`
    : garantida ? `Semana garantida${seq > 1 ? `: ${seq} ${semanas} com saída` : ""}. Cada km a mais é lucro.`
    : "Uma saída curta, mesmo leve, já começa uma nova sequência.";
  const linhas = [];
  if (antTotal.km > 0) {
    linhas.push(dKm > 0 ? `${kmTxt(dKm)} à frente da semana passada no mesmo ponto. Mantenha o ritmo.`
      : dKm < 0 ? `${kmTxt(dKm)} atrás da semana passada no mesmo ponto, mas ainda dá para virar.`
      : "Empatado com a semana passada no mesmo ponto da semana.");
  }
  if (metaKm > 0) {
    const falta = metaKm - atual.km;
    linhas.push(falta <= 0 ? "Meta da semana batida. O que vier agora é bônus."
      : `Faltam ${kmTxt(falta)} para a meta: cerca de ${kmTxt(falta / restam)} por dia até domingo.`);
  }
  const chip = garantida ? "✓ Semana garantida" : emRisco ? `Em risco · restam ${restam} ${restam === 1 ? "dia" : "dias"}` : "Comece hoje";
  return h("div", { class: "imp-pedal cnt " + (garantida ? "ok" : emRisco ? "risco" : "zero") },
    h("div", { class: "imp-p-topo" },
      h("span", {}, h("b", {}, String(seq)), " " + semanas),
      h("span", { class: "imp-p-chip" }, chip)),
    h("p", { class: "imp-p-msg" }, msg),
    ...linhas.map((t) => h("p", { class: "imp-p-lin mut" }, t)));
}

// "N× por semana": conta os dias da semana com pelo menos o tempo mínimo
function vezesNaSemana(minPorVez) {
  const ini = segundaDe(D.hoje);
  let n = 0;
  for (let i = 0; i < 7; i++) { const d = somaDias(ini, i); if (totalPeriodo(D.saidas, d, d).min >= minPorVez) n++; }
  return n;
}

export function cardProgressoSemana() {
  const cor = "var(--c-pedal)";
  const wk = semanaCorrente(D.saidas, D.hoje);
  const ref = D.metaRef, carregado = D.metaRefCarregado;
  const meta = Number(D.meta?.semanaKm) || 0;
  const antIni = somaDias(segundaDe(D.hoje), -7), antFim = somaDias(antIni, 6);
  const ant = totalPeriodo(D.saidas, antIni, antFim);
  const delta = ant.km > 0 ? ((wk.km - ant.km) / ant.km) * 100 : null;

  // Barra: quilometragem contra a meta exclusiva; senão minutos contra a referência espelhada do Tempo.
  let pct = null, linha = "";
  if (meta > 0) {
    pct = Math.min(100, Math.round((wk.km / meta) * 100));
    linha = `Meta exclusiva: ${km1(meta)} km/semana — você fez ${km1(wk.km)} km (${pct}%).`;
  } else if (!carregado) linha = "Buscando a sua referência semanal…";
  else if (!ref) linha = "Sem meta de Atividade física definida no Tempo — defina por lá para acompanhar aqui.";
  else if (ref.modo === "minutos") {
    pct = ref.minSemana > 0 ? Math.min(100, Math.round((wk.min / ref.minSemana) * 100)) : 0;
    linha = `Meta semanal (espelhada do Tempo): ${hm(ref.minSemana)} de atividade — você fez ${hm(wk.min)} (${pct}%).`;
  } else {
    linha = `Meta semanal (espelhada do Tempo): ${ref.vezes}× de pelo menos ${hm(ref.minPorVez)} — você tem ${int(vezesNaSemana(ref.minPorVez))} dia(s) com esse mínimo nesta semana.`;
  }

  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Progresso desta semana"),
    S.celebrarSemana ? h("div", {
      class: "banner-celebr",
      style: "display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--warn-bg,#fdf0d5);color:var(--warn-ink,#7a4f01);border-radius:10px;padding:8px 12px;margin-bottom:8px;font-size:.95rem",
    },
      h("b", {}, S.celebrarSemana.titulo),
      h("span", { style: "flex:1 1 auto" }, S.celebrarSemana.detalhe),
      h("button", { type: "button", class: "btn sec peq", onclick: () => { S.celebrarSemana = null; renderizar(); } }, "Fechar"),
    ) : null,
    impulsoPedal(D.saidas, D.hoje, meta),
    pct !== null ? h("div", { class: "bar", "aria-hidden": "true" }, h("i", { "data-w": String(pct), "data-bg": cor })) : null,
    h("div", { class: "linha-info mut" }, linha),
    h("div", { class: "linha-info mut" },
      `${int(wk.n)} saídas · ${km1(wk.km)} km · ${hm(wk.min)} pedaladas`,
      delta !== null ? (delta >= 0 ? ` · ${Math.round(delta)}% a mais que a semana passada` : ` · ${Math.abs(Math.round(delta))}% abaixo da semana passada`) : null,
    ),
  );
}

// Semana ISO-8601 (ano + número) para guardar a celebração uma vez por semana.
function isoSemana(d) {
  const dt = new Date(d + "T12:00:00Z");
  const dia = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dia);
  const ano = dt.getUTCFullYear();
  const inicio = new Date(Date.UTC(ano, 0, 1));
  const num = Math.ceil(((dt - inicio) / 86400000 + 1) / 7);
  return `${ano}-W${String(num).padStart(2, "0")}`;
}

// Detecta (uma vez por semana ISO) quando a meta da semana foi batida e monta a faixa comemorativa.
export function checarCelebracao() {
  if (!S.logado || !S.temDados) return;
  const wk = semanaCorrente(D.saidas, D.hoje);
  const metaKm = Number(D.meta?.semanaKm) || 0;
  const ref = D.metaRef;
  let bateu = false, texto = "";
  if (metaKm > 0) {
    bateu = wk.km >= metaKm;
    texto = `Meta exclusiva da semana batida: ${km1(wk.km)} km de ${km1(metaKm)} km.`;
  } else if (D.metaRefCarregado && ref) {
    if (ref.modo === "minutos") {
      bateu = wk.min >= ref.minSemana;
      texto = `Meta semanal batida: ${hm(wk.min)} de ${hm(ref.minSemana)} de atividade.`;
    } else {
      const vezes = vezesNaSemana(ref.minPorVez);
      bateu = vezes >= ref.vezes;
      texto = `Meta semanal batida: ${int(vezes)} dias de pelo menos ${hm(ref.minPorVez)}.`;
    }
  }
  if (!bateu) return;
  const chave = "pedal_celeb_" + isoSemana(D.hoje);
  try { if (localStorage.getItem(chave)) return; localStorage.setItem(chave, D.hoje); } catch {}
  S.celebrarSemana = { titulo: "🎉 Meta desta semana batida!", detalhe: texto };
  try { navigator.vibrate?.([35, 25, 45]); } catch {}
  anunciar("🎉 " + texto);
  renderizar();
}
// "No mês e no ano": totais acumulados de km com projeções pelo ritmo recente
// (ritmo do próprio mês e média dos últimos 30 dias, respectivamente).
export function cardPeriodos() {
  const hoje = D.hoje, sa = D.saidas || [];
  const anoNum = Number(hoje.slice(0, 4)), mesNum = Number(hoje.slice(5, 7));
  const mIni = hoje.slice(0, 8) + "01";
  const mFim = new Date(Date.UTC(anoNum, mesNum, 0)).toISOString().slice(0, 10); // último dia do mês
  const aIni = `${anoNum}-01-01`, aFim = `${anoNum}-12-31`;
  const totMes = totalPeriodo(sa, mIni, hoje);
  const decorridosMes = Math.max(1, dias(mIni, hoje) + 1);
  const restanteMes = Math.max(0, dias(hoje, mFim));
  const totAno = totalPeriodo(sa, aIni, hoje);
  const ult30 = totalPeriodo(sa, somaDias(hoje, -29), hoje);
  const restanteAno = Math.max(0, dias(hoje, aFim));
  const metaSemanal = Number(D.meta?.semanaKm) || 0;
  const diasMes = decorridosMes + restanteMes;
  const metaMes = metaSemanal > 0 ? Math.round((metaSemanal * diasMes) / 7) : 0;
  const projMes = totMes.km + (totMes.km / decorridosMes) * restanteMes;
  const projAno = totAno.km + (ult30.km / 30) * restanteAno;
  const pctMes = metaMes > 0 ? Math.min(100, Math.round((totMes.km / metaMes) * 100)) : null;
  const faltaMes = metaMes > 0 ? metaMes - totMes.km : null;

  const linhasMes = totMes.km <= 0
    ? ["Sem pedaladas neste mês ainda — uma saída curta já muda a conta."]
    : [
        `Projeção pelo ritmo atual: fecha o mês com ≈ ${km1(projMes)} km`,
        faltaMes !== null && faltaMes > 0
          ? `Faltam ${km1(faltaMes)} km para a meta do mês (${km1(metaMes)} km)`
          : faltaMes !== null ? "Meta do mês batida 🎉" : null,
      ];
  const linhasAno = totAno.km <= 0
    ? ["Sem pedaladas neste ano ainda."]
    : [
        `Projeção pelo ritmo dos últimos 30 dias: encerra o ano com ≈ ${km1(projAno)} km`,
        `Nos últimos 30 dias: ${km1(ult30.km)} km`,
      ];

  return h("div", { class: "painel cnt per-blocos" },
    h("div", { class: "topo" }, h("span", { class: "tit" }, "No mês e no ano")),
    h("div", { class: "per-dois" },
      blocoPeriodo("No mês", totMes.km, metaMes, pctMes, linhasMes),
      blocoPeriodo("No ano", totAno.km, null, null, linhasAno)));
}

function blocoPeriodo(titulo, valor, meta, pct, linhas) {
  return h("div", { class: "per-item" },
    h("div", { class: "per-topo" }, h("b", {}, titulo), meta > 0 ? h("span", { class: "mut" }, `meta ${km1(meta)} km`) : null),
    h("div", { class: "grande" }, `${km1(valor)} km`),
    pct !== null
      ? h("div", { class: "bar" }, h("i", { "data-w": String(pct), "data-bg": pct >= 100 ? "var(--ok)" : "var(--c-pedal)" }))
      : null,
    ...linhas.map((t) => (t ? h("p", { class: "mut" }, t) : null)));
}
