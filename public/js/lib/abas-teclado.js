// Navegação por teclado entre abas (← → Home End): padrão roving tabindex — versão compartilhada das páginas.
// `obterBts` devolve os botões de aba na ordem (por padrão, todos os `[role=tab]` do `nav[role=tablist]`).
export function habilitarNavegacaoAbas(obterBts = () => [...document.querySelectorAll('nav[role=tablist] button[role="tab"]')]) {
  document.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    const bts = obterBts();
    if (!bts.length) return;
    const i = bts.indexOf(document.activeElement);
    if (i < 0) return;
    let n = i;
    if (e.key === "ArrowRight") n = (i + 1) % bts.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + bts.length) % bts.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = bts.length - 1;
    else return;
    e.preventDefault();
    bts[n]?.focus();
    bts[n]?.click();
  });
}
