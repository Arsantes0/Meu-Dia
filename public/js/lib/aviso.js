// Área de anúncios para leitores de tela (live region "polite") — versão compartilhada pelas páginas.
let _area = null;
function area() {
  if (_area && _area.isConnected) return _area;
  const el = document.createElement("span");
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  Object.assign(el.style, { position: "fixed", left: "-9999px", top: "auto", width: "1px", height: "1px", overflow: "hidden" });
  document.body.appendChild(el);
  _area = el;
  return el;
}
export function anunciar(txt, ms = 2400) {
  if (!txt) return;
  const el = area();
  el.textContent = "";
  setTimeout(() => { el.textContent = txt; }, 60);
  setTimeout(() => { if (el.textContent === txt) el.textContent = ""; }, ms);
}
export const anunciarAcao = (txt, detalhe) => anunciar(detalhe ? `${txt} ${detalhe}` : txt);
