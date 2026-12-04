// Capa do livro: reduz a imagem no aparelho e envia ao servidor.
import { salvaCache } from "./cache.js";
import { renderizar } from "./estado.js";
import { chamar, fimGravacao, inicioGravacao } from "./sync.js";
import { h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";

export async function reduzImagem(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error("Escolha um arquivo de imagem.");
  const bmp = typeof createImageBitmap === "function" ? await createImageBitmap(file).catch(() => null) : null;
  let img = bmp;
  if (!img) img = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error("Não foi possível ler a imagem.")); }; i.src = u; });
  const w0 = img.width, h0 = img.height, k = Math.min(1, 480 / Math.max(w0, h0));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  if (bmp && bmp.close) bmp.close();
  let q = 0.85, url = c.toDataURL("image/jpeg", q);
  while (url.length > 700000 && q > 0.4) { q -= 0.15; url = c.toDataURL("image/jpeg", q); }
  if (url.length > 900000) throw new Error("Imagem grande demais. Escolha uma menor.");
  return url;
}
export const capaSrc = (l) => `/api/capa?id=${encodeURIComponent(l.id)}&v=${encodeURIComponent(l.capa)}`;
export async function gravaCapa(l, imagem, el) {
  if (el) { el.classList.add("enviando"); el.setAttribute("aria-busy", "true"); }
  inicioGravacao();
  try {
    const r = await chamar("/api/livro/capa", { id: l.id, imagem }, "PUT");
    l.capa = r.capa || null; salvaCache();
  } catch (e) { if (!e.login) mostrarErro(e); }
  finally { fimGravacao(); renderizar(); }
}
export function escolherCapa(l, el) {
  const inp = h("input", { type: "file", accept: "image/*", style: "display:none" });
  inp.addEventListener("change", async () => {
    const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
    try { await gravaCapa(l, await reduzImagem(f), el); } catch (e) { mostrarErro(e); }
  });
  document.body.append(inp); inp.click();
}
