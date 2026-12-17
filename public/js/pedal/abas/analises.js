// Aba Análises do Pedal: volumes, metas semanais, gráficos e resumo em palavras.
import { JANELAS, PERCEPCOES } from "../config.js";
import { D, S, anunciar, renderizar } from "../estado.js";
import { chamar, op } from "../sync.js";
import { esforcoTexto, int, km1, km2, rot } from "../formato.js";
import { esc, $, h } from "../../lib/dom.js";
import { ls } from "../../lib/ls.js";
import { cardProgressoSemana, cardPeriodos } from "../semana-progresso.js";
import { hm } from "../../lib/formato.js";
import { travaAtiva, textoTrava } from "../../lib/trava-meta.js";
import { graficoBarras } from "../../lib/graficos-mini.js";
import { somaDias } from "../../lib/datas.js";
import { baixarArquivo } from "../../lib/exportar.js";
import {
  diasComSaida, esforcoMedio, iniJanela, maiorSaida, segundaDe, semanaCorrente, semanasBatidas,
  semanasFechadas, semanasLista, streakSemanas, totalPeriodo, velMediaKmH,
} from "../dados.js";

// Converte uma string SVG (gráfico) num elemento real para inserção na árvore.
function elFromHtml(html) {
  const d = document.createElement("div");
  d.innerHTML = String(html).trim();
  return d.firstElementChild || d;
}

// ------- gráfico de barras semanal (componente compartilhado da base) -------
function graficoSemanas() {
  const ult = semanasLista(D.saidas, D.hoje, 13);
  if (!ult.some((w) => w.km > 0)) return '<p class="mut">Sem saídas registradas neste recorte — registre um pedal para ver o gráfico.</p>';
  const meta = Number(D.meta?.semanaKm) || 0;
  return `<div class="u-overflow-x">${graficoBarras(
    ult.map((w) => ({ rotulo: rot(w.ini).slice(0, 5), valor: w.km })),
    { cor: "var(--c-pedal)", meta, rotuloMeta: `meta ${km1(meta)}`, formatar: km1, ariaLabel: "Quilômetros por semana nas últimas semanas" }
  )}</div>`;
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
  // Sugestão de alvo exclusivo: média das últimas 4 semanas fechadas (múltiplos de 5 km, mínimo 5).
  const fechado4 = semanasFechadas(D.saidas, hoje, 8).slice(-4);
  const media4Km = fechado4.length ? fechado4.reduce((a, w) => a + w.km, 0) / fechado4.length : 0;
  const trava = metaExcl > 0 ? travaAtiva(fechado4.reduce((a, w) => a + w.km, 0), metaExcl * fechado4.length) : null; // 100–110%: não sugere aumento
  const sugestaoKm = media4Km > 0 ? Math.max(5, Math.round(media4Km / 5) * 5) : 0;
  const ajustaMetaKmLocal = (delta) => {
    const inp = $("f-meta-km"); if (!inp) return;
    const v = Number(inp.value) || 0;
    inp.value = String(Math.max(0.1, Math.round((v + delta) * 10) / 10));
    inp.focus();
  };
  const usaSugestaoLocal = () => {
    const inp = $("f-meta-km"); if (!inp) return;
    inp.value = String(sugestaoKm);
    inp.focus();
  };
  const metaExclusivaCard = h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Meta semanal única"),
    h("p", { class: "mut" }, "Por padrão, o pedal acompanha a meta de Atividade física do Tempo (em minutos ou frequência semanal). Se preferir um número fixo só daqui, em km por semana, marque a opção abaixo — útil para treinar para uma prova ou fase específica."),
    h("label", { class: "chk-linha" },
      h("input", { type: "checkbox", checked: mostrarEditor ? "" : false, onchange: (e) => {
        if (e.target.checked) { S.metaPending = true; renderizar(); }
        else { S.metaPending = false; if (metaExcl > 0) removerMetaExclusiva(); else renderizar(); }
      } }),
      ' Meta exclusiva em km (opcional)'),
    mostrarEditor ? h("div", { class: "flex2 u-mt8" },
      h("label", { for: "f-meta-km" }, "Alvo semanal (km)"),
      h("input", { id: "f-meta-km", type: "number", min: "0.1", step: "0.1", "inputmode": "decimal", value: metaExcl || "", placeholder: "ex.: 150", class: "u-fx110" }),
      h("span", { style: "display:flex;gap:6px" },
        h("button", { type: "button", class: "btn sec peq", "aria-label": "Diminuir 5 km", onclick: () => ajustaMetaKmLocal(-5) }, "-5"),
        h("button", { type: "button", class: "btn sec peq", "aria-label": "Aumentar 5 km", onclick: () => ajustaMetaKmLocal(5) }, "+5"),
      ),
    ) : null,
    mostrarEditor && trava ? h("div", { class: "mut", style: "margin-top:10px;padding:8px 10px;background:var(--subtle);border-radius:var(--r-ctl,12px);font-size:.9rem" }, textoTrava(trava.pct, `nas últimas ${fechado4.length} semanas fechadas`)) : null,
    mostrarEditor && !trava && sugestaoKm > 0 ? h("div", { class: "mut", style: "margin-top:10px;padding:8px 10px;background:var(--subtle);border-radius:var(--r-ctl,12px);font-size:.9rem;display:flex;align-items:center;gap:8px;flex-wrap:wrap" },
      h("span", {}, `Sugestão: ${km1(sugestaoKm)} km/semana (média das últimas ${fechado4.length} semanas fechadas)`),
      h("button", { type: "button", class: "btn sec peq", onclick: usaSugestaoLocal }, "Usar sugestão"),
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
      onclick: () => { S.janAn = d; try { localStorage.setItem("pedal_janela_analises", String(d)); history.replaceState(null, "", "#" + S.aba + "?janela=" + d); } catch {} renderizar(); },
    }, rot)),
  );

  const csvBtn = h("div", { style: "margin-top:6px" },
    h("button", { type: "button", class: "btn sec peq", onclick: baixarCSV }, "⬇ Exportar dados do período (CSV)"));

  const blocos = [
    chipsJan,
    csvBtn,
    cardsNum,
    h("div", { class: "card" },
      h("h2", { class: "u-mt0" }, "Quilômetros por semana"),
      elFromHtml(graficoSemanas()),
      h("div", { class: "mut linha-info" }, "Cada barra é uma semana seg–dom. Linha tracejada = meta semanal."),
    ),
    cardMapaCalor(),
    cardMarcos(),
    cardProgressoSemana(),
    cardPeriodos(),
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
    ls.set("pedal_meta", D.meta);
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
    ls.set("pedal_meta", D.meta);
  });
  S.metaPending = false;
  if (ok) {
    const msg = $("#pedal-msg");
    if (msg) { msg.textContent = "Agora seguindo a meta de Atividade física do Tempo."; msg.hidden = false; setTimeout(() => { msg.hidden = true; }, 3000); }
  }
  renderizar();
}

function mostrarErroMeta(t) {
  const msg = $("erro");
  if (msg) { msg.innerHTML = t; msg.hidden = false; }
}


// ----- Exportação do recorte atual como CSV (mesma janela escolhida na tela). -----
async function baixarCSV() {
  const fim = D.hoje, ini = iniJanela(fim, S.janAn);
  const linhas = D.saidas.filter((s) => s.data >= ini && s.data <= fim)
    .sort((a, b) => String(a.data).localeCompare(String(b.data)));
  const escv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const cabecalho = ["Data", "Km", "Minutos", "Velocidade média (km/h)", "FC média", "Cadência", "Elevação (m)", "Bicicleta", "Esforço", "Notas"].map(escv).join(";");
  const csv = [cabecalho];
  let somaKm = 0, somaMin = 0;
  for (const s of linhas) {
    const d = Number(s.distancia) || 0, m = Number(s.duracao) || 0;
    somaKm += d; somaMin += m;
    const vel = m > 0 ? d / (m / 60) : "";
    csv.push([s.data, km2(d), m, vel !== "" ? km2(vel) : "", s.fc ?? "", s.cadencia ?? "", s.elevacao ?? "", s.bike || "", esforcoTexto(s.percepcao), s.notas || ""].map(escv).join(";"));
  }
  if (linhas.length) csv.push([`TOTAL (${linhas.length} saídas)`, km2(somaKm), somaMin, "", "", "", "", "", "", ""].map(escv).join(";"));
  baixarArquivo("\uFEFF" + csv.join("\r\n"), `pedal-${fim}.csv`, "text/csv;charset=utf-8");
  anunciar(`Exportadas ${linhas.length} saídas do período.`);
}

// ----- Mapa de calor: últimos 13 semanas × dias da semana, por quilômetros. -----
function cardMapaCalor() {
  const ult = semanasLista(D.saidas, D.hoje, 13);
  if (!ult.length || !ult.some((w) => w.km > 0)) return null;
  const porDia = {};
  for (const s of D.saidas) {
    const k = String(s.data || "").slice(0, 10);
    if (k) porDia[k] = (porDia[k] || 0) + (Number(s.distancia) || 0);
  }
  const max = Math.max(...ult.map((w) => w.km));
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Constância nas últimas semanas"),
    h("p", { class: "mut" }, "Da esquerda para a direita: as últimas 13 semanas (segunda a domingo). Quanto mais intenso o quadradinho, mais quilômetros naquele dia."),
    h("div", { class: "calor" },
      ult.map((w) => h("div", { class: "calor-semana" },
        ...Array.from({ length: 7 }, (_, i) => {
          const d = somaDias(w.ini, i);
          const futuro = d > D.hoje;
          const km = porDia[d] || 0;
          const op = futuro ? 0.05 : km <= 0 ? 0.1 : Number((0.25 + 0.75 * Math.min(1, km / max)).toFixed(2));
          return h("i", {
            class: "calor-dia", style: `opacity:${op}`,
            title: futuro ? `${rot(d)} · ainda não chegou` : `${rot(d)} · ${km1(km)} km`,
          });
        }),
      )),
    ),
  );
}

// ----- Marcos pessoais: recordes e marcas que valem celebrar. -----
function cardMarcos() {
  const mel = maiorSaida(D.saidas, "0000-01-01", D.hoje);
  let melhorVel = null;
  for (const s of D.saidas) {
    const d = Number(s.distancia) || 0, m = Number(s.duracao) || 0;
    if (d >= 10 && m > 0) { const v = d / (m / 60); if (!melhorVel || v > melhorVel.v) melhorVel = { v, s }; }
  }
  const primeira = [...D.saidas].sort((a, b) => String(a.data).localeCompare(String(b.data)))[0];
  const meta = Number(D.meta?.semanaKm) || 0;
  const st = meta > 0 ? streakSemanas(D.saidas, meta, D.hoje) : 0;
  const linhas = [];
  if (mel) linhas.push(["🏆", "Maior saída", `${km1(mel.distancia)} km`, rot(mel.data)]);
  if (melhorVel) linhas.push(["⚡", "Melhor velocidade média", `${km2(melhorVel.v)} km/h`, `${melhorVel.s.titulo || km1(melhorVel.s.distancia) + " km"} · ${rot(melhorVel.s.data)}`]);
  if (st >= 2) linhas.push(["🔥", "Sequência atual", `${st} semanas batendo a meta`, ""]);
  if (primeira) linhas.push(["🎯", "Primeira saída registrada", rot(primeira.data), `${km1(primeira.distancia)} km`]);
  if (!linhas.length) return null;
  return h("div", { class: "card" },
    h("h2", { class: "u-mt0" }, "Marcos pessoais"),
    ...linhas.map(([ic, tit, val, sub]) => h("div", { class: "marco-linha", style: "display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:4px 0" },
      h("span", { class: "marco-ic" }, ic),
      h("span", { class: "marco-tit", style: "font-weight:600" }, tit),
      h("b", {}, val),
      sub ? h("small", { class: "mut" }, " · " + sub) : null,
    )),
  );
}
