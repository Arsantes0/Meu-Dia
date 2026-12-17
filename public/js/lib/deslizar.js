// Deslizar para o lado troca de página, na ordem do menu de aplicativos (.produtos).
// Só vale com um dedo, em gesto claramente horizontal; nunca dispara em rolagem vertical, gráficos,
// áreas com rolagem horizontal, campos de texto, alça de arrastar tarefas ou com janela aberta.

export const MIN_DX = 72;      // distância mínima na horizontal (px)
export const RAZAO = 2;        // |dx| precisa ser ao menos 2x |dy|
export const MAX_MS = 800;     // gestos lentos são arrasto/leitura, não troca de página
export const BORDA = 24;       // faixa junto às bordas, reservada ao gesto "voltar" do sistema

// Decisão pura (testável): devolve -1 (página anterior), 1 (próxima) ou 0 (ignorar).
export function decidirGesto({ dx, dy, ms, x0, largura }) {
  if (ms > MAX_MS) return 0;
  if (Math.abs(dx) < MIN_DX || Math.abs(dx) < RAZAO * Math.abs(dy)) return 0;
  if (x0 < BORDA || x0 > largura - BORDA) return 0;
  return dx < 0 ? 1 : -1; // dedo para a esquerda = próxima página
}

// Páginas na ordem do menu e posição da atual (-1 quando a página não está no menu, como "Dados").
export function vizinha(links, atual, passo) {
  const i = links.indexOf(atual);
  if (i < 0) return null;
  return links[i + passo] || null; // sem dar a volta: nas pontas não faz nada
}

const SELETOR_IGNORAR = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], svg, canvas, .grafico-barras, .alca, dialog, [data-sem-deslizar]';

function comRolagemHorizontal(el) {
  for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
    const ox = getComputedStyle(p).overflowX;
    if ((ox === "auto" || ox === "scroll") && p.scrollWidth > p.clientWidth + 1) return true;
  }
  return false;
}

const janelaAberta = () => !!document.querySelector('dialog[open], [aria-modal="true"], #sim-overlay');
const selecionando = () => { try { return String(getSelection()).length > 0; } catch { return false; } };

// Deixa a aba ativa visível na barra (a barra rola no celular).
export function mostrarAbaAtiva() {
  const nav = document.querySelector(".produtos");
  const a = nav && nav.querySelector('a[aria-current="page"]');
  if (!a || nav.scrollWidth <= nav.clientWidth) return;
  nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
}

export function ativarDeslizar() {
  mostrarAbaAtiva();
  const nav = document.querySelector(".produtos");
  if (!nav) return;
  const links = [...nav.querySelectorAll("a[href]")];
  const atual = links.find((a) => a.getAttribute("aria-current") === "page");
  if (!atual) return;
  let ini = null;
  const cancela = () => { ini = null; };
  document.addEventListener("touchstart", (e) => {
    ini = null;
    if (e.touches.length !== 1) return;
    const alvo = e.target;
    if (!(alvo instanceof Element) || alvo.closest(SELETOR_IGNORAR) || comRolagemHorizontal(alvo) || janelaAberta()) return;
    const t = e.touches[0];
    ini = { x: t.clientX, y: t.clientY, t: Date.now() };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!ini) return;
    if (e.touches.length !== 1) { cancela(); return; }
    const t = e.touches[0];
    // virou rolagem vertical (ou o gesto está torto): abandona já, sem esperar o fim
    if (Math.abs(t.clientY - ini.y) > 12 && Math.abs(t.clientY - ini.y) * RAZAO > Math.abs(t.clientX - ini.x)) cancela();
  }, { passive: true });
  document.addEventListener("touchcancel", cancela, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!ini) return;
    const t = e.changedTouches[0], i = ini; ini = null;
    if (selecionando() || janelaAberta()) return;
    const passo = decidirGesto({ dx: t.clientX - i.x, dy: t.clientY - i.y, ms: Date.now() - i.t, x0: i.x, largura: window.innerWidth });
    if (!passo) return;
    const destino = vizinha(links, atual, passo);
    if (destino) destino.click(); // reaproveita a transição suave dos links
  }, { passive: true });
}
