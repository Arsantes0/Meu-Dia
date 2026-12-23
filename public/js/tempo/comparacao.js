// Comparação de dois períodos (semana × semana, mês × mês): barras pareadas, metas batidas, composição e saldos.
import { COR, PROD } from "./config.js";
import { soma } from "./dados.js";
import { addDias, dsem, maxD, nDias, rotulo } from "./datas.js";
import { S } from "./estado.js";
import { fmt } from "./formato.js";
import { ehLivre, ehSem, ehSemanal, minLivre, progressoLivre, saldoCat, saldoTela, taxa } from "./metas.js";
import { calc, curto } from "./ui.js";

// segunda-feira da semana que contém d (a semana livre em andamento começa nela)
const primeiroSemana = (d) => addDias(d, -dsem(d));
function composicao(mp, a, b) {
  const v = PROD.map((c) => soma(mp, a, b, c)), t = v.reduce((s, x) => s + x, 0);
  const cab = `<div class="u-mt6 row" ><span class="mut">${rotulo(a)}–${rotulo(b)}</span></div>`;
  if (!t) return cab + `<div class="comp"></div><div class="mut">Sem minutos no período.</div>`;
  const pct = v.map((x) => Math.round((x / t) * 100));
  return cab + `<div class="comp" role="img" aria-label="${PROD.map((c, i) => `${c} ${pct[i]}%`).join(", ")}">${PROD.map((c, i) => v[i] ? `<i data-flex="${v[i]}" data-bg="${COR[c]}" title="${c}: ${v[i]} min (${pct[i]}%)"></i>` : "").join("")}</div>
    <div class="leg">${PROD.map((c, i) => `<span class="mut"><i class="dot" data-bg="${COR[c]}"></i>${curto(c)} ${pct[i]}%</span>`).join("")}</div>`;
}

// ---- comparação visual: barras pareadas (atual cheia × anterior clara), chips de variação e "pips" de dias com meta ----
export function chipVar(a, na, b, nb, inv, unidade, total) {
  // total = true: compara os TOTAIS (% e diferença do total); padrão: compara a média por dia (% da média; diferença total só quando os períodos têm o mesmo tamanho)
  // Média por dia com períodos de tamanhos diferentes: a diferença mostrada também é por dia (assim % e valor concordam)
  const porDia = !total && na !== nb;
  const d = porDia ? Math.round(a / na - b / nb) : a - b;
  if (!a && !b) return `<span class="dchip neu">—</span>`;
  const p = b ? Math.round(total ? (a / b - 1) * 100 : ((a / na) / (b / nb) - 1) * 100) : null;
  const ref = p !== null ? p : d;
  const cls = ref === 0 ? "neu" : (inv ? ref < 0 : ref > 0) ? "up" : "down";
  const seta = ref === 0 ? "＝" : ref > 0 ? "▲" : "▼";
  const txt = p !== null ? `${p > 0 ? "+" : ""}${p}%` : "novo";
  return `<span class="dchip ${cls}" title="${total ? "Variação do total" : "Variação da média por dia"}">${seta} ${txt}</span><span class="dabs">${d === 0 ? "igual" : (d > 0 ? "+" : "−") + fmt(Math.abs(d)) + (porDia ? "/dia" : "")}</span>`;
}
// Rótulo do período em cada linha (Atual × Antes): sem ele, no celular o valor ficava solto acima da barra e não dava para saber a qual semana/mês pertencia.
const per = (prev) => `<span class="cmp-p">${prev ? "Antes" : "Atual"}</span>`;
function linhaBarra(v, max, cor, prev) {
  const w = v ? Math.max(2, Math.round((v / max) * 100)) : 0;
  return `<div class="cmp-lin${prev ? " prev" : ""}">${per(prev)}<div class="bar cmp-b" aria-hidden="true"><i data-w="${w}" data-bg="${cor}"></i></div><span class="cmp-v">${v ? fmt(v) : "0"}</span></div>`;
}
function blocoBarra(nome, cor, a, b, nA, nB, max, inv, semBase) {
  return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${cor}"></i>${nome}</span><span class="dtopo">${semBase ? `<span class="dchip neu">—</span>` : chipVar(a, nA, b, nB, inv)}</span></div>
    ${linhaBarra(a, max, cor, false)}${linhaBarra(b, max, cor, true)}</div>`;
}
function linhaPips(t, c, prev) {
  if (t.livre && t.n) {
    const w = Math.max(t.feito ? 2 : 0, Math.min(100, Math.round(((t.feito || 0) / (t.alvo || 1)) * 100)));
    return `<div class="cmp-lin${prev ? " prev" : ""}">${per(prev)}<div class="bar cmp-b" aria-hidden="true"><i data-w="${w}" data-bg="${COR[c]}"></i></div><span class="cmp-v">${fmt(t.feito)}/${fmt(t.alvo)} <span class="mut">${t.n > 1 ? `· ${t.ok}/${t.n} semanas` : t.ok ? "· meta batida" : `· ${t.pct}%`}${t.andamento ? " · em andamento" : ""}</span></span></div>`;
  }
  if (!t.n) return `<div class="cmp-lin${prev ? " prev" : ""}">${per(prev)}<div class="pips pips-vazio" aria-hidden="true"></div><span class="cmp-v mut">sem meta</span></div>`;
  const pips = Array.from({ length: t.n }, (_, i) => (i < t.ok ? `<i data-bg="${COR[c]}"></i>` : "<i></i>")).join("");
  return `<div class="cmp-lin${prev ? " prev" : ""}">${per(prev)}<div class="pips" aria-hidden="true">${pips}</div><span class="cmp-v">${t.pct}% <span class="mut">${t.ok}/${t.n}${t.sem ? " vezes" : ""}${t.andamento ? " · em andamento" : ""}</span></span></div>`;
}

function linhaSaldo(x, max, prev) {
  if (!x.dias) return `<div class="cmp-lin${prev ? " prev" : ""}">${per(prev)}<div class="div"><span class="mut">—</span></div><span class="cmp-v mut">—</span></div>`;
  const w = x.saldo ? Math.max(3, Math.round((Math.abs(x.saldo) / max) * 100)) : 0, ok = x.saldo >= 0;
  const barra = `<i data-w="${w}" data-bg="${ok ? "var(--ok)" : "var(--bad)"}"></i>`;
  return `<div class="cmp-lin${prev ? " prev" : ""}">${per(prev)}<div class="div" aria-hidden="true"><span class="neg">${ok ? "" : barra}</span><span class="pos">${ok ? barra : ""}</span></div><span class="cmp-v ${ok ? "up" : "down"}">${ok ? "+" : "−"}${fmt(Math.abs(x.saldo))}</span></div>`;
}

export function tabelaComp(mp, a0, a1, b0, b1, d0, hoje) {
  const nA = nDias(a0, a1), nB = nDias(b0, b1);
  const vA = PROD.map((c) => soma(mp, a0, a1, c)), vB = PROD.map((c) => soma(mp, b0, b1, c));
  const totA = vA.reduce((s, x) => s + x, 0), totB = vB.reduce((s, x) => s + x, 0);
  const mA = Math.round(totA / nA), mB = Math.round(totB / nB);
  const max = Math.max(1, ...vA, ...vB);
  const tA = soma(mp, a0, a1, "Tela"), tB = soma(mp, b0, b1, "Tela");
  const sA = saldoTela(mp, a0, a1, d0, hoje), sB = saldoTela(mp, b0, b1, d0, hoje);
  const rA = `${rotulo(a0)}–${rotulo(a1)}`, rB = `${rotulo(b0)}–${rotulo(b1)}`;
  const tile = (nome, x, y, chip, nota) => `<div class="tile"><div class="mut">${nome}</div><div class="tile-v">${fmt(x)}</div><div class="tile-d">${chip}</div><div class="mut tile-ant">antes: ${fmt(y)}${nota ? ` · ${nota}` : ""}</div></div>`;
  // Categoria semanal com o período em andamento (inclui hoje): mostra as vezes já cumpridas até agora
  const parcialMeta = (c) => {
    if (!ehSem(c) || !hoje || hoje < a0 || hoje > a1) return "";
    let t = 0;
    for (let d = a0; d <= hoje; d = addDias(d, 1)) if ((mp[d]?.[c] || 0) >= S.metas[c]) t++;
    return `<div class="mut">Em andamento neste período: <b>${t}</b> vez(es) cumprida(s) até agora · meta de ${S.freq[c]}× por semana.</div>`;
  };
  const taxas = PROD.map((c) => {
    let a = taxa(mp, c, a0, a1, d0, hoje);
    const b = taxa(mp, c, b0, b1, d0, hoje);
    // Período em andamento de categoria semanal: mostra o progresso até agora nos quadradinhos
    if (!a.n && ehLivre(c) && hoje && hoje >= a0 && hoje <= a1) a = progressoLivre(mp, c, primeiroSemana(hoje), hoje);
    else if (!a.n && ehSem(c) && hoje && hoje >= a0 && hoje <= a1) {
      let v = 0;
      for (let d = a0; d <= hoje; d = addDias(d, 1)) if ((mp[d]?.[c] || 0) >= S.metas[c]) v++;
      const prev = nDias(a0, a1) <= 7 ? S.freq[c] : Math.max(1, Math.round(S.freq[c] * nDias(a0, a1) / 7));
      a = { ok: Math.min(v, prev), n: prev, pct: Math.round((Math.min(v, prev) / prev) * 100), sem: true, andamento: true };
    }
    // variação em p.p. também com o período em andamento (compara o progresso até agora com o período anterior)
    const and = a.andamento ? ` <span class="mut">· em andamento</span>` : "";
    const chip = a.n && b.n ? (a.pct === b.pct ? `<span class="dchip neu">＝ igual</span>${and}` : `<span class="dchip ${a.pct > b.pct ? "up" : "down"}">${a.pct > b.pct ? "▲ +" : "▼ "}${a.pct - b.pct} p.p.</span>${and}`) : a.andamento ? `<span class="dchip neu">em andamento</span>` : `<span class="dchip neu">—</span>`;
    return `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</span><span class="dtopo">${chip}</span></div>${linhaPips(a, c, false)}${linhaPips(b, c, true)}${parcialMeta(c)}</div>`;
  }).join("");
  
  const cab = `<th>${rA}</th><th>${rB}</th>`;
  return `<div class="cmp-leg"><span><i class="sw"></i>${rA}</span><span><i class="sw prev"></i>${rB}</span></div>
    <div class="tiles">${tile("Total produtivo", totA, totB, chipVar(totA, nA, totB, nB, false, undefined, true), nA !== nB ? `${nA} × ${nB} dias` : "")}${tile("Média/dia", mA, mB, chipVar(mA, 1, mB, 1))}</div>
    ${PROD.map((c, i) => blocoBarra(c, COR[c], vA[i], vB[i], nA, nB, max)).join("")}
    ${blocoBarra("Tela <span class=\"mut\">(fora do total)</span>", COR["Tela"], tA, tB, sA.dias || 1, sB.dias || 1, Math.max(1, tA, tB), true, !sA.dias || !sB.dias)}
    ${sA.falta || sB.falta ? `<div class="mut">Tela sem lançamento: ${sA.falta} dia(s) no período atual e ${sB.falta} no anterior (fora da média).</div>` : ""}
    <div class="sub">Metas batidas${PROD.some(ehSemanal) ? " (dias · nas semanais, vezes na semana ou total livre)" : ""}</div>${taxas}
    <div class="sub">Composição do tempo produtivo</div>${composicao(mp, a0, a1)}${composicao(mp, b0, b1)}
    <div class="sub">Saldo por categoria</div>
    <div class="cmp-leg"><span class="down">◀ falta / acima do limite</span><span class="up">sobra / abaixo do limite ▶</span></div>
    ${(() => {
      const L = PROD.map((c) => ({ c, x: saldoCat(mp, c, a0, a1, d0), y: saldoCat(mp, c, b0, b1, d0), nome: c, falta: "abaixo" }))
        .concat([{ c: "Tela", x: sA, y: sB, nome: "Tela", falta: "acima" }]);
      const mx = Math.max(1, ...L.flatMap((l) => [Math.abs(l.x.saldo), Math.abs(l.y.saldo)]));
      return L.map((l) => `<div class="cmp-cat"><div class="cmp-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[l.c]}"></i>${l.nome}</span>${l.x.dias ? (l.x.livre ? `<span class="dabs">semana livre: alvo ${fmt(minLivre(l.c))}</span>` : l.x.sem ? `<span class="dabs">meta semanal: ${S.freq[l.c]}× de ${fmt(S.metas[l.c])}</span>` : `<span class="dabs">${l.x[l.falta === "abaixo" ? "abaixo" : "acima"]} dia(s) ${l.falta} ${l.falta === "abaixo" ? "da meta" : "do limite"}</span>`) : ""}</div>
        ${linhaSaldo(l.x, mx, false)}${linhaSaldo(l.y, mx, true)}</div>`).join("");
    })()}
    <div class="u-mt6">${calc("Como é calculado", `Estudo, Leitura e Atividade: feito − meta dos dias do período (+ = acima da meta, − = falta). Tela: limite − uso (+ = abaixo do limite). "Dias abaixo" conta os dias abaixo da meta; em Tela, os dias acima do limite. Folgas ficam de fora. Nas categorias produtivas, dia sem registro conta como zero; na Tela, só entram os dias registrados.${(nA < 7 || nB < 7) ? " Atenção: períodos com menos de 7 dias tornam as variações percentuais instáveis — considere também os valores absolutos." : ""}${PROD.some(ehSem) ? " Em metas semanais (N× por semana ou semana livre), a meta do período é o total semanal proporcional aos dias do período; o progresso aparece em Metas batidas." : ""}`)}</div>`;
}
