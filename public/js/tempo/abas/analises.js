// Aba Análises: resumo em palavras, janelas, gráfico de 14 dias, mapa de calor, recordes, consistência, lacunas e Tela.
import { COR, DIAS_BUSCA, ESTADO, JAN_DISP, JAN_LAC, JAN_TELA, MIN_CORR, NOMES_SEM, PROD } from "../config.js";
import { paginasPorDia, soma, totalDia, totalDiaD } from "../dados.js";
import { addDias, dsem, inicioSemana, maxD, nDias, rotulo } from "../datas.js";
import { restauraDetalhes } from "../detalhe.js";
import { S } from "../estado.js";
import { desvio, forcaR, media, pearson, perfilCV } from "../estatistica.js";
import { f1, f2, fmt, plural1 } from "../formato.js";
import { ehLivre, ehSem, ehSemanal, estadoDia, estadoDiaCombinado, metaDia, minLivre, minSemana, primeiroIni, quebrasSeq, seqInfo, taxa, vezesSem } from "../metas.js";
import { alvo, calc, curto, linhaQuebra } from "../ui.js";
import { resumoHumano } from "../resumo.js";
import { esc, $ } from "../../lib/dom.js";
import { aviso } from "../aviso.js";
import { irAba } from "../navegacao.js";
import { mediana } from "../../lib/estat.js";

export function renderAnalises(mp, hoje, d0, iniAtual, datas) {
  resumoHumano(mp, hoje);
  // Conta dias com algum registro no intervalo (as médias ignoram dias zerados)
  const diasComRegistro = (a, b) => { let n = 0; for (let d = a; d <= b; d = addDias(d, 1)) if (totalDia(mp, d) > 0) n++; return n; };
  // Janelas
  const jan = [["Hoje", hoje, hoje], ["Ontem", addDias(hoje, -1), addDias(hoje, -1)], ["Últimos 7 dias", addDias(hoje, -6), hoje], ["Últimos 30 dias", addDias(hoje, -29), hoje]];
  $("janelas").innerHTML = `<div class="leg hist-leg">${PROD.map((c) => `<span><i class="dot" data-bg="${COR[c]}"></i>${curto(c)}</span>`).join("")}</div>` +
    jan.map(([n, a, b]) => {
      const v = PROD.map((c) => soma(mp, a, b, c)), t = v.reduce((s, x) => s + x, 0), nd = nDias(a, b);
      const seg = v.map((x, j) => (x ? `<i data-flex="${x}" data-bg="${COR[PROD[j]]}" title="${PROD[j]}: ${fmt(x)}"></i>` : "")).join("");
      return `<div class="hist-lin"><div class="hist-topo"><span class="hist-sem">${n}</span><span class="hist-tot"><b>${t ? fmt(t) : "0"}</b>${nd > 1 && t ? ` <span class="mut">${fmt(t / Math.max(1, diasComRegistro(a, b)))}/dia${diasComRegistro(a, b) < nd ? ` (${diasComRegistro(a, b)} dias)` : ""}</span>` : ""}</span></div>
        <div class="hbar" aria-hidden="true"><div class="hstack"${t ? ' data-w="100"' : ""}>${seg}</div></div>
        <div class="hist-meta mut">${t ? PROD.map((c, j) => (v[j] ? `${curto(c)} ${fmt(v[j])}` : "")).filter(Boolean).join(" · ") : "Sem registros"}</div></div>`;
    }).join("") + `<div class="u-mt6">${calc("Como ler estas janelas", "Cada janela é independente; a barra mostra como o total se divide entre as 3 categorias (sem Tela). Média por dia conta apenas os dias com registro.")}</div>`;

  // Gráfico 14 dias: pilha por categoria, meta do dia e estado de cada dia (✓ Em dia · ▼ Atrasada · – Folga · … Em andamento)
  const dias = Array.from({ length: 14 }, (_, i) => addDias(hoje, i - 13));
  const tot = dias.map((d) => totalDia(mp, d)), totD = dias.map((d) => totalDiaD(mp, d));
  const metaDoDia = (d) => PROD.reduce((s, c) => s + metaDia(c, d), 0); // meta efetiva do dia (respeita folgas e exceções)
  const metasDias = dias.map(metaDoDia);
  const max = Math.max(...metasDias, ...tot, 1), SL = 26, H = 150, BASE = 18 + H;
  let svg = `<svg class="graf" viewBox="0 0 ${SL * 14} ${BASE + 36}" role="group" aria-label="Minutos por dia nos últimos 14 dias">`;
  dias.forEach((d, i) => {
    const x = i * SL, k = estadoDiaCombinado(estadoDia(totD[i], metasDias[i], d, hoje), mp, d, hoje), yM = BASE - (metasDias[i] / max) * H;
    let y = BASE;
    for (const c of PROD) { const hh = ((mp[d]?.[c] || 0) / max) * H; if (hh > 0) { svg += `<rect x="${x + 5}" y="${y - hh}" width="${SL - 10}" height="${hh}" fill="${COR[c]}" stroke="var(--card)" stroke-width="1" rx="2"/>`; y -= hh; } }
    if (metasDias[i] > 0) svg += `<line x1="${x + 1}" x2="${x + SL - 1}" y1="${yM}" y2="${yM}" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>`;
    if (tot[i]) svg += `<text class="val" x="${x + SL / 2}" y="${y - 4}" text-anchor="middle">${tot[i]}</text>`;
    svg += `<text class="dia" x="${x + SL / 2}" y="${BASE + 14}" text-anchor="middle">${rotulo(d).slice(0, 2)}</text>`;
    svg += `<text class="gl ${k}" x="${x + SL / 2}" y="${BASE + 31}" text-anchor="middle">${ESTADO[k].g}</text>`;
    svg += alvo(x, 0, SL, BASE + 36, d, `${rotulo(d)} · ${ESTADO[k].t}: ${tot[i]} min${metasDias[i] ? ` (meta ${metasDias[i]})` : ""} — ${PROD.map((c) => `${c} ${mp[d]?.[c] || 0}`).join(", ")} · Tela ${mp[d]?.["Tela"] || 0}`);
  });
  const tab14 = `<details class="tab-det"><summary>Ver dados em tabela</summary><div class="tab-wrap"><table class="tab-simples"><thead><tr><th>Dia</th>${PROD.map((c) => `<th>${curto(c)}</th>`).join("")}<th>Total</th><th>Meta</th><th>Estado</th></tr></thead><tbody>${dias.map((d, i) => { const k = estadoDiaCombinado(estadoDia(totD[i], metasDias[i], d, hoje), mp, d, hoje); return `<tr><td>${rotulo(d)}</td>${PROD.map((c) => `<td class="num" data-label="${curto(c)}">${mp[d]?.[c] || 0}</td>`).join("")}<td class="num" data-label="Total"><b>${tot[i]}</b></td><td class="num" data-label="Meta">${metasDias[i] || "—"}</td><td data-label="Estado">${ESTADO[k].t}</td></tr>`; }).join("")}</tbody></table></div></details>`;
  const nota14 = `<div class="u-mt6">${calc("Como ler o estado do dia", "Nas categorias com meta por dia vale a meta do dia; nas categorias semanais (N×/semana), conta o progresso dentro da semana; na semana livre, conta o total de minutos da semana contra a meta.")}</div>`;
  $("grafico").innerHTML = svg + "</svg>" + tab14 + nota14;
  $("leg").innerHTML = PROD.map((c) => `<span><i class="dot" data-bg="${COR[c]}"></i>${c}</span>`).join("")
    + `<span><svg width="16" height="8" aria-hidden="true"><line x1="1" x2="15" y1="4" y2="4" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/></svg>Meta do dia (soma das categorias com meta por dia)</span>`;
  $("leg-estados").innerHTML = [["ok", "Em dia (bateu a meta)"], ["atrasada", "Abaixo da meta"], ["folga", "Folga (sem meta)"], ["andamento", "Em andamento (hoje ou semana em curso)"]]
    .map(([k, n]) => `<span><b class="gl ${k}" aria-hidden="true">${ESTADO[k].g}</b>${n}</span>`).join("");

  // Mapa de calor (20 semanas): degraus discretos; ponto = Em dia, tracejado = Folga
  const hc = $("heat-cat").value || "tot", NS = 20, iniH = addDias(iniAtual, -7 * (NS - 1));
  // Medida na largura real do contêiner: os quadrados cabem sempre na tela (sem zoom nem rolagem horizontal)
  const larguraBox = Math.max(280, ($("heat").parentElement?.clientWidth || 350) - 8);
  const PAS = Math.max(11, Math.min(17, Math.floor((larguraBox - 18) / NS)));
  const X0 = 16, lado = Math.max(9, PAS - 2), ALTURA = 7 * PAS + 12;
  const refDia = (d) => (hc === "tot" ? metaDoDia(d) : ehSem(hc) ? S.metas[hc] : metaDia(hc, d)); // categoria semanal: "vez" = dia com o mínimo
  $("heat").style.setProperty("--hc", hc === "tot" ? "var(--primary)" : COR[hc]);
  // Sem nenhuma meta diária (as 3 categorias são semanais), o total não tem referência por dia: pinta pela quantidade de minutos
  // Semana livre (total de minutos na semana, sem dia certo) não tem meta por dia: sem isso todo dia virava "Folga".
  // Nela, e no total quando TODAS as categorias são semanais (N× ou livre), os quadrados são pintados pelos minutos do dia.
  const modoMin = hc === "tot" ? PROD.every(ehSemanal) : ehLivre(hc);
  $("heat").dataset.modo = modoMin ? "min" : "";
  let maxV = 1;
  const minDia = (d) => (hc === "tot" ? totalDia(mp, d) : (mp[d]?.[hc] || 0));
  if (modoMin) for (let i = 0; i < NS * 7; i++) { const d = addDias(iniH, i); if (d <= hoje) maxV = Math.max(maxV, minDia(d)); }
  let hm = `<svg class="graf" viewBox="0 0 ${X0 + NS * PAS} ${ALTURA}" role="group" aria-label="Mapa de calor">`;
  "STQQSSD".split("").forEach((l, r) => { hm += `<text class="u-fs105 dia" x="1" y="${r * PAS + lado / 2 + 4}" >${l}</text>`; });
  for (let w = 0; w < NS; w++) for (let r = 0; r < 7; r++) {
    const d = addDias(iniH, w * 7 + r); if (d > hoje) continue;
    const v = hc === "tot" ? totalDia(mp, d) : (mp[d]?.[hc] || 0), vk = hc === "tot" ? totalDiaD(mp, d) : v, ref = refDia(d), k = estadoDia(vk, ref, d, hoje);
    const cl = modoMin ? (v <= 0 ? "hm-0" : "hm-" + (v / maxV < 0.34 ? 1 : v / maxV < 0.67 ? 2 : 3)) : k === "folga" ? (v > 0 ? "hm-3 hm-f" : "hm-n hm-f") : k === "ok" ? "hm-4" : vk <= 0 ? "hm-0" : "hm-" + (vk / ref < 0.34 ? 1 : vk / ref < 0.67 ? 2 : 3);
    const nk = ehSem(hc) ? (k === "ok" ? "Vez cumprida" : k === "atrasada" ? "Sem vez" : ESTADO[k].t) : ESTADO[k].t;
    const texto = modoMin ? `${rotulo(d)}: ${v} min` : `${rotulo(d)} · ${nk}: ${v} min${ref > 0 ? ` (${ehSem(hc) ? "mínimo" : "meta"} ${ref})` : ""}`, cx = X0 + w * PAS, cy = r * PAS;
    hm += `<rect class="hm ${cl}" x="${cx}" y="${cy}" width="${lado}" height="${lado}" rx="3" tabindex="${d === hoje ? 0 : -1}" role="button" aria-pressed="false" aria-label="${texto}" data-k="${d}" data-det="${texto}"><title>${texto}</title></rect>`;
    if (!modoMin && k === "ok") hm += `<circle class="hm-pt" cx="${cx + lado / 2}" cy="${cy + lado / 2}" r="${(lado / 6).toFixed(1)}"/>`;
  }
  $("heat").innerHTML = hm + `</svg><div class="hm-leg"><span><i class="sw sw0"></i>Sem registro</span>${modoMin ? `<span><span class="sws"><i class="sw sw1"></i><i class="sw sw2"></i><i class="sw sw3"></i></span>Minutos no dia — quanto mais escuro, mais minutos (em relação ao melhor dia)</span>` : `<span><span class="sws"><i class="sw sw1"></i><i class="sw sw2"></i><i class="sw sw3"></i></span>Abaixo da meta — quanto mais escuro, mais perto de bater</span><span><i class="sw sw4"></i>Em dia</span><span><i class="sw swf"></i>Folga</span>`}</div><div class="u-mt6 mut" >${modoMin ? "" + (hc === "tot" ? "Todas as categorias têm meta semanal, então o total é mostrado por minutos no dia" : "Esta categoria tem meta de semana livre (total de minutos na semana, em qualquer dia), então cada dia é mostrado pelos minutos feitos") + " (melhor dia = " + maxV + " min). Toque num quadrado para ver o dia." : "Toque num quadrado para ver o dia, o estado e a meta."}${modoMin ? "" : PROD.some(ehSemanal) ? (hc === "tot" ? " No total, o estado do dia considera só as categorias com meta por dia." : ehSem(hc) ? " Meta semanal: cada quadrado em dia é uma vez (dia com o mínimo)." : "") : ""}</div>`;

  const tabCal = (() => {
    let s = `<details class="tab-det"><summary>Ver calendário em tabela</summary><div class="tab-wrap"><table class="tab-simples tab-cal"><thead><tr><th>Semana</th>` +
      ["S", "T", "Q", "Q", "S", "S", "D"].map((l, i) => `<th title="${["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"][i]}">${l}</th>`).join("") +
      `</tr></thead><tbody>`;
    for (let w = 0; w < NS; w++) {
      s += `<tr><td>${rotulo(addDias(iniH, w * 7))}</td>`;
      for (let r = 0; r < 7; r++) {
        const d = addDias(iniH, w * 7 + r);
        if (d > hoje) { s += `<td></td>`; continue; }
        const v = hc === "tot" ? totalDia(mp, d) : (mp[d]?.[hc] || 0), vk = hc === "tot" ? totalDiaD(mp, d) : v, ref = refDia(d), k = estadoDia(vk, ref, d, hoje);
        s += modoMin ? (v > 0 ? `<td>${v}</td>` : `<td class="mut">·</td>`) : k === "folga" ? `<td class="mut" title="Folga">–</td>` : k === "ok" ? `<td class="up" title="Em dia">✓ ${v}</td>` : v > 0 ? `<td>${v}</td>` : `<td class="mut">·</td>`;
      }
      s += `</tr>`;
    }
    return s + `</tbody></table><div class="u-mt6 mut">Números em minutos · <span class="up">✓</span> dia em dia com a meta · – folga · traço = sem registro.</div></div></details>`;
  })();
  $("heat").insertAdjacentHTML("beforeend", tabCal);

  // Média por dia da semana
  const cnt = Array(7).fill(0), sm = Array.from({ length: 7 }, () => ({}));
  for (let d = d0; d <= hoje; d = addDias(d, 1)) { const w = dsem(d); if (totalDia(mp, d) > 0) cnt[w]++; for (const c of PROD) sm[w][c] = (sm[w][c] || 0) + (mp[d]?.[c] || 0); }
  const av = sm.map((o, w) => PROD.map((c) => (o[c] || 0) / (cnt[w] || 1))), tv = av.map((a) => a.reduce((s, x) => s + x, 0));
  const mx = Math.max(...tv, 1), SW = 52, nomes = NOMES_SEM;
  let s2 = `<svg class="graf" viewBox="0 0 ${SW * 7} 190" role="group" aria-label="Média por dia da semana">`;
  av.forEach((a, w) => {
    let y = 160;
    PROD.forEach((c, i) => { const hh = (a[i] / mx) * 138; if (hh > 0) { s2 += `<rect x="${w * SW + 9}" y="${y - hh}" width="${SW - 18}" height="${hh}" fill="${COR[c]}" stroke="var(--card)" stroke-width="1" rx="2"/>`; y -= hh; } });
    s2 += `<text class="val" x="${w * SW + SW / 2}" y="${y - 5}" text-anchor="middle">${Math.round(tv[w])}</text><text class="dia" x="${w * SW + SW / 2}" y="178" text-anchor="middle">${nomes[w]}</text>`;
    s2 += alvo(w * SW, 0, SW, 190, "s" + w, `${nomes[w]}: média de ${Math.round(tv[w])} min (${cnt[w]} dia${cnt[w] === 1 ? "" : "s"} com registro) — ${PROD.map((c, i) => `${c} ${Math.round(a[i])}`).join(", ")}`);
  });
  const melhor = tv.indexOf(Math.max(...tv)), pior = tv.indexOf(Math.min(...tv));
  $("dsem").innerHTML = s2 + `</svg><div class="mut">Mais forte: <b>${nomes[melhor]}</b> · mais fraco: <b>${nomes[pior]}</b>.</div><div class="u-mt6">${calc("Como é calculado", `Média dos dias com registro (3 categorias) desde ${rotulo(d0)}.`)}</div>`;

  const tabDsem = `<details class="tab-det"><summary>Ver dados em tabela</summary><div class="tab-wrap"><table class="tab-simples"><thead><tr><th>Dia</th>${PROD.map((c) => `<th>${curto(c)}</th>`).join("")}<th>Média total</th></tr></thead><tbody>${nomes.map((n, w) => `<tr><td>${n}</td>${av[w].map((x, i) => `<td class="num" data-label="${curto(PROD[i])}">${x ? Math.round(x) : "—"}</td>`).join("")}<td class="num" data-label="Média total"><b>${Math.round(tv[w])}</b></td></tr>`).join("")}</tbody></table></div></details>`;
  $("dsem").insertAdjacentHTML("beforeend", tabDsem);

  // Recordes
  const lin2 = PROD.map((c) => {
    let bd = 0, bdd = "", wk = {};
    for (const d of datas) { const v = mp[d]?.[c] || 0; if (v > bd) { bd = v; bdd = d; } const k = inicioSemana(d); wk[k] = (wk[k] || 0) + v; }
    let bw3 = 0, bwk = ""; for (const [k, v] of Object.entries(wk)) if (v > bw3) { bw3 = v; bwk = k; }
    const sem_ = ehSemanal(c), tx = taxa(mp, c, d0, hoje, d0, hoje), sq = seqInfo(mp, c, d0, hoje).max;
    const stat = (rot, val, sub) => `<div class="rec-st"><div class="mut rec-r">${rot}</div><div class="rec-v">${val}</div><div class="mut rec-s">${sub || "&nbsp;"}</div></div>`;
    return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</span><span class="cmp-v">${tx.n ? `${tx.pct}% <span class="mut">${tx.ok}/${tx.n}</span>` : "—"}</span></div>
      <div class="bar" aria-hidden="true"><i data-w="${tx.n ? tx.pct : 0}" data-bg="${COR[c]}"></i></div>
      <div class="mut rec-leg">${ehLivre(c) ? `Consistência: semanas com o alvo de ${fmt(minLivre(c))} min` : sem_ ? `Consistência: vezes cumpridas (${S.freq[c]}× por semana, mín. ${fmt(S.metas[c])})` : "Consistência: dias com meta batida"}</div>
      <div class="rec-grade">${stat("Melhor dia", bd ? fmt(bd) : "—", bdd ? rotulo(bdd) : "")}${stat("Melhor semana", bw3 ? fmt(bw3) : "—", bwk ? "a partir de " + rotulo(bwk) : "")}${sem_ ? stat("Maior sequência", sq + " sem", sq === 1 ? "semana seguida" : "semanas seguidas") : stat("Maior sequência", sq + " d", sq === 1 ? "dia seguido" : "dias seguidos")}</div></div>`;
  }).join("");
  const pg = paginasPorDia(), dp = Object.keys(pg).filter((d) => d <= hoje).sort();
  let recP = "", cons = "";
  if (dp.length) {
    const melhorD = dp.reduce((m, d) => (pg[d] > pg[m] ? d : m), dp[0]);
    let ok = 0, n = 0;
    for (let d = maxD(dp[0], addDias(hoje, -(DIAS_BUSCA - 1))); d <= hoje; d = addDias(d, 1)) {
      const bateu = (pg[d] || 0) >= S.metaPag;
      if (d === hoje && !bateu) continue;
      n++; if (bateu) ok++;
    }
    recP = `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">📖 Páginas</span><span class="cmp-v">recorde <b>${pg[melhorD]}</b> <span class="mut">${rotulo(melhorD)}/${melhorD.slice(2, 4)}</span></span></div>`;
    if (n) cons = `<div class="bar" aria-hidden="true"><i data-w="${Math.round((ok / n) * 100)}" data-bg="var(--primary)"></i></div><div class="rec-leg"><span class="mut">Dias com a meta de ${S.metaPag} páginas</span> <b>${Math.round((ok / n) * 100)}%</b> <span class="mut">${ok}/${n}</span></div>`;
    recP += cons; cons = "";
    // Melhor semana (segunda–domingo) e maior sequência de dias com a meta de páginas — igual às demais categorias
    const wkP = {}; for (const d of dp) { const k = inicioSemana(d); wkP[k] = (wkP[k] || 0) + pg[d]; }
    let bwP = 0, bwkP = ""; for (const [k, v] of Object.entries(wkP)) if (v > bwP) { bwP = v; bwkP = k; }
    let runP = 0, maxP = 0;
    for (let d = dp[0]; d <= hoje; d = addDias(d, 1)) {
      if ((pg[d] || 0) >= S.metaPag) { runP++; if (runP > maxP) maxP = runP; }
      else if (d !== hoje) runP = 0; // hoje ainda pode bater a meta
    }
    const stP = (rot, val, sub) => `<div class="rec-st"><div class="mut rec-r">${rot}</div><div class="rec-v">${val}</div><div class="mut rec-s">${sub || "&nbsp;"}</div></div>`;
    recP += `<div class="rec-grade">${stP("Melhor dia", `${fmt(pg[melhorD])} pág.`, rotulo(melhorD))}${stP("Melhor semana", `${fmt(bwP)} pág.`, "a partir de " + rotulo(bwkP))}${stP("Maior sequência", maxP + " d", maxP === 1 ? "dia seguido" : "dias seguidos")}</div>`;
    recP += `</div>`;
  }
  $("rec").innerHTML = `${lin2}${recP}${cons}<div class="u-mt6">${calc("Como é calculado", `Calculado sobre o histórico carregado (até 400 dias). Semana indicada pela segunda-feira inicial. Consistência = % dos dias com meta batida${PROD.some(ehSem) ? " (nas metas semanais, % das vezes cumpridas)" : ""}, pelas metas atuais.<br><b>Páginas:</b> soma das páginas lidas registradas nas sessões de leitura do dia; o recorde é o melhor dia da série e a consistência compara cada dia com a meta diária de páginas (${S.metaPag}).`)}</div>`;
  renderConsistencia(mp, hoje, d0, iniAtual);
  restauraDetalhes();
}

// Consistência de uma categoria com meta semanal: últimas semanas completas (até 8) + semana corrente
function dispSem(c, mp, hoje, d0, iniAtual, nome) {
  const n = S.freq[c], sem = [];
  for (let k = 1; k <= 8; k++) { const s = addDias(iniAtual, -7 * k); if (s >= d0) sem.push({ v: vezesSem(mp, c, s, hoje), min: soma(mp, s, addDias(s, 6), c) }); }
  const ok = sem.filter((x) => x.v >= n).length;
  const st = (r, v) => `<div class="rec-st"><div class="mut rec-r">${r}</div><div class="rec-v">${v}</div><div class="mut rec-s">&nbsp;</div></div>`;
  // Semana corrente (em andamento): sempre aparece, mesmo com pouco histórico
  const curVezes = vezesSem(mp, c, iniAtual, hoje), curMin = soma(mp, iniAtual, hoje, c);
  const cor = `<div class="rec-leg mut">Esta semana (em andamento): <b>${curVezes} de ${n}</b> vez(es) · ${fmt(curMin)} min registrados</div>`;
  const rodape = sem.length
    ? `<div class="rec-leg mut">Semanas cumpridas: <b>${ok}/${sem.length}</b> · mín. ${fmt(S.metas[c])} por vez</div>
      <div class="rec-grade g2">${st("Méd. vezes/sem", sem.length ? f1(media(sem.map((x) => x.v))) : "—")}${st("Méd. minutos/sem", sem.length ? fmt(media(sem.map((x) => x.min))) : "—")}</div></div>`
    : `<div class="rec-leg mut">Histórico curto: as primeiras semanas completas entram nesta conta daqui a pouco.</div></div>`;
  return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nome}</span><span class="dchip neu">${n}× por semana</span></div>
    <div class="bar" aria-hidden="true"><i data-w="${sem.length ? Math.round((ok / sem.length) * 100) : 0}" data-bg="${COR[c]}"></i></div>
    ${cor}${rodape}`;
}

// Consistência de uma categoria em SEMANA LIVRE: minutos por semana × alvo (últimas 8 semanas completas + a corrente)
function dispLivre(c, mp, hoje, d0, iniAtual, nome) {
  const T = minLivre(c), sem = [];
  for (let k = 1; k <= 8; k++) { const s = addDias(iniAtual, -7 * k); if (s >= d0) sem.push(minSemana(mp, c, s, hoje)); }
  const ok = sem.filter((x) => x >= T).length;
  const st = (r, v) => `<div class="rec-st"><div class="mut rec-r">${r}</div><div class="rec-v">${v}</div><div class="mut rec-s">&nbsp;</div></div>`;
  const cur = minSemana(mp, c, iniAtual, hoje);
  const mS = media(sem), cvS = sem.length >= 3 && mS > 0 ? desvio(sem) / mS : null;
  const rodape = sem.length
    ? `<div class="rec-leg mut">Semanas com o alvo: <b>${ok}/${sem.length}</b> · alvo de ${fmt(T)} min na semana</div>
      <div class="rec-grade g2">${st("Méd. minutos/sem", fmt(mS))}${st("Mediana min/sem", fmt(mediana(sem)))}${st("Desv. pad. semanal", fmt(desvio(sem)))}${st("CV semanal", cvS == null ? "—" : f2(cvS))}</div></div>`
    : `<div class="rec-leg mut">Histórico curto: as primeiras semanas completas entram nesta conta daqui a pouco.</div></div>`;
  return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nome}</span><span class="dchip neu">semana livre · ${fmt(T)} min</span></div>
    <div class="bar" aria-hidden="true"><i data-w="${sem.length ? Math.round((ok / sem.length) * 100) : 0}" data-bg="${COR[c]}"></i></div>
    <div class="rec-leg mut">Esta semana (em andamento): <b>${fmt(cur)} de ${fmt(T)}</b> min (${Math.min(100, Math.round((cur / T) * 100))}%)</div>${rodape}`;
}

// Lacunas de uma categoria em SEMANA LIVRE: uma tira por semana (cheia = alvo batido) e as pausas na sequência
function lacLivre(c, mp, hoje, d0, iniL, nome) {
  const T = minLivre(c), semanas = [];
  for (let s = primeiroIni(iniL); s <= hoje; s = addDias(s, 7)) {
    if (s < d0) continue;
    const v = minSemana(mp, c, s, hoje); semanas.push({ ok: v >= T, v, atual: addDias(s, 6) >= hoje });
  }
  const fechadas = semanas.filter((x) => !x.atual || x.ok), ok = fechadas.filter((x) => x.ok).length;
  const pct = fechadas.length ? Math.round((ok / fechadas.length) * 100) : null;
  const tira = semanas.map((x) => (x.ok ? `<i data-bg="${COR[c]}"></i>` : x.atual ? `<i class="fo"></i>` : "<i></i>")).join("");
  const quebras = quebrasSeq(mp, c, d0, hoje).slice(-3).reverse();
  return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nome}</span><span class="dchip ${pct == null ? "neu" : pct >= 75 ? "up" : pct >= 50 ? "warn" : "down"}">${pct == null ? "—" : pct + "% das semanas"}</span></div>
    <div class="pips strip" aria-hidden="true">${tira}</div>
    <div class="rec-leg mut">Cada quadrado é uma semana (seg–dom; tracejado = em andamento) · ${ok} de ${fechadas.length} com ${fmt(T)} min ou mais</div>
    <div class="lac-sub mut">Pausas na sequência</div>
    ${quebras.length ? quebras.map(linhaQuebra).join("") : `<span class="mut">nenhuma no histórico</span>`}</div>`;
}

// Lacunas de uma categoria com meta semanal: uma tira por semana
function lacSem(c, mp, hoje, d0, iniL, nome) {
  const n = S.freq[c], semanas = [];
  for (let s = primeiroIni(iniL); s <= hoje; s = addDias(s, 7)) {
    if (s < d0) continue;
    const v = vezesSem(mp, c, s, hoje); semanas.push({ ok: v >= n, atual: addDias(s, 6) >= hoje });
  }
  const fechadas = semanas.filter((x) => !x.atual || x.ok), ok = fechadas.filter((x) => x.ok).length;
  const pct = fechadas.length ? Math.round((ok / fechadas.length) * 100) : null;
  const tira = semanas.map((x) => (x.ok ? `<i data-bg="${COR[c]}"></i>` : x.atual ? `<i class="fo"></i>` : "<i></i>")).join("");
  const quebras = quebrasSeq(mp, c, d0, hoje).slice(-3).reverse();
  return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nome}</span><span class="dchip ${pct == null ? "neu" : pct >= 75 ? "up" : pct >= 50 ? "warn" : "down"}">${pct == null ? "—" : pct + "% das semanas"}</span></div>
    <div class="pips strip" aria-hidden="true">${tira}</div>
    <div class="rec-leg mut">Cada quadrado é uma semana (seg–dom; tracejado = em andamento) · ${ok} de ${fechadas.length} com ${n}× ou mais (mín. ${fmt(S.metas[c])})</div>
    <div class="lac-sub mut">Pausas na sequência</div>
    ${quebras.length ? quebras.map(linhaQuebra).join("") : `<span class="mut">nenhuma no histórico</span>`}</div>`;
}

function renderConsistencia(mp, hoje, d0, iniAtual) {
  const fim = addDias(hoje, -1); // hoje ainda está incompleto: fica de fora das médias
  const nomeCat = (c) => `<i class="dot" data-bg="${COR[c]}"></i>${curto(c)}`;

  // 1) dispersão
  const ini = maxD(d0, addDias(hoje, -JAN_DISP));
  if (ini > fim) $("disp").innerHTML = `<div class="mut">Dados insuficientes: é preciso ao menos 1 dia completo registrado.</div>`;
  else {
    const linhas = PROD.map((c) => {
      if (ehLivre(c)) return dispLivre(c, mp, hoje, d0, iniAtual, nomeCat(c));
      if (ehSem(c)) return dispSem(c, mp, hoje, d0, iniAtual, nomeCat(c));
      const v = [];
      for (let d = ini; d <= fim; d = addDias(d, 1)) if (metaDia(c, d) > 0) v.push(mp[d]?.[c] || 0); // folgas ficam de fora
      const n = v.length, tot = v.reduce((s, x) => s + x, 0), ativosArr = v.filter((x) => x > 0), ativos = ativosArr.length;
      const m = ativos ? tot / ativos : 0, sd = ativos ? desvio(ativosArr) : 0, cv = m > 0 ? sd / m : null;
      const med = ativos ? mediana(ativosArr) : 0;
      const sem = [];
      for (let k = 1; k <= 8; k++) { const i0 = addDias(iniAtual, -7 * k); if (i0 >= d0) sem.push(soma(mp, i0, addDias(i0, 6), c)); }
      const mS = media(sem), cvS = sem.length >= 3 && mS > 0 ? desvio(sem) / mS : null;
      const pc = cv == null ? "neu" : cv < 0.5 ? "up" : cv <= 1 ? "warn" : "down";
      const st = (r, v, sub) => `<div class="rec-st"><div class="mut rec-r">${r}</div><div class="rec-v">${v}</div><div class="mut rec-s">${sub || "&nbsp;"}</div></div>`;
      return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nomeCat(c)}</span><span class="dchip ${pc}">${perfilCV(cv)}</span></div>
        <div class="bar" aria-hidden="true"><i data-w="${n ? Math.round((ativos / n) * 100) : 0}" data-bg="${COR[c]}"></i></div>
        <div class="rec-leg mut">Dias ativos: <b>${ativos}/${n}</b></div>
        <div class="rec-grade g2">${st("Média/dia (ativos)", ativos ? fmt(m) : "—", "")}${st("Mediana/dia (ativos)", ativos ? fmt(med) : "—", "")}${st("Desv. pad. (ativos)", ativos ? fmt(sd) : "—", "")}${st("CV diário", cv == null ? "—" : f2(cv), cvS == null ? "" : "semanal " + f2(cvS))}</div></div>`;
    }).join("");
    $("disp").innerHTML = `<div class="u-mb6 mut" >${rotulo(ini)}–${rotulo(fim)} · ${nDias(ini, fim)} dias (hoje e folgas ficam de fora)</div>
      ${linhas}
      ${calc("Ver cálculo", `<b>Média/dia (ativos)</b>, <b>Mediana</b> e <b>Desv. pad.</b> usam apenas os dias com algum registro — dias sem registro ficam de fora da conta.<br><b>Mediana/dia</b> = valor central dos dias esperados — não é puxada por dias extremos.<br><b>Desv. pad.</b> = desvio padrão populacional dos minutos diários nos dias esperados.<br><b>CV</b> = desvio padrão ÷ média (quanto menor, mais regular). Diário: nos ${JAN_DISP} dias acima. Semanal: totais das últimas semanas completas (seg–dom, até 8), com no mínimo 3.<br><b>Perfil</b> (pelo CV diário): &lt; 0,5 constante · 0,5 a 1 irregular · &gt; 1 picos concentrados. Os limites são uma convenção prática, não um teste estatístico.<br>Metas semanais (N vezes por semana): mostram as últimas semanas completas (até 8), com quantas cumpriram a meta, a média de vezes e de minutos por semana.<br>Tarefas não entram: o Notion guarda só a última conclusão de cada tarefa, sem histórico.`)}`;
  }

  // 2) lacunas e quebras de sequência
  const iniL = maxD(d0, addDias(hoje, -(JAN_LAC - 1)));
  if (iniL > fim) $("lac").innerHTML = `<div class="mut">Dados insuficientes.</div>`;
  else $("lac").innerHTML = `<div class="u-mb6 mut" >Lacunas: ${rotulo(iniL)}–${rotulo(fim)} · quebras: todo o histórico carregado</div>
    <div class="leg hist-leg"><span><i class="dot pr"></i>Com registro</span><span><i class="dot vz"></i>Sem registro</span><span><i class="dot fo"></i>Folga</span></div>` + PROD.map((c) => {
    if (ehLivre(c)) return lacLivre(c, mp, hoje, d0, iniL, nomeCat(c));
    if (ehSem(c)) return lacSem(c, mp, hoje, d0, iniL, nomeCat(c));
    let run = 0, ini0 = null, ult = null, vazios = 0, esperados = 0; const gaps = [], dias = [];
    for (let d = iniL; d <= fim; d = addDias(d, 1)) {
      if (metaDia(c, d) === 0) { dias.push("f"); continue; }
      esperados++;
      if ((mp[d]?.[c] || 0) === 0) { if (!run) ini0 = d; run++; ult = d; vazios++; dias.push("v"); }
      else { if (run >= 2) gaps.push({ ini: ini0, fim: ult, n: run }); run = 0; dias.push("x"); }
    }
    const atual = run > 0 ? { ini: ini0, n: run } : null;
    if (run >= 2) gaps.push({ ini: ini0, fim: ult, n: run });
    gaps.sort((a, b) => b.n - a.n || b.fim.localeCompare(a.fim));
    const quebras = quebrasSeq(mp, c, d0, hoje).slice(-3).reverse();
    const pct = esperados ? Math.round((vazios / esperados) * 100) : 0;
    const tira = dias.map((x) => (x === "x" ? `<i data-bg="${COR[c]}"></i>` : x === "f" ? `<i class="fo"></i>` : "<i></i>")).join("");
    return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${nomeCat(c)}</span><span class="dchip ${pct >= 50 ? "down" : pct >= 25 ? "warn" : "up"}">${pct}% sem registro</span></div>
      <div class="pips strip" aria-hidden="true">${tira}</div>
      <div class="rec-leg mut">${vazios} de ${esperados} dias esperados sem registro</div>
      ${atual ? `<div class="lac-now"><span class="dchip down">Agora: ${plural1(atual.n)} seguido${atual.n === 1 ? "" : "s"} sem registro</span></div>` : ""}
      <div class="lac-sub mut">Maiores lacunas (2+ dias)</div>
      <div class="gchips">${gaps.length ? gaps.slice(0, 3).map((g) => `<span class="gchip" role="button" tabindex="0" data-gap="${esc(`${rotulo(g.ini)}–${rotulo(g.fim)}: ${g.n} dia(s) consecutivo(s) sem registro na categoria.`)}" data-goto="${g.ini}" title="Detalhes e atalho para abrir este dia">${rotulo(g.ini)}–${rotulo(g.fim)} <b>${g.n} d</b></span>`).join("") : `<span class="mut">nenhuma</span>`}<div class="det gap-det" aria-live="polite" hidden></div></div>
      <div class="lac-sub mut">Pausas na sequência</div>
      ${quebras.length ? quebras.map(linhaQuebra).join("") : `<span class="mut">nenhuma no histórico</span>`}</div>`;
  }).join("") + calc("Ver cálculo", `${S.tol ? `Uma pausa só é contada depois de usar as ${S.tol} falta(s) tolerada(s) da semana.` : "Sem tolerância configurada."}<br><b>Lacuna</b> = dias esperados (meta &gt; 0) consecutivos sem nenhum minuto na categoria; folgas não contam nem interrompem. Só aparecem lacunas de 2 dias ou mais.<br><b>Pausa na sequência</b> = mesma regra da sequência atual: um dia abaixo da meta zera a sequência quando a tolerância semanal (${S.tol} por semana) já foi usada. Hoje nunca quebra, porque ainda dá tempo de bater a meta.<br>Metas semanais (N vezes por semana): a tira tem um quadrado por semana, e a sequência conta semanas seguidas cumpridas; a semana em andamento não quebra a sequência.`);

  // 3) Tela
  const iniT = maxD(d0, addDias(hoje, -(JAN_TELA - 1))), lim = S.metas["Tela"] || 1;
  if (iniT > fim) $("telaAn").innerHTML = `<div class="mut">Dados insuficientes.</div>`;
  else {
    const cnt = Array(7).fill(0), ac = Array(7).fill(0), sm = Array(7).fill(0), xs = [], ys = [], x1 = [], y1 = [];
    let acima = [], dentro = [];
    for (let d = iniT; d <= fim; d = addDias(d, 1)) {
      const w = dsem(d), tv = mp[d]?.["Tela"] || 0, pr = totalDia(mp, d);
      cnt[w]++; sm[w] += tv; if (tv > lim) ac[w]++;
      if (tv > 0 || pr > 0) { xs.push(tv); ys.push(pr); (tv > lim ? acima : dentro).push(pr); }
      const d1 = addDias(d, 1);
      if (d1 <= fim && (tv > 0 || pr > 0) && (mp[d1]?.["Tela"] || totalDia(mp, d1))) { x1.push(tv); y1.push(totalDia(mp, d1)); }
    }
    const totAc = ac.reduce((s, x) => s + x, 0), totD = cnt.reduce((s, x) => s + x, 0);
    const pior = ac.reduce((m, x, w) => ((cnt[w] ? x / cnt[w] : 0) > (cnt[m] ? ac[m] / cnt[m] : 0) ? w : m), 0);
    const medW = sm.map((x, w) => (cnt[w] ? x / cnt[w] : 0)), escala = Math.max(lim, ...medW, 1), limPct = Math.round((lim / escala) * 100);
    const tab = cnt.map((n, w) => { const m = medW[w];
      return `<div class="tela-lin"><span class="tela-d">${NOMES_SEM[w]}</span><div class="bar tela-b" aria-hidden="true"><i data-w="${m ? Math.max(2, Math.round((m / escala) * 100)) : 0}" data-bg="${m > lim ? "var(--bad)" : COR["Tela"]}"></i><span class="lim-mk" data-w="${limPct}"></span></div><span class="cmp-v">${n ? fmt(m) : "—"}</span><span class="tela-ac ${ac[w] ? "down" : "mut"}" title="Dias acima do limite">${ac[w]}/${n}</span></div>`; }).join("");
    const r0 = xs.length >= MIN_CORR ? pearson(xs, ys) : null, r1 = x1.length >= MIN_CORR ? pearson(x1, y1) : null;
    const linhaR = (rot, r, n) => {
      if (r == null) return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${rot}</span><span class="mut">${n < MIN_CORR ? "amostra insuficiente" : "sem variação suficiente"}</span></div>${n < MIN_CORR ? `<div class="bar" aria-hidden="true"><i data-w="${Math.round((n / MIN_CORR) * 100)}" data-bg="var(--mute)"></i></div><div class="rec-leg mut">${n} de ${MIN_CORR} dias necessários</div>` : ""}</div>`;
      const w = Math.max(2, Math.round(Math.abs(r) * 100)), neg = r < 0, bar = `<i data-w="${w}" data-bg="${neg ? "var(--bad)" : "var(--ok)"}"></i>`;
      return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">${rot}</span><b class="cmp-v">r = ${f2(r)}</b></div><div class="cmp-lin"><div class="div" aria-hidden="true"><span class="neg">${neg ? bar : ""}</span><span class="pos">${neg ? "" : bar}</span></div></div><div class="rec-leg mut">${forcaR(r)} · ${n} dias${n <= MIN_CORR ? " (no limite mínimo — leia com cautela)" : ""}</div></div>`;
    };
    const mxP = Math.max(1, acima.length ? media(acima) : 0, dentro.length ? media(dentro) : 0);
    // Linhas no mesmo padrão das médias por dia da semana (não quebram no celular)
    const barP = (rot, arr, cor) => `<div class="tela-lin"><span class="tela-d wide">${rot}</span><div class="bar tela-b" aria-hidden="true"><i data-w="${arr.length ? Math.max(2, Math.round((media(arr) / mxP) * 100)) : 0}" data-bg="${cor}"></i></div><span class="cmp-v">${arr.length ? fmt(media(arr)) : "—"} <span class="mut">${arr.length} d</span></span></div>`;
    $("telaAn").innerHTML = `<div class="u-mb6 mut" >${rotulo(iniT)}–${rotulo(fim)} · limite de ${fmt(lim)} por dia</div>
      <div class="tela-leg mut">Média por dia da semana</div>${tab}
      <div class="u-mt6 mut" >${totAc ? `${totAc} de ${totD} dias acima do limite (${Math.round((totAc / totD) * 100)}%). Dia mais crítico: <b>${NOMES_SEM[pior]}</b>.` : "Nenhum dia acima do limite no período."}</div>
      <div class="sub">Relação com o tempo produtivo</div>
      ${linhaR("Mesmo dia", r0, xs.length)}${linhaR("Dia seguinte", r1, x1.length)}
      <div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome">Produtivo médio por dia</span></div>${barP("Acima do limite", acima, "var(--bad)")}${barP("Dentro do limite", dentro, "var(--ok)")}</div>
      ${calc("Ver cálculo", `Na lista por dia da semana, a linha marca o limite e n/n = dias acima do limite.<br><b>Estouro</b> = dia com Tela acima do limite diário. <b>Média</b> = minutos de Tela ÷ dias da semana no período (dia sem registro conta como zero).<br><b>r</b> = correlação de Pearson entre os minutos de Tela e o total produtivo (Estudo + Leitura + Atividade), só em dias com algum registro. "Dia seguinte" compara a Tela de um dia com o produtivo do dia depois. Só é calculado com ${MIN_CORR}+ dias. Escala: |r| &lt; 0,2 nenhuma · &lt; 0,4 fraca · &lt; 0,6 moderada · demais forte.<br>Correlação mostra associação, não causa: um dia cheio de compromissos pode reduzir as duas coisas ao mesmo tempo.`)}`;
  }
}


// Detalhe inline das lacunas: clique/toque/teclado nos chips (texto em data-gap)
function detalheLacuna(e) {
  const btn = e.target.closest && e.target.closest(".gchip[data-gap]");
  if (!btn) return;
  if (e.type === "keydown") {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
  }
  const det = btn.parentElement.querySelector(".gap-det");
  if (!det) return;
  det.textContent = btn.dataset.gap;
  det.hidden = false;
  if (btn.dataset.goto) { // leva ao formulário já com a data da lacuna preenchida
    const ir = document.createElement("button");
    ir.type = "button"; ir.className = "sec peq"; ir.textContent = "→ Abrir este dia no formulário";
    ir.addEventListener("click", () => {
      const inp = $("f-data");
      if (inp) inp.value = btn.dataset.goto;
      irAba("hoje");
      aviso(`Dia ${btn.dataset.goto.split("-").reverse().join("/")} aberto no formulário de registro.`);
    });
    det.appendChild(ir);
  }
}
document.addEventListener("click", detalheLacuna);
document.addEventListener("keydown", detalheLacuna);
