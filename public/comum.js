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
    const b = document.createElement("b"), alvo = c.alvo > 0 ? c.alvo : 0, resta = alvo - ms;
    // com contagem regressiva mostra o que falta (e uma faixa que encolhe); sem ela, o tempo que passou, como sempre
    b.textContent = (c.pausado ? "⏸ " : alvo ? "⏳ " : "⏱ ") + (alvo ? (resta > 0 ? fmtT(resta) + " restantes" : "tempo concluído · +" + fmtT(-resta)) : fmtT(ms));
    el.firstChild.append(b, " · " + c.cat + (c.nome ? " · " + c.nome : ""));
    let tr = el.querySelector(".cb-trilho");
    if (alvo && !tr) { tr = document.createElement("span"); tr.className = "cb-trilho"; tr.setAttribute("aria-hidden", "true"); tr.append(document.createElement("i")); el.firstChild.after(tr); }
    if (!alvo && tr) tr.remove();
    if (tr) tr.firstChild.style.width = Math.max(0, Math.min(100, (resta / alvo) * 100)) + "%";
    el.hidden = false;
    document.documentElement.style.setProperty("--cron-h", "48px"); // 40px da barra + 8px de margem
  }
  window.cronBarra = atualiza;
  setInterval(atualiza, 1000);
  window.addEventListener("storage", (e) => { if (e.key === K || e.key === "tempo_logado") atualiza(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) atualiza(); });
  atualiza();
})();

/* ----- Calma: status de sincronização, modo "só o essencial" e "ocultar contagens" -----
   Tudo mora aqui para valer igual em todas as páginas. A faixa fica logo abaixo do menu de aplicativos.
   As preferências ficam só neste aparelho (localStorage) e são aplicadas como classes em <html>:
   .essencial e .sem-contagens (o CSS está em comum.css). */
(function () {
  const raiz = document.documentElement;
  const PREFS = [
    ["essencial", "pref_essencial", "Só o essencial", "Esconde números, gráficos e abas de análise. Ficam a próxima ação e as listas do dia."],
    ["sem-contagens", "pref_sem_contagens", "Ocultar contagens", "Esconde contagens de pendências, sequências de dias e o resumo do topo."],
    ["modo-calmo", "pref_calmo", "Modo Calmo", "Menos estímulos: cores neutras, sem animações e celebração discreta."],
  ];
  const le = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
  const grava = (k, v) => { try { if (v) localStorage.setItem(k, "1"); else localStorage.removeItem(k); } catch {} };
  /* Aparência (tamanho do texto, espaçamento, animações): valores em localStorage, classes em <html>.
     O painel "Ajuda e aparência" (js/guia/main.js) grava e chama window.aplicaApresentacao(). */
  const AP = { pref_fonte: ["", "fonte-g", "fonte-gg"], pref_densidade: ["", "dens-folgada", "dens-compacta"] };
  function aplicaApresentacao() {
    for (const [k, classes] of Object.entries(AP)) {
      let v = ""; try { v = localStorage.getItem(k) || ""; } catch {}
      classes.forEach((c) => c && raiz.classList.toggle(c, c === v));
    }
    raiz.classList.toggle("sem-animacao", le("pref_animacao"));
    // tema manual (automático/claro/escuro) e alto contraste: escolhas deste aparelho
    // (são valores em texto: "claro"/"escuro"; para contraste, "1")
    let tema = "";
    try { tema = localStorage.getItem("pref_tema") || ""; } catch {}
    if (tema === "claro" || tema === "escuro") raiz.setAttribute("data-tema", tema);
    else raiz.removeAttribute("data-tema");
    let contraste = "";
    try { contraste = localStorage.getItem("pref_contraste") || ""; } catch {}
    raiz.classList.toggle("contraste-alta", contraste === "1");
    raiz.classList.toggle("modo-calmo", le("pref_calmo"));
  }
  window.aplicaApresentacao = aplicaApresentacao;
  aplicaApresentacao();
  const aplica = () => PREFS.forEach(([cls, k]) => raiz.classList.toggle(cls, le(k)));
  aplica();

  /* --- status de sincronização: alimentado por js/lib/api.js (window.statusSync) --- */
  const est = { gravando: 0, offline: typeof navigator !== "undefined" && navigator.onLine === false, falhou: false, ultima: 0, pend: 0, erro: "" };
  let elSync = null, elTxt = null, timer = null, filaTimer = null;
  const hora = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  function texto() {
    if (est.gravando > 0) return ["salvando", est.gravando === 1 ? "Salvando…" : "Salvando " + est.gravando + " alterações…"];
    if (est.pend > 0 && !est.offline && navigator.onLine !== false) return ["pendente", est.pend === 1 ? "1 alteração aguardando o servidor · tentaremos de novo" : est.pend + " alterações aguardando o servidor · tentaremos de novo"].map((t, i) => (i && est.erro ? t + " (" + est.erro + ")" : t));
    if (est.pend > 0) return ["pendente", est.pend === 1 ? "1 alteração pronta para enviar quando houver conexão" : est.pend + " alterações prontas para enviar quando houver conexão"];
    if (est.falhou) return ["falhou", "Não foi possível salvar a última alteração. Confira antes de tentar de novo."];
    if (est.offline) return ["offline", "Sem conexão · mostrando a cópia deste aparelho"];
    if (est.ultima) return ["ok", "Tudo salvo · " + hora(est.ultima)];
    return ["conectando", "Conectando…"];
  }
  function mostra() {
    if (!elSync) return;
    const [estado, t] = texto();
    elSync.dataset.estado = estado;
    if (elTxt.textContent !== t) elTxt.textContent = t; // só mexe no texto quando muda (leitores de tela e olhos agradecem)
  }
  window.statusSync = function (evento, grav, resultado) {
    if (evento === "inicio") {
      est.gravando++;
      clearTimeout(timer);
      timer = setTimeout(mostra, 400); // gravação rápida não pisca "Salvando…"
      return;
    }
    if (evento !== "fim") return;
    if (grav) est.gravando = Math.max(0, est.gravando - 1);
    if (resultado === "ok") { est.offline = false; if (grav) est.falhou = false; est.ultima = Date.now(); }
    else if (resultado === "rede") { est.offline = true; if (grav) est.falhou = true; }
    else if (resultado === "servidor") { if (grav) est.falhou = true; else est.offline = true; }
    if (est.gravando === 0) clearTimeout(timer);
    mostra();
  };
  window.addEventListener("offline", () => { est.offline = true; mostra(); });
  window.addEventListener("online", () => { est.offline = false; mostra(); });
  // Fila de reenvio (js/lib/fila-sync.js): mostra o contador de pendências e dá
  // uma confirmação suave quando alguma alteração finalmente sobe.
  window.addEventListener("fila:delta", (e) => { est.pend = (e.detail && e.detail.pendentes) || 0; est.erro = (e.detail && e.detail.erro) || ""; mostra(); });
  window.addEventListener("fila:sincronizada", () => piscaConfirmacao("Alterações sincronizadas ✅"));
  window.addEventListener("fila:sem-sessao", () => piscaConfirmacao("Entre de novo para enviar o que ficou pendente"));
  function piscaConfirmacao(textoTmp) {
    if (!elSync) return;
    clearTimeout(filaTimer);
    elSync.dataset.estado = "ok";
    elTxt.textContent = textoTmp;
    filaTimer = setTimeout(mostra, 2500);
  }

  /* --- aba escondida pelo modo essencial: leva para a primeira aba que continua visível --- */
  function garanteAba() {
    if (!raiz.classList.contains("essencial")) return;
    const sel = document.querySelector("[role=tab][aria-selected=true], #tabs button.on");
    if (!sel || getComputedStyle(sel).display !== "none") return;
    const alvo = [...sel.parentElement.querySelectorAll("button")].find((b) => getComputedStyle(b).display !== "none");
    if (alvo) alvo.click();
  }

  const nav = document.querySelector(".produtos");
  if (!nav) return; // páginas sem menu de aplicativos: o status continua sendo contado, só não aparece
  const barra = document.createElement("div");
  barra.className = "calma";
  barra.setAttribute("role", "group");
  barra.setAttribute("aria-label", "Sincronização e ajustes de calma");
  barra.innerHTML = '<p class="sync" role="status" aria-live="polite"><i class="sync-dot" aria-hidden="true"></i><span></span></p><details class="calma-mais"><summary>Opções</summary><div class="calma-btns"></div></details>';
  elSync = barra.querySelector(".sync");
  elTxt = elSync.querySelector("span");
  const btns = PREFS.map(([cls, k, rotulo, dica]) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = rotulo; b.title = dica;
    b.addEventListener("click", () => { grava(k, !le(k)); aplica(); atualizaBtns(); garanteAba(); });
    barra.querySelector(".calma-btns").append(b);
    return [b, k];
  });
  const sug = document.createElement("a");
  sug.className = "chip"; sug.href = "/tarefas#sugestoes"; sug.textContent = "Sugestões";
  const dados = document.createElement("a");
  dados.className = "chip"; dados.href = "/dados"; dados.textContent = "Dados";
  barra.querySelector(".calma-btns").append(sug, dados);
  function atualizaBtns() { btns.forEach(([b, k]) => b.setAttribute("aria-pressed", String(le(k)))); }
  atualizaBtns();
  // a faixa vem depois do título: o nome da página é o primeiro item abaixo do menu
  (document.querySelector("main > header") || nav).after(barra);
  // o carimbo de atualização é a própria faixa ("Tudo salvo · HH:MM")
  window.marcarAtualizacao = () => window.statusSync("fim", false, "ok");
  mostra();
  window.addEventListener("storage", (e) => { if (PREFS.some((p) => p[1] === e.key)) { aplica(); atualizaBtns(); garanteAba(); } if (e.key && (e.key in AP || e.key === "pref_animacao")) aplicaApresentacao(); });
  // páginas redesenham as abas o tempo todo: se a aba aberta sumiu por causa do modo essencial, troca de aba
  let agendado = false;
  const main = document.querySelector("main");
  if (main) new MutationObserver(() => { if (agendado) return; agendado = true; setTimeout(() => { agendado = false; garanteAba(); }, 0); })
    .observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-selected", "class"] });
  garanteAba();
})();

/* ===== fluidez adicionada em 2026-12-06 ===== */
/* 1) Centraliza suavemente a aba tocada dentro da faixa de abas (telas estreitas).
   Vale tambem quando as abas sao redesenhadas por codigo (ex.: a pagina Tempo). */
(function () {
  const mm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0;
  // Centraliza a aba só na horizontal, dentro da faixa de abas. Não usa scrollIntoView: ele também rola a PÁGINA
  // na vertical até a faixa de abas, e isso jogava a tela para o início a cada toque numa tarefa.
  function rolavel(el) {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if ((ox === "auto" || ox === "scroll") && p.scrollWidth > p.clientWidth + 1) return p;
    }
    return null;
  }
  function centrar(el) {
    if (!el || !el.isConnected) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      if (!el.isConnected) return;
      const c = rolavel(el);
      if (!c) return;
      const r = el.getBoundingClientRect(), cr = c.getBoundingClientRect();
      const delta = (r.left + r.width / 2) - (cr.left + cr.width / 2);
      if (Math.abs(delta) < 2) return;
      c.scrollBy({ left: delta, top: 0, behavior: mm.matches ? "auto" : "smooth" });
    });
  }
  document.addEventListener("click", function (e) {
    const b = e.target && e.target.closest && e.target.closest('[role="tab"], .tabs button');
    if (b) { centrar(b); return; }
    const cont = e.target && e.target.closest && e.target.closest('[role="tablist"], .tabs');
    if (!cont) return;
    setTimeout(function () {
      const ativa = cont.querySelector('[aria-selected="true"], .on');
      if (ativa) centrar(ativa);
    }, 60);
  });
  function vigiar(containers) {
    containers.forEach(function (el) {
      obs.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-selected", "class"] });
    });
  }
  const obs = new MutationObserver(function (ms) {
    for (const m of ms) {
      let alvo = null;
      if (m.type === "childList") alvo = m.target && m.target.matches && m.target.matches('[role="tablist"], .tabs') ? m.target : null;
      else if (m.type === "attributes") alvo = m.target && m.target.closest ? m.target.closest('[role="tablist"], .tabs') : null;
      if (!alvo) continue;
      const ativa = alvo.querySelector('[aria-selected="true"], .on');
      if (ativa) centrar(ativa);
    }
  });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { vigiar(document.querySelectorAll('[role="tablist"], .tabs')); });
  } else {
    vigiar(document.querySelectorAll('[role="tablist"], .tabs'));
  }
})();
/* 2) Transicao suave entre paginas quando o navegador oferece View Transitions API.
   Clicou num link interno: navega com um crossfade discreto; sem suporte, comporta-se como hoje. */
if (typeof document.startViewTransition === "function") {
  document.addEventListener("click", function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target && e.target.closest && e.target.closest('a[href^="/"]');
    if (!a || a.target === "_blank") return;
    const url = new URL(a.href, location.origin);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && !url.hash) return; // mesma pagina
    e.preventDefault();
    document.startViewTransition(function () { location.assign(a.href); });
  });
}


/* ==========================================================================
   NOVA VERSÃO DISPONÍVEL — avisa quando um deploy novo está pronto e oferece
   recarregar. Checa pelo evento de controllerchange e também periodicamente.
   ========================================================================== */
(function () {
  let jaOfereceu = false;
  function oferecerRecarga() {
    if (jaOfereceu) return;
    jaOfereceu = true;
    const msg = document.createElement("span");
    msg.className = "update-msg";
    msg.setAttribute("role", "status");
    msg.textContent = "Nova versão disponível.";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = "Atualizar";
    b.title = "Carrega a versão mais recente deste app neste aparelho.";
    b.addEventListener("click", () => { try { location.reload(); } catch {} });
    const barra = document.querySelector(".calma .calma-btns");
    if (barra) barra.prepend(msg, b);
    else {
      const nav = document.querySelector(".produtos");
      if (nav) nav.after(msg, b);
    }
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("controllerchange", oferecerRecarga);
    setInterval(() => {
      (async () => {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        } catch {}
      })();
    }, 5 * 60 * 1000);
    setTimeout(() => {
      (async () => {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && reg.waiting) oferecerRecarga();
        } catch {}
      })();
    }, 30 * 1000);
  }
})();

/* ===== abas acessíveis: navegação por setas/Home/End (roving tabindex) ===== */
(function () {
  const SEL = '[role="tablist"], .tabs';
  function roving(cont) {
    const todos = [...cont.querySelectorAll('[role="tab"]')];
    if (!todos.length) return;
    const ativa = todos.find((t) => t.getAttribute("aria-selected") === "true" || t.getAttribute("aria-current") === "page" || t.classList.contains("on")) || todos[0];
    todos.forEach((t) => { t.tabIndex = t === ativa ? 0 : -1; });
  }
  let raf = 0;
  new MutationObserver(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => document.querySelectorAll(SEL).forEach(roving));
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "aria-selected", "aria-current"] });
  document.querySelectorAll(SEL).forEach(roving);
  document.addEventListener("keydown", (e) => {
    const alvo = e.target && e.target.closest ? e.target.closest("[role='tab']") : null;
    if (!alvo) return;
    const cont = alvo.closest(SEL);
    if (!cont) return;
    const lista = [...cont.querySelectorAll('[role="tab"]')].filter((b) => b.offsetParent !== null);
    const i = lista.indexOf(alvo);
    if (i < 0) return;
    let j = i;
    if (e.key === "ArrowRight") j = (i + 1) % lista.length;
    else if (e.key === "ArrowLeft") j = (i - 1 + lista.length) % lista.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = lista.length - 1;
    else return;
    e.preventDefault();
    lista.forEach((t) => { t.tabIndex = -1; });
    lista[j].tabIndex = 0;
    lista[j].focus();
  });
})();

/* ===== link "pular para o conteúdo" (acessibilidade por teclado) ===== */
document.addEventListener("click", (e) => {
  const a = e.target && e.target.closest ? e.target.closest("a.skip-link") : null;
  if (!a) return;
  const id = (a.getAttribute("href") || "").replace(/^#/, "");
  if (!id) return;
  e.preventDefault();
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
});

/* ===== badge do ícone: zera quando o app volta a ficar visível ===== */
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg && reg.controller) reg.controller.postMessage({ type: "badge-reset" });
  } catch {}
});/* ==========================================================================
   OBSERVABILIDADE PRIVACY-FIRST: conta exceções do próprio app para o endpoint
   /api/eventos (Workers Analytics Engine, quando configurado). Nunca envia IP,
   conteúdo de dados ou URLs com parâmetros; respeita "não rastrear". Se o serviço
   estiver inacessível, o app ignora — nunca depende dele para funcionar.
   ========================================================================== */
(function () {
  var limite = 6, feitos = 0;
  function enviar(tipo, msg) {
    if (++feitos > limite) return;
    if (navigator.doNotTrack === "1" || navigator.globalPrivacy === true) return;
    var corpo = JSON.stringify({ tipo: tipo, onde: location.pathname, msg: String(msg || "").slice(0, 140) });
    try {
      if (navigator.sendBeacon) { navigator.sendBeacon("/api/eventos", new Blob([corpo], { type: "application/json" })); return; }
    } catch {}
    try { fetch("/api/eventos", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: corpo, keepalive: true }).catch(function () {}); } catch {}
  }
  window.addEventListener("error", function (e) {
    var t = e && e.target;
    if (t && t.tagName && /^(IMG|SCRIPT|LINK|IFRAME|VIDEO|SOURCE)$/.test(t.tagName)) return; // carga de recursos não é erro do app
    enviar("erro_script", e && e.message ? e.message : "");
  });
  // avisa silenciosamente quantas alterações ficaram pendentes ao fechar a página (só quem usa fila enxerga)
  window.addEventListener("pagehide", function () {
    var pend = document.querySelector(".sync[data-estado=pendente]");
    if (pend && pend.dataset && pend.dataset.estado === "pendente") enviar("fim_pendencias", "página fechou com alterações aguardando envio");
  });
})();


/* ==========================================================================
   DICA AO TOQUE NOS GRÁFICOS — no celular não há hover, então o texto do
   atributo title de barras, colunas e dias de calendário aparece perto do dedo.
   (A página Tempo tem o próprio tratamento em js/tempo/detalhe.js.)
   ========================================================================== */
(function () {
  if (document.body && document.body.classList.contains("pg-tempo")) return;
  let tip = null, timer = 0;
  document.addEventListener("click", function (e) {
    const alvo = e.target.closest && e.target.closest(".coluna[title], .cal-d[title], .sem-meta[title], .tira i[title], i[title]");
    if (!alvo || alvo.closest("button, a")) return;
    const texto = alvo.getAttribute("title");
    if (!texto) return;
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "hm-tip";
      tip.setAttribute("role", "status");
      document.body.appendChild(tip);
    }
    tip.textContent = texto;
    tip.style.left = "0px"; tip.style.top = "0px";
    const r = tip.getBoundingClientRect(), pad = 8, vw = window.innerWidth, vh = window.innerHeight;
    const x = e.clientX || 0, y = e.clientY || 0;
    const left = Math.min(Math.max(x, r.width / 2 + pad), vw - r.width / 2 - pad);
    let top = y - r.height - 12;
    if (top < pad) top = Math.min(y + 16, vh - r.height - pad);
    tip.style.left = Math.round(left - r.width / 2) + "px";
    tip.style.top = Math.round(top) + "px";
    tip.classList.add("vis");
    clearTimeout(timer);
    timer = setTimeout(function () { tip.classList.remove("vis"); }, 2600);
  });
})();

/* ===== deslizar para o lado troca de página (ordem do menu) e mantém a aba ativa visível na barra ===== */
(function () {
  const iniciar = function () { import("/js/lib/deslizar.js").then(function (m) { m.ativarDeslizar(); }).catch(function () {}); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();

/* ===== Acessibilidade: saltos de foco (skip-link e chegada à página) ===== */
(function () {
  const conteudo = () => document.getElementById("conteudo");
  // No clique em "Pular para o conteúdo": foca o bloco principal sem recarregar a âncora
  document.addEventListener("click", (e) => {
    const link = e.target.closest && e.target.closest("a.skip-link");
    if (!link) return;
    const alvo = conteudo();
    if (!alvo) return;
    e.preventDefault();
    alvo.setAttribute("tabindex", "-1");
    alvo.focus({ preventScroll: true });
    alvo.scrollIntoView({ block: "start" });
  });
  // Ao carregar a página, coloca o teclado dentro do conteúdo principal (uma vez)
  let feito = false;
  const entrar = () => {
    if (feito || location.hash) return;
    const alvo = conteudo();
    if (!alvo) return;
    feito = true;
    alvo.setAttribute("tabindex", "-1");
    alvo.focus({ preventScroll: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", entrar); else entrar();
})();

/* ===== Menu e abas que deslizam: esmaece a borda do lado em que ainda há itens ===== */
(function () {
  const SEL = ".produtos, .tabs, [role=tablist]";
  let agendado = false;
  function marca() {
    agendado = false;
    document.querySelectorAll(SEL).forEach((el) => {
      const sobra = el.scrollWidth - el.clientWidth;
      el.classList.toggle("mais-esq", sobra > 1 && el.scrollLeft > 1);
      el.classList.toggle("mais-dir", sobra > 1 && el.scrollLeft < sobra - 1);
    });
  }
  const agenda = () => { if (!agendado) { agendado = true; requestAnimationFrame(marca); } };
  document.addEventListener("scroll", agenda, { capture: true, passive: true });
  window.addEventListener("resize", agenda);
  window.addEventListener("load", agenda);
  // as abas são redesenhadas e reveladas depois que os dados chegam
  new MutationObserver(agenda).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  agenda();
})();

/* ===== Service Worker: registro único para todas as páginas (era uma linha repetida nos 8 main.js) ===== */
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
