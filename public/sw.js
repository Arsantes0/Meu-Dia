const V = "v61";
const ASSETS = [
  "/tarefas", "/casa", "/tempo", "/leitura", "/estudo", "/capturas", "/manifest.json", "/icon-192.png", "/icon-512.png", "/comum.css", "/tempo.css", "/casa.css", "/tarefas.css", "/leitura.css", "/estudo.css", "/capturas.css", "/comum.js",
  "/js/casa/main.js",
  "/js/capturas/core.js",
  "/js/capturas/main.js",
  "/js/estudo/abas/analises.js",
  "/js/estudo/abas/assuntos.js",
  "/js/estudo/abas/desempenho.js",
  "/js/estudo/abas/estudar.js",
  "/js/estudo/abas/plano.js",
  "/js/estudo/acoes.js",
  "/js/estudo/barema.js",
  "/js/estudo/cache.js",
  "/js/estudo/config.js",
  "/js/estudo/cronometro.js",
  "/js/estudo/dados.js",
  "/js/estudo/estado.js",
  "/js/estudo/frentes.js",
  "/js/estudo/main.js",
  "/js/estudo/mestrado.js",
  "/js/estudo/revisao.js",
  "/js/estudo/sessao.js",
  "/js/estudo/sync.js",
  "/js/estudo/ui.js",
  "/js/leitura/abas/analises.js",
  "/js/leitura/abas/livros.js",
  "/js/leitura/abas/metas.js",
  "/js/leitura/cache.js",
  "/js/leitura/capa.js",
  "/js/leitura/config.js",
  "/js/leitura/dados.js",
  "/js/leitura/estado.js",
  "/js/leitura/main.js",
  "/js/leitura/plano.js",
  "/js/leitura/registrar.js",
  "/js/leitura/registros.js",
  "/js/leitura/sessao.js",
  "/js/leitura/sync.js",
  "/js/leitura/ui.js",
  "/js/lib/api.js",
  "/js/lib/datas.js",
  "/js/lib/dom.js",
  "/js/lib/erro.js",
  "/js/lib/erro-humano.js",
  "/js/lib/regressiva.js",
  "/js/guia/main.js",
  "/js/guia/conteudo.js",
  "/js/lembretes/main.js",
  "/js/lembretes/core.js",
  "/js/lembretes/cfg.js",
  "/js/lembretes/avisos.js",
  "/js/lembretes/alarme.js",
  "/js/lib/estat.js",
  "/js/lib/exportar.js",
  "/js/lib/formato.js",
  "/js/lib/login.js",
  "/js/lib/resumo.js",
  "/js/tarefas/abas/analises.js",
  "/js/tarefas/abas/dia.js",
  "/js/tarefas/abas/hoje.js",
  "/js/tarefas/abas/manutencao.js",
  "/js/tarefas/acoes.js",
  "/js/tarefas/cache.js",
  "/js/tarefas/config.js",
  "/js/tarefas/dados.js",
  "/js/tarefas/edicao.js",
  "/js/tarefas/estado.js",
  "/js/tarefas/main.js",
  "/js/tarefas/novo.js",
  "/js/tarefas/ordem.js",
  "/js/tarefas/ordem-core.js",
  "/js/tarefas/sessao.js",
  "/js/tarefas/sync.js",
  "/js/tarefas/ui.js",
  "/js/tempo/abas/analises.js",
  "/js/tempo/abas/hoje.js",
  "/js/tempo/abas/meses.js",
  "/js/tempo/abas/semanas.js",
  "/js/tempo/ajustes.js",
  "/js/tempo/api.js",
  "/js/tempo/aviso.js",
  "/js/tempo/comparacao.js",
  "/js/tempo/config.js",
  "/js/tempo/cronometro.js",
  "/js/tempo/dados.js",
  "/js/tempo/datas.js",
  "/js/tempo/detalhe.js",
  "/js/tempo/estado.js",
  "/js/tempo/estatistica.js",
  "/js/tempo/formato.js",
  "/js/tempo/formulario.js",
  "/js/tempo/ls.js",
  "/js/tempo/main.js",
  "/js/tempo/metas.js",
  "/js/tempo/navegacao.js",
  "/js/tempo/registros.js",
  "/js/tempo/resumo.js",
  "/js/tempo/sessao.js",
  "/js/tempo/sync.js",
  "/js/tempo/ui.js",
];
const pagina = (p) => (p === "/tarefas" || p === "/tarefas/" ? "/tarefas" : p === "/casa" || p === "/casa/" ? "/casa" : p === "/leitura" || p === "/leitura/" ? "/leitura" : p === "/estudo" || p === "/estudo/" ? "/estudo" : p === "/tempo" || p === "/tempo/" ? "/tempo" : p === "/capturas" || p === "/capturas/" ? "/capturas" : "/tarefas");
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    // páginas: rede primeiro; offline usa a própria página guardada (ou "/")
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(pagina(u.pathname), c)); }
      return r;
    }).catch(() => caches.match(pagina(u.pathname))));
    return;
  }
  // CSS e JS do site: rede primeiro, para a página nunca rodar com um script/estilo de versão diferente da dela
  if (/\.(js|css)$/.test(u.pathname)) {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); }
      return r;
    }).catch(() => caches.match(e.request)));
    return;
  }
  // ativos estáticos (manifest, ícones): cache primeiro, atualizando em segundo plano
  e.respondWith(caches.match(e.request).then((hit) => {
    const rede = fetch(e.request).then((r) => {
      if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); }
      return r;
    });
    if (hit) { e.waitUntil(rede.catch(() => {})); return hit; }
    return rede.catch(() => new Response("", { status: 504 }));
  }));
});

// toque na notificação: foca o app (ou abre a página do lembrete)
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/tarefas";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => {
    const w = ws.find((x) => new URL(x.url).pathname.replace(/\/$/, "") === url);
    if (w) return w.focus();
    return ws.length && ws[0].navigate ? ws[0].navigate(url).then((x) => x && x.focus()) : clients.openWindow(url);
  }));
});
