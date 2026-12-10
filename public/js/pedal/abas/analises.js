// Aba Análises do Pedal: volumes, metas semanais, gráficos e resumo em palavras.
import { JANELAS, PERCEPCOES } from "../config.js";
import { D, S, renderizar } from "../estado.js";
import { chamar, op } from "../sync.js";
import { esc, int, km1, km2, rot } from "../formato.js";
import { $, h } from "../../lib/dom.js";
import { cardProgressoSemana } from "../semana-progresso.js";
import { hm } from "../../lib/formato.js";
import { somaDias } from "../../lib/datas.js";
import {
  diasComSaida, esforcoMedio, iniJanela, maiorSaida, segundaDe, semanaCorrente, semanasBatidas,
  semanasLista, streakSemanas, totalPeriodo, velMediaKmH,
} from "../dados.js";

// Converte uma string SVG (gráfico) num elemento real para inserção na árvore.
function elFromHtml(html) {
  const d = document.createElement("div");
  d.innerHTML = String(html).trim();
  return d.firstElementChild || d;
}

// ------- gráfico de barras semanal (barras = km por semana seg–dom) -------
function graficoSemanas() {
  const ult = semanasLista(D.saidas, D.hoje, 13);
  const W = 46, H = 150, PAD_TOP = 18, BASE = H + 20;
  const max = Math.max(...ult.map((w) => w.km), 1);
  const meta = Number(D.meta?.semanaKm) || 0;
  if (!ult.some((w) => w.km > 0)) return '<p class="mut">Sem saídas registradas neste recorte — registre um pedal para ver o gráfico.</p>';
  let svg = `<svg class="graf" viewBox="0 0 ${W * ult.length} ${BASE + 18}" role="group" aria-label="Quilômetros por semana nas últimas semanas">`;
  if (meta > 0 && meta <= max * 1.4) {
    const yM = PAD_TOP + H - (meta / max) * H;
    svg += `<line x1="0" x2="${W * ult.length}" y1="${yM}" y2="${yM}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>`;
    svg += `<text x="2" y="${yM - 3}" font-size="9" fill="var(--mute)">meta ${km1(meta)}</text>`;
  }
  ult.forEach((w, i) => {
    const x = i * W;
    const hh = (w.km / max) * H;
    const y = PAD_TOP + H - hh;
    svg += `<rect x="${x + 6}" y="${y}" width="${W - 12}" height="${hh}" fill="var(--c-pedal)" rx="3"></rect>`;
    if (w.km > 0) svg += `<text x="${x + W / 2}" y="${y - 4}" font-size="9" text-anchor="middle" fill="var(--ink)">${km1(w.km)}</text>`;
    svg += `<text x="${x + W / 2}" y="${BASE + 12}" font-size="8" text-anchor="middle" fill="var(--mute)">${rot(w.ini).slice(0, 5)}</text>`;
  });
  svg += "</svg>";
  return `<div class="u-overflow-x">${svg}</div>`;
}

// ------- resumo em palavras (regras sobre os dados reais) -------
function frasesAnalise() {
  const hoje = D.hoje, saidas = D.saidas, meta = Number(D.meta?.semanaKm) || 0;
  const f = [];
  const tot7 = totalPeriodo(saidas, somaDias(hoje, -6), hoje);
  const totPrev = totalPeriodo(saidas, somaDias(hoje, -13), somaDias(hoje, -7));
  const ativas = diasComSaida(saidas, somaDias(hoje, -29), hoje);
  if (tot7.n === 0) f.push("Nos últimos 7 dias não houve nenhuma saída registrada. Uma volta curta já mantém a sequência viva.");
  else {
    const dir = totPrev.km > 0 ? (tot7.km >= totPrev.km ? "subiu" : "caiu") : "começou agora";
    f.push(`Nos últimos 7 dias foram ${km1(tot7.km)} km em ${tot7.n} saídas (${dir} em relação aos 7 anteriores)` + (ativas ? "." : "."));
  }
  if (meta > 0) {
    const st = streakSemanas(saidas, meta, hoje);
    const sb = semanasBatidas(saidas, meta, hoje, 12);
    f.push(st >= 2
      ? `Você está em uma sequência de ${st} semanas batendo a meta semanal (${km1(meta)} km). Essa regularidade é o motor do condicionamento.`
      : st === 1
        ? `A última semana fechou acima da meta (${km1(meta)} km). Tente encadear mais uma.`
        : `A meta semanal é de ${km1(meta)} km; nas últimas 12 semanas você bateu em ${sb.ok} delas. Um treino estruturado pode virar essa curva.`);
    const wk = semanaCorrente(saidas, hoje);
    f.push(km1(meta) > km1(wk.km)
      ? `Nesta semana faltam ${km1(Math.max(0, meta - wk.km))} km para bater a meta — dá para dividir em dois trechos curtos.`
      : `Meta semanal já batida nesta semana. Boa hora para experimentar um trecho mais longo ou variar o terreno.`);
  }
  const mel = maiorSaida(saidas, "0000-01-01", hoje);
  if (mel) f.push(`Maior saída do histórico: ${km1(mel.distancia)} km (${hm(Number(mel.duracao) || 0)}) — ${rot(mel.data)}.`);
  const all = totalPeriodo(saidas, "0000-01-01", hoje);
  const vm = velMediaKmH(all);
  if (vm) f.push(`Ritmo médio geral: ${km2(vm)} km/h em ${int(all.n)} saídas (${km1(all.km)} km acumulados).`);
  // Foco sugerido (simples e honesto)
  const foco = [];
  if (tot7.n === 0) foco.push("retomar o hábito: um trecho leve de 30–40 min");
  else if (ativas < 3) foco.push("mais frequência: pedalar em pelo menos 3 dias da semana");
  if (meta > 0 && semanaCorrente(saidas, hoje).km < meta * 0.5 && tot7.n > 0) foco.push("segurar o plano: metade da semana sem atingir metade da meta");
  if (streakSemanas(saidas, meta, hoje) >= 3 && meta > 0) foco.push("progressão: aumentar a meta semanal em 5–10% e testar");
  if (!foco.length) foco.push("manter o ritmo atual e observar a evolução das semanas");
  f.push("O que focar agora: " + foco.join("; ") + ".");
  return f;
}

// ------- painel principal das análises -------
export async function telaAnalises() {
  const hoje = D.hoje, jan = S.janAn;
  const ini = iniJanela(hoje, jan), fim = hoje;
  const tot = totalPeriodo(D.saidas, ini, fim);
  const ativas = diasComSaida(D.saidas, ini, fim);
  const vm = velMediaKmH(tot);
  const meta = Number(D.meta?.semanaKm) || 0;
  const sb = semanasBatidas(D.saidas, meta, hoje, 12);
  const st = streakSemanas(D.saidas, meta, hoje);

  const stat = (valor, rotulo) => h("div", { class: "stat" },
    h("b", {}, valor), h("span", {}, rotulo));

  const cardsNum = h("div", { class: "grid-num" },
    stat(`${km1(tot.km)} km`, "Volume no período"),
    stat(hm(tot.min), "Tempo de pedal"),
    stat(vm == null ? "—" : `${km2(vm)} km/h`, "Velocidade média"),
    stat(ativas, "Dias com saída"),
  );

  // Meta semanal única: referência espelhada do Tempo + opção de alvo exclusivo em km
  const metaExcl = meta;
  const mostrarEditor = metaExcl > 0 || S.metaPending;
  const refInfo = [];
  if (metaExcl > 0) {
    refInfo.push(`Sequência atual: ${st} semanas batendo a meta exclusiva · das últimas ${sb.n} semanas fechadas, ${sb.ok} ficaram acima dela.`);
  } else if (!D.metaRefCarregado) {
    refInfo.push('Buscando a sua referência semanal…');
  } else if (!D.metaRef) {
    refInfo.push('Sem meta de Atividade física definida no Tempo — defina por lá para acompanhar aqui.');
  } else if (D.metaRef.modo === 'minutos') {
    refInfo.push(`Referência ativa (Tempo · Atividade física): ${hm(D.metaRef.minSemana)} de atividade por semana.`);
  } else {
    refInfo.push(`Referência ativa (Tempo · Atividade física): ${D.metaRef.vezes}× de pelo menos ${hm(D.metaRef.minPorVez)}.`);
  }
  const metaExclusivaCard = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Meta semanal única"),
    h("p", { class: "mut" }, "Seu alvo de pedal segue a meta de Atividade física do Tempo. Marque a opção abaixo apenas se quiser um número só daqui, em km."),
    h("label", { class: "chk-linha" },
      h("input", { type: "checkbox", checked: mostrarEditor ? "" : false, onchange: (e) => {
        if (e.target.checked) { S.metaPending = true; renderizar(); }
        else { S.metaPending = false; if (metaExcl > 0) removerMetaExclusiva(); else renderizar(); }
      } }),
      ' Meta exclusiva em km (opcional)'),
    mostrarEditor ? h("div", { class: "flex2 u-mt8" },
      h("label", { for: "f-meta-km" }, "Alvo semanal (km)"),
      h("input", { id: "f-meta-km", type: "number", min: "0.1", step: "0.1", "inputmode": "decimal", value: metaExcl || "", placeholder: "ex.: 150", class: "u-fx110" }),
    ) : null,
    mostrarEditor ? h("div", { class: "acoes" },
      h("button", { class: "btn sec", type: "button", onclick: salvarMeta }, "Salvar meta exclusiva"),
      metaExcl > 0 ? h("button", { class: "btn sec perigo", type: "button", onclick: () => removerMetaExclusiva() }, "Remover e voltar à do Tempo") : null,
    ) : null,
    h("div", { class: "linha-info mut" }, refInfo.join(' ')),
  );

  const tituloJanela = jan === 0 ? "todo o histórico" : `últimos ${jan} dias`;
  const ef = esforcoMedio(D.saidas, ini, fim);
  const efFmt = ef.avg != null ? ef.avg.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : null;
  const resumo = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, `Resumo em palavras (${tituloJanela})`),
    ...frasesAnalise().map((t) => h("p", {}, t)),
    efFmt != null ? h("p", {}, "Esforço percebido: ", h("b", {}, `${efFmt}/10`), ` nas saídas com percepção registrada no período.`) : null,
  );

  // Chips de janela (mesma mecânica das outras páginas)
  const chipsJan = h("div", { class: "chips", role: "group", "aria-label": "Janela de análise" },
    ...JANELAS.map(([d, rot]) => h("button", {
      type: "button", class: "chip", "aria-pressed": String(d === S.janAn),
      onclick: () => { S.janAn = d; renderizar(); },
    }, rot)),
  );

  const blocos = [
    chipsJan,
    cardsNum,
    h("div", { class: "card" },
      h("h2", { class: "u-mt0" }, "Quilômetros por semana"),
      elFromHtml(graficoSemanas()),
      h("div", { class: "mut linha-info" }, "Cada barra é uma semana seg–dom. Linha tracejada = meta semanal."),
    ),
    cardProgressoSemana(),
    metaExclusivaCard,
    resumo,
  ];
  return blocos.filter(Boolean);
}

// Salva a meta semanal exclusiva na configuração geral (POST /api/pedal/meta)
async function salvarMeta(ev) {
  ev?.preventDefault?.();
  const inp = $("f-meta-km");
  const v = Number(inp?.value);
  if (!(v > 0)) { mostrarErroMeta("Informe um número maior que zero."); return; }
  const ok = await op(async () => {
    const r = await chamar("/api/pedal/meta", { semanaKm: v }, "POST");
    D.meta = r.meta || { semanaKm: v };
    try { localStorage.setItem("pedal_meta", JSON.stringify(D.meta)); } catch {}
  });
  if (ok) {
    S.metaPending = false;
    const msg = $("#pedal-msg");
    if (msg) { msg.textContent = "Meta exclusiva salva."; msg.hidden = false; setTimeout(() => { msg.hidden = true; }, 2500); }
    renderizar();
  }
}

// Remove a meta exclusiva: volta a seguir apenas a meta de Atividade física do Tempo
async function removerMetaExclusiva() {
  const ok = await op(async () => {
    const r = await chamar("/api/pedal/meta", { semanaKm: 0 }, "POST");
    D.meta = r.meta || {};
    try { localStorage.setItem("pedal_meta", JSON.stringify(D.meta)); } catch {}
  });
  S.metaPending = false;
  if (ok) {
    const msg = $("#pedal-msg");
    if (msg) { msg.textContent = "Agora seguindo a meta de Atividade física do Tempo."; msg.hidden = false; setTimeout(() => { msg.hidden = true; }, 3000); }
  }
  renderizar();
}

export function mostrarErroMeta(t) {
  const msg = $("erro");
  if (msg) { msg.innerHTML = t; msg.hidden = false; }
}

// Reexports úteis para o main (chips de janela)
export { frasesAnalise };
