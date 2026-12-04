// Exporta gráficos SVG da página como um .zip (SVG + PNG). Sem bibliotecas: ZIP "store" (sem compressão) escrito à mão.
// A CSP só permite img-src 'self' data:, então o SVG vira PNG via data: URL (não blob:).

const PROPS = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "fill-opacity", "paint-order", "font-family", "font-size", "font-weight", "text-anchor"];

// CRC32
const TAB = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = TAB[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export function criarZip(arquivos) { // arquivos: [{ nome, dados: Uint8Array }]
  const enc = new TextEncoder(), partes = [], central = []; let off = 0;
  const d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), data = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const { nome, dados } of arquivos) {
    const n = enc.encode(nome), crc = crc32(dados), tam = dados.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, hora, true); lh.setUint16(12, data, true); lh.setUint32(14, crc, true); lh.setUint32(18, tam, true); lh.setUint32(22, tam, true); lh.setUint16(26, n.length, true); lh.setUint16(28, 0, true);
    partes.push(new Uint8Array(lh.buffer), n, dados);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, hora, true); ch.setUint16(14, data, true); ch.setUint32(16, crc, true); ch.setUint32(20, tam, true); ch.setUint32(24, tam, true); ch.setUint16(28, n.length, true);
    ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), n);
    off += 30 + n.length + tam;
  }
  const tamCentral = central.reduce((s, x) => s + x.length, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tamCentral, true); fim.setUint32(16, off, true);
  return new Blob([...partes, ...central, new Uint8Array(fim.buffer)], { type: "application/zip" });
}

// Clona o SVG copiando os estilos calculados (resolve var(--x) e classes CSS, que não existem fora da página)
function svgAutonomo(svg) {
  const clone = svg.cloneNode(true), o = [svg, ...svg.querySelectorAll("*")], c = [clone, ...clone.querySelectorAll("*")];
  o.forEach((el, i) => {
    const cs = getComputedStyle(el), alvo = c[i];
    alvo.removeAttribute("class"); alvo.removeAttribute("tabindex"); alvo.removeAttribute("role");
    for (const a of [...alvo.attributes]) if (/^(aria-|data-)/.test(a.name)) alvo.removeAttribute(a.name);
    if (el !== svg && !/^(rect|text|line|circle|path|g)$/i.test(el.tagName)) return;
    if (el === svg) return;
    const st = PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";");
    alvo.removeAttribute("fill"); alvo.removeAttribute("stroke"); alvo.removeAttribute("stroke-width");
    alvo.setAttribute("style", st);
  });
  clone.querySelectorAll("rect[width='0'],title").forEach((x) => { if (x.tagName === "title") x.remove(); });
  const vb = svg.viewBox.baseVal, esc = 3;
  const w = vb.width, h = vb.height;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", w * esc); clone.setAttribute("height", h * esc);
  const bg = getComputedStyle(document.body).backgroundColor;
  const fundo = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  fundo.setAttribute("x", vb.x); fundo.setAttribute("y", vb.y); fundo.setAttribute("width", w); fundo.setAttribute("height", h); fundo.setAttribute("style", `fill:${bg}`);
  clone.insertBefore(fundo, clone.firstChild);
  return { xml: new XMLSerializer().serializeToString(clone), w: w * esc, h: h * esc };
}

function paraPng({ xml, w, h }) {
  return new Promise((ok, err) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      cv.toBlob((b) => (b ? b.arrayBuffer().then((x) => ok(new Uint8Array(x))) : err(new Error("png"))), "image/png");
    };
    img.onerror = () => err(new Error("Não foi possível converter o gráfico em PNG."));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  });
}

// graficos: [{ nome: "ultimos-14-dias", svg: <elemento svg> }]
export async function exportarGraficosZip(graficos, nomeZip) {
  const enc = new TextEncoder(), arqs = [];
  for (const g of graficos) {
    const s = svgAutonomo(g.svg);
    arqs.push({ nome: `${g.nome}.svg`, dados: enc.encode(`<?xml version="1.0" encoding="UTF-8"?>\n${s.xml}`) });
    try { arqs.push({ nome: `${g.nome}.png`, dados: await paraPng(s) }); } catch {}
  }
  if (!arqs.length) throw new Error("Nenhum gráfico para exportar.");
  const blob = criarZip(arqs), url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = nomeZip; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return arqs.length;
}
