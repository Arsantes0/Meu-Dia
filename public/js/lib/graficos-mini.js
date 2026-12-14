// Componentes gráficos mínimos do app: sparkline compartilhada e KPI de linha.
// Sem dependências externas; qualquer página pode importar. As cores seguem os tokens
// de área (--area-cor definido pela classe da área, ex.: .area-tempo), com fallback padrão.

const NS = "http://www.w3.org/2000/svg";
const svgEl = (t) => document.createElementNS(NS, t);

/** Sparkline (linha de tendência compacta) para séries de 7–14 pontos.
 *  opts.label/desc: quando informados, o SVG assume role="img" e ganha título/descrição
 *  acessíveis (para leitores de tela); sem eles permanece decorativo (aria-hidden). */
function sparkline(valores, opts = {}) {
  const largura = 100, altura = opts.altura || 30;
  const vals = (Array.isArray(valores) ? valores : []).map(Number).filter((v) => !Number.isNaN(v));
  const svg = svgEl("svg");
  svg.setAttribute("class", "spark" + (opts.classe ? " " + opts.classe : ""));
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.setAttribute("preserveAspectRatio", "none");
  if (opts.label) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", opts.label);
    const titulo = svgEl("title");
    titulo.textContent = opts.label;
    svg.append(titulo);
    const descricao = svgEl("desc");
    descricao.textContent = opts.desc || opts.label;
    svg.append(descricao);
  } else {
    svg.setAttribute("aria-hidden", "true");
  }
  if (vals.length < 2) return svg; // sem dados: nada a desenhar
  const max = Math.max(...vals, 1);
  const passo = largura / (vals.length - 1);
  const pontos = vals.map((v, i) => {
    const x = i * passo;
    const y = altura - 2 - (Math.min(v, max) / max) * (altura - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const poly = svgEl("polyline");
  poly.setAttribute("points", pontos.join(" "));
  poly.setAttribute("fill", "none");
  poly.setAttribute("vector-effect", "non-scaling-stroke");
  poly.setAttribute("stroke-width", "2");
  poly.setAttribute("stroke-linecap", "round");
  poly.setAttribute("stroke-linejoin", "round");
  poly.style.stroke = opts.cor || "var(--area-cor,var(--accent))";
  svg.append(poly);
  const [ux, uy] = pontos[pontos.length - 1].split(",");
  const fim = svgEl("circle");
  fim.setAttribute("cx", ux); fim.setAttribute("cy", uy); fim.setAttribute("r", "2.2");
  fim.style.fill = opts.cor || "var(--area-cor,var(--accent))";
  svg.append(fim);
  return svg;
}

/** KPI de linha: rótulo, valor grande, sparkline opcional, barra de meta opcional e subtítulo. */
export function kpiLinha({ classeArea, rotulo, valor, unidade, sub, pct, trend, trendOpts }) {
  const box = document.createElement("div");
  box.className = "metrica" + (classeArea ? " " + classeArea : "");

  const rot = document.createElement("div");
  rot.className = "rotulo";
  rot.textContent = rotulo;
  box.append(rot);

  const val = document.createElement("div");
  val.className = "valor";
  val.textContent = valor;
  if (unidade) {
    const u = document.createElement("span");
    u.className = "unidade";
    u.textContent = " " + unidade;
    val.append(u);
  }
  box.append(val);

  if (trend && trend.length >= 2) box.append(sparkline(trend, trendOpts));

  if (pct !== null && pct !== undefined) {
    const p = Math.min(100, Math.max(0, Math.round(pct)));
    const barra = document.createElement("div");
    barra.className = "barra-fina";
    barra.setAttribute("aria-hidden", "true");
    const i = document.createElement("i");
    i.setAttribute("data-w", String(p)); // comprimento aplicado pelo comum.js (CSP-friendly)
    barra.append(i);
    box.append(barra);
  }

  if (sub) {
    const s = document.createElement("div");
    s.className = "sub mut";
    s.textContent = sub;
    box.append(s);
  }
  return box;
}

/** Gráfico de barras vertical simples (colunas com valor e rótulo curto).
 *  dados: [{ rotulo, valor }] · opts: { W, H, padTop, cor, meta, rotuloMeta,
 *  formatar(v), ariaLabel }. Retorna string SVG pronta para inserir na página. */
export function graficoBarras(dados, opts = {}) {
  const W = opts.W || 46, H = opts.H || 150, padTop = opts.padTop || 18;
  const BASE = H + 20, larguraTotal = W * dados.length;
  const max = Math.max(...dados.map((d) => d.valor || 0), 1);
  const cor = opts.cor || "var(--accent)";
  const fmtv = opts.formatar || ((v) => v);
  const yM = opts.meta > 0 && opts.meta <= max * 1.4 ? padTop + H - (opts.meta / max) * H : null;
  let svg = `<svg class="grafico-barras" viewBox="0 0 ${larguraTotal} ${BASE + 18}" role="group" aria-label="${opts.ariaLabel || 'Gráfico de barras'}">`;
  if (yM !== null) {
    svg += `<line x1="0" x2="${larguraTotal}" y1="${yM}" y2="${yM}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>`;
    svg += `<text x="2" y="${yM - 3}" font-size="9" fill="var(--mute)">${opts.rotuloMeta || ''}</text>`;
  }
  dados.forEach((d, i) => {
    const x = i * W, hh = ((d.valor || 0) / max) * H, y = padTop + H - hh;
    svg += `<rect x="${x + 6}" y="${y}" width="${W - 12}" height="${hh}" fill="${cor}" rx="3"></rect>`;
    if ((d.valor || 0) > 0) svg += `<text x="${x + W / 2}" y="${y - 4}" font-size="9" text-anchor="middle" fill="var(--ink)">${fmtv(d.valor)}</text>`;
    svg += `<text x="${x + W / 2}" y="${BASE + 12}" font-size="8" text-anchor="middle" fill="var(--mute)">${d.rotulo}</text>`;
  });
  svg += '</svg>';
  return svg;
}
