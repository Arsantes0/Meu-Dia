/* ===== menu de aplicativos: fonte única das páginas (Lote B2) ===== */
// Os HTMLs têm só o marcador <nav class="produtos">…<script src="/menu.js"></script>…</nav>;
// os links são montados aqui. Trocar o menu (ou a ordem das páginas) passa a ser UMA edição só.
(function () {
  "use strict";
  const PÁGINAS = [
    ["/foco", "Foco"],
    ["/tarefas", "Tarefas"],
    ["/tempo", "Tempo"],
    ["/reino", "Reino"],
    ["/leitura", "Leitura"],
    ["/estudo", "Estudo"],
    ["/pedal", "Pedal"],
  ];
  const raiz = document.currentScript && document.currentScript.parentElement;
  if (!raiz) return;
  let atual = String(location.pathname || "").replace(/^\/+|\/+$/g, "");
  if (!atual) atual = "foco"; // quem abre "/" entra pelo Foco
  const frag = document.createDocumentFragment();
  for (const [href, nome] of PÁGINAS) {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = nome;
    if ("/" + atual === href) a.setAttribute("aria-current", "page");
    frag.appendChild(a);
  }
  raiz.replaceChildren(frag);
})();
