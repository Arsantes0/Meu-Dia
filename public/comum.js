/* ===== comum.js: carregado por todas as páginas, depois do script da página ===== */

/* Ações por data-ac: no lugar de onclick="...", que a CSP não permite.
   Cada página define window.ACOES = { nome: (elemento, ...argumentos em texto) => ... }. */
document.addEventListener("click", (e) => {
  const el = e.target.closest && e.target.closest("[data-ac]");
  if (!el) return;
  const f = window.ACOES && window.ACOES[el.dataset.ac];
  if (f) f(el, ...(el.dataset.a === undefined ? [] : el.dataset.a.split(",")));
});

/* Estilos dinâmicos: a CSP também não permite style="...". Os valores que mudam (cor da categoria,
   largura da barra, proporção dos segmentos) vêm em data-bg, data-w e data-flex e são aplicados aqui,
   via CSSOM (element.style), que a CSP permite. Vale para o que já está na página e para o que for inserido depois. */
(function () {
  const SEL = "[data-bg],[data-flex],[data-w]";
  function aplica(el) {
    if (el.dataset.bg !== undefined) el.style.background = el.dataset.bg;
    if (el.dataset.flex !== undefined) el.style.flex = el.dataset.flex;
    if (el.dataset.w !== undefined) el.style.width = el.dataset.w + "%";
  }
  function varre(raiz) {
    if (raiz.nodeType !== 1) return;
    if (raiz.matches(SEL)) aplica(raiz);
    raiz.querySelectorAll(SEL).forEach(aplica);
  }
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(varre))).observe(document.documentElement, { childList: true, subtree: true });
  varre(document.documentElement);
})();

/* ----- barra do cronômetro: aparece no topo em todas as páginas enquanto ele estiver rodando ----- */
(function () {
  const K = "tempo_cron";
  let el = null;
  function ler() {
    try {
      if (localStorage.getItem("tempo_logado") === "false") return null;
      const c = JSON.parse(localStorage.getItem(K));
      return c && typeof c === "object" && c.cat && c.t0 ? c : null;
    } catch { return null; }
  }
  function fmtT(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), p = (x) => String(x).padStart(2, "0");
    return (s >= 3600 ? p(Math.floor(s / 3600)) + ":" : "") + p(Math.floor((s % 3600) / 60)) + ":" + p(s % 60);
  }
  function criar() {
    el = document.createElement("a");
    el.className = "cron-barra"; el.href = "/tempo"; el.hidden = true;
    el.innerHTML = '<span class="cb-info"></span><span aria-hidden="true">Abrir ›</span>';
    const nav = document.querySelector(".produtos");
    if (nav) nav.after(el); else document.querySelector("main").prepend(el);
    el.addEventListener("click", (e) => {
      // na própria página do Tempo: vai para a aba Hoje e mostra o cronômetro
      if (document.body.classList.contains("pg-tempo") && typeof window.irAba === "function") {
        e.preventDefault();
        window.irAba("hoje");
        const alvo = document.getElementById("c-tempo");
        if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }
  function atualiza() {
    const c = ler();
    if (!c) {
      if (el) el.hidden = true;
      document.documentElement.style.removeProperty("--cron-h");
      return;
    }
    if (!el) criar();
    const ms = (c.acc || 0) + (c.pausado ? 0 : Date.now() - c.t0);
    el.classList.toggle("pausado", !!c.pausado);
    el.firstChild.textContent = "";
    const b = document.createElement("b"); b.textContent = (c.pausado ? "⏸ " : "⏱ ") + fmtT(ms);
    el.firstChild.append(b, " · " + c.cat + (c.nome ? " · " + c.nome : ""));
    el.hidden = false;
    document.documentElement.style.setProperty("--cron-h", "48px"); // 40px da barra + 8px de margem
  }
  window.cronBarra = atualiza;
  setInterval(atualiza, 1000);
  window.addEventListener("storage", (e) => { if (e.key === K || e.key === "tempo_logado") atualiza(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) atualiza(); });
  atualiza();
})();
