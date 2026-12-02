const V = "v30", ASSETS = ["/tarefas", "/tempo", "/leitura", "/estudo", "/manifest.json", "/icon-192.png", "/icon-512.png", "/comum.css", "/tempo.css", "/tarefas.css", "/leitura.css", "/estudo.css", "/comum.js", "/tempo.js", "/tarefas.js", "/leitura.js", "/estudo.js"];
const pagina = (p) => (p === "/tarefas" || p === "/tarefas/" ? "/tarefas" : p === "/leitura" || p === "/leitura/" ? "/leitura" : p === "/estudo" || p === "/estudo/" ? "/estudo" : p === "/tempo" || p === "/tempo/" ? "/tempo" : "/tarefas");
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
