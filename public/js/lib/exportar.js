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

// Normaliza qualquer cor CSS (var(--x), color-mix, etc.) para um valor que o SVG-como-imagem entende
function cor(v) {
  const t = document.createElement("i"); t.style.color = v; document.body.appendChild(t);
  const c = getComputedStyle(t).color; t.remove();
  const cv = document.createElement("canvas").getContext("2d"); cv.fillStyle = "#000"; cv.fillStyle = c;
  return cv.fillStyle;
}
const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Clona o SVG copiando os estilos calculados (resolve var(--x) e classes CSS, que não existem fora da página)
function miolo(svg) {
  const clone = svg.cloneNode(true), o = [svg, ...svg.querySelectorAll("*")], c = [clone, ...clone.querySelectorAll("*")];
  o.forEach((el, i) => {
    const alvo = c[i];
    if (el === svg) return;
    if (el.tagName === "title") { alvo.remove(); return; }
    const cs = getComputedStyle(el);
    alvo.removeAttribute("class"); alvo.removeAttribute("tabindex"); alvo.removeAttribute("role");
    for (const a of [...alvo.attributes]) if (/^(aria-|data-)/.test(a.name)) alvo.removeAttribute(a.name);
    if (!/^(rect|text|line|circle|path|g)$/i.test(el.tagName)) return;
    alvo.removeAttribute("fill"); alvo.removeAttribute("stroke"); alvo.removeAttribute("stroke-width");
    alvo.setAttribute("style", PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";"));
  });
  const vb = svg.viewBox.baseVal;
  return { corpo: new XMLSerializer().serializeToString(clone), vw: vb.width, vh: vb.height, vx: vb.x, vy: vb.y };
}

// Monta o SVG final: título, unidade, gráfico, legenda e nota
function montar(svg, meta) {
  const { corpo, vw, vh, vx, vy } = miolo(svg), W = 600, P = 16, ESC = 2;
  const tinta = cor("var(--ink)"), mute = cor("var(--mute)"), fundo = getComputedStyle(document.body).backgroundColor;
  const larg = W - 2 * P, alt = (vh / vw) * larg, yG = 66;
  const ext = corpo.replace(/^<svg[^>]*>/, (t) => `<svg x="${P}" y="${yG}" width="${larg}" height="${alt}" viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid meet">`);
  // legenda em linhas que quebram
  let x = P, y = yG + alt + 22, itens = "";
  const FONTE = 12.5, LH = 22;
  for (const it of meta.legenda || []) {
    const tw = it.texto.length * 6.4 + (it.tipo === "glifo" ? 16 : 24) + 14;
    if (x + tw > W - P && x > P) { x = P; y += LH; }
    const cy = y - 4;
    if (it.tipo === "quad") itens += `<rect x="${x}" y="${cy - 6}" width="12" height="12" rx="3" fill="${it.cor}"/>`;
    else if (it.tipo === "quadPonto") itens += `<rect x="${x}" y="${cy - 6}" width="12" height="12" rx="3" fill="${it.cor}"/><circle cx="${x + 6}" cy="${cy}" r="2.3" fill="${cor("var(--card)")}"/>`;
    else if (it.tipo === "quadTrac") itens += `<rect x="${x + .75}" y="${cy - 5.25}" width="10.5" height="10.5" rx="3" fill="none" stroke="${mute}" stroke-width="1.5" stroke-dasharray="3 2"/>`;
    else if (it.tipo === "linha") itens += `<line x1="${x}" x2="${x + 14}" y1="${cy}" y2="${cy}" stroke="${tinta}" stroke-width="2" stroke-linecap="round"/>`;
    else if (it.tipo === "glifo") itens += `<text x="${x}" y="${y}" font-size="13" font-weight="700" fill="${it.cor}">${esc(it.g)}</text>`;
    const dx = it.tipo === "glifo" ? 16 : it.tipo === "linha" ? 20 : 18;
    itens += `<text x="${x + dx}" y="${y}" font-size="${FONTE}" fill="${tinta}">${esc(it.texto)}</text>`;
    x += tw;
  }
  y += 10;
  let nota = "";
  for (const l of meta.nota || []) { y += 17; nota += `<text x="${P}" y="${y}" font-size="11.5" fill="${mute}">${esc(l)}</text>`; }
  const H = y + P;
  const fam = "system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * ESC}" height="${H * ESC}" viewBox="0 0 ${W} ${H}" font-family="${fam}">`
    + `<rect width="${W}" height="${H}" fill="${fundo}"/>`
    + `<text x="${P}" y="30" font-size="18" font-weight="700" fill="${tinta}">${esc(meta.titulo)}</text>`
    + `<text x="${P}" y="50" font-size="12.5" fill="${mute}">${esc(meta.unidade)}</text>`
    + ext + itens + nota + `</svg>`;
  return { xml, w: W * ESC, h: H * ESC };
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

export { cor };

// graficos: [{ nome, svg, titulo, unidade, legenda: [{tipo, cor?, g?, texto}], nota?: [linhas] }]
export async function gerarArquivosGraficos(graficos) {
  const enc = new TextEncoder(), arqs = [];
  for (const g of graficos) {
    const s = montar(g.svg, g);
    arqs.push({ nome: `${g.nome}.svg`, dados: enc.encode(`<?xml version="1.0" encoding="UTF-8"?>\n${s.xml}`) });
    try { arqs.push({ nome: `${g.nome}.png`, dados: await paraPng(s) }); } catch {}
  }
  if (!arqs.length) throw new Error("Nenhum gráfico para exportar.");
  return arqs;
}

function baixarZip(arqs, nomeZip) {
  const blob = criarZip(arqs), url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = nomeZip; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function exportarGraficosZip(graficos, nomeZip) {
  const arqs = await gerarArquivosGraficos(graficos);
  baixarZip(arqs, nomeZip);
  return arqs.length;
}

/** Compartilha os gráficos via navigator.share (PNGs). Sem suporte/sem gesture, cai no
 *  download do .zip (mesma experiência de sempre) — nunca falha silenciosamente. */
export async function compartilharGraficos(graficos, nomeBase) {
  const arqs = await gerarArquivosGraficos(graficos);
  const pngs = arqs.filter((a) => a.nome.endsWith(".png"));
  const podeShare = typeof navigator !== "undefined" && typeof navigator.share === "function"
    && (!navigator.canShare || navigator.canShare({ files: pngs.map((a) => new File([a.dados], a.nome, { type: "image/png" })) }));
  if (podeShare) {
    try {
      const files = pngs.map((a) => new File([a.dados], a.nome, { type: "image/png" }));
      await navigator.share({ title: "Meu Dia — gráficos", files });
      return { compartilhado: true, arquivos: files.length };
    } catch (e) {
      // Qualquer recusa (cancelou, permissão bloqueada, sem suporte real) cai na rota garantida:
      // baixa o .zip e avisa — nunca devolve mensagem técnica crua para a tela.
      baixarZip(arqs, `${nomeBase || "graficos"}.zip`);
      return { compartilhado: false, fallback: true, arquivos: arqs.length };
    }
  }
  baixarZip(arqs, `${nomeBase || "graficos"}.zip`);
  return { compartilhado: false, fallback: true, arquivos: arqs.length };
}


// Baixador genérico compartilhado: aceita string (cria o Blob) ou Blob pronto. Substitui as cópias locais.
export function baixarArquivo(conteudo, nome, tipo = "text/plain;charset=utf-8") {
  const blob = typeof conteudo === "string" ? new Blob([conteudo], { type: tipo }) : conteudo;
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = nome; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Escape de célula CSV (aspas só quando necessário) — usado pelos exportadores de tabelas.
export const csvEsc = (v) => { const s = v == null ? "" : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
