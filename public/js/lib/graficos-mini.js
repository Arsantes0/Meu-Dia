// Componentes gráficos mínimos do app: sparkline compartilhada e KPI de linha.
// Sem dependências externas; qualquer página pode importar. As cores seguem os tokens
// de área (--area-cor definido pela classe da área, ex.: .area-tempo), com fallback padrão.

const NS = "http://www.w3.org/2000/svg";
const svgEl = (t) => document.createElementNS(NS, t);

/** Sparkline (linha de tendência compacta) para séries de 7–14 pontos. */
export function sparkline(valores, opts = {}) {
  const largura = 100, altura = opts.altura || 30;
  const vals = (Array.isArray(valores) ? valores : []).map(Number).filter((v) => !Number.isNaN(v));
  const svg = svgEl("svg");
  svg.setAttribute("class", "spark" + (opts.classe ? " " + opts.classe : ""));
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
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
export function kpiLinha({ classeArea, rotulo, valor, unidade, sub, pct, trend }) {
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

  if (trend && trend.length >= 2) box.append(sparkline(trend));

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
