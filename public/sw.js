// Service Worker do Meu Dia: pré-cache das páginas e arquivos + agenda de avisos.
// v73: a lista ASSETS passou a ser gerada no build (scripts/gerar-sw-assets.mjs) e
// entraram os timers persistentes de lembretes/cronômetros vindos do app.
const V = "v252";
// >>> [sw-assets] bloco gerado por scripts/gerar-sw-assets.mjs — não editar à mão >>>
const ASSETS = [
  "/foco",
  "/tarefas",
  "/tempo",
  "/reino",
  "/leitura",
  "/estudo",
  "/pedal",
  "/dados",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/icon.svg",
  "/comum.css",
  "/comum.js",
  "/dados.css",
  "/dados.html",
  "/estudo.css",
  "/estudo.html",
  "/foco.css",
  "/foco.html",
  "/icon-maskable-192.png",
  "/icon-maskable-512.png",
  "/js/dados/coletar.js",
  "/js/dados/importar.js",
  "/js/dados/main.js",
  "/js/dados/montar.js",
  "/js/estudo/abas/analises.js",
  "/js/estudo/abas/assuntos.js",
  "/js/estudo/abas/desempenho.js",
  "/js/estudo/abas/estudar.js",
  "/js/estudo/abas/metas.js",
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
  "/js/foco/acoes.js",
  "/js/foco/analise.js",
  "/js/foco/arquivo.js",
  "/js/foco/cadencia.js",
  "/js/foco/estado.js",
  "/js/foco/faixa.js",
  "/js/foco/main.js",
  "/js/foco/mapa.js",
  "/js/foco/passos.js",
  "/js/foco/portais.js",
  "/js/foco/pulso.js",
  "/js/foco/retrato.js",
  "/js/foco/tipica.js",
  "/js/foco/trilha.js",
  "/js/foco/ui-console.js",
  "/js/foco/ui-diagnostico.js",
  "/js/foco/ui-memoria.js",
  "/js/foco/ui-passos.js",
  "/js/foco/ui-ritmo.js",
  "/js/foco/ui-toasts.js",
  "/js/foco/ui-trilha.js",
  "/js/guia/conteudo.js",
  "/js/guia/main.js",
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
  "/js/lembretes/alarme.js",
  "/js/lembretes/avisos.js",
  "/js/lembretes/cfg.js",
  "/js/lembretes/core.js",
  "/js/lembretes/main.js",
  "/js/lib/abas-teclado.js",
  "/js/lib/agenda.js",
  "/js/lib/api.js",
  "/js/lib/aviso.js",
  "/js/lib/busca-tarefa.js",
  "/js/lib/cache-condicional.js",
  "/js/lib/cache-local.js",
  "/js/lib/concluir-tarefa.js",
  "/js/lib/cron-core.js",
  "/js/lib/datas.js",
  "/js/lib/desfazer.js",
  "/js/lib/deslizar.js",
  "/js/lib/dom.js",
  "/js/lib/editar-tarefa.js",
  "/js/lib/erro-humano.js",
  "/js/lib/erro.js",
  "/js/lib/estat.js",
  "/js/lib/exportar.js",
  "/js/lib/faixa-divida.js",
  "/js/lib/fila-sync.js",
  "/js/lib/formato.js",
  "/js/lib/graficos-mini.js",
  "/js/lib/ia-ui.js",
  "/js/lib/imperio.js",
  "/js/lib/impulso.js",
  "/js/lib/indicadores.js",
  "/js/lib/login.js",
  "/js/lib/ls.js",
  "/js/lib/meta-core.js",
  "/js/lib/portais-ui.js",
  "/js/lib/portais.js",
  "/js/lib/regressiva.js",
  "/js/lib/repeticao-ui.js",
  "/js/lib/repeticao.js",
  "/js/lib/resumo-semanal.js",
  "/js/lib/resumo.js",
  "/js/lib/roteiro.js",
  "/js/lib/rotina-dias.js",
  "/js/lib/semana-tarefas.js",
  "/js/lib/sessaoApp.js",
  "/js/lib/sincronizar.js",
  "/js/lib/tarefa-motor.js",
  "/js/lib/taxonomia.js",
  "/js/lib/trava-meta.js",
  "/js/lib/uso-merge.js",
  "/js/lib/uso-sync.js",
  "/js/lib/uso.js",
  "/js/lib/wake-lock.js",
  "/js/onboarding/checklist.js",
  "/js/pedal/abas/analises.js",
  "/js/pedal/abas/hoje.js",
  "/js/pedal/abas/metas.js",
  "/js/pedal/cache.js",
  "/js/pedal/config.js",
  "/js/pedal/dados.js",
  "/js/pedal/estado.js",
  "/js/pedal/formato.js",
  "/js/pedal/formulario.js",
  "/js/pedal/main.js",
  "/js/pedal/metaTempo.js",
  "/js/pedal/semana-progresso.js",
  "/js/pedal/sessao.js",
  "/js/pedal/sync.js",
  "/js/reino/cronica.js",
  "/js/reino/diario.js",
  "/js/reino/main.js",
  "/js/tarefas/abas/analises.js",
  "/js/tarefas/abas/dia.js",
  "/js/tarefas/abas/hoje.js",
  "/js/tarefas/abas/impulso.js",
  "/js/tarefas/abas/lote.js",
  "/js/tarefas/abas/manutencao.js",
  "/js/tarefas/abas/progresso.js",
  "/js/tarefas/abas/sugestoes.js",
  "/js/tarefas/acoes.js",
  "/js/tarefas/cache.js",
  "/js/tarefas/config.js",
  "/js/tarefas/dados.js",
  "/js/tarefas/edicao.js",
  "/js/tarefas/estado.js",
  "/js/tarefas/historico.js",
  "/js/tarefas/main.js",
  "/js/tarefas/novo.js",
  "/js/tarefas/ordem-core.js",
  "/js/tarefas/ordem.js",
  "/js/tarefas/placar-sync.js",
  "/js/tarefas/sessao.js",
  "/js/tarefas/sync.js",
  "/js/tarefas/ui.js",
  "/js/tempo/abas/analises.js",
  "/js/tempo/abas/banco.js",
  "/js/tempo/abas/historico.js",
  "/js/tempo/abas/hoje.js",
  "/js/tempo/abas/meses.js",
  "/js/tempo/abas/portais.js",
  "/js/tempo/abas/semanas.js",
  "/js/tempo/ajustes.js",
  "/js/tempo/api.js",
  "/js/tempo/aviso.js",
  "/js/tempo/banco-horas.js",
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
  "/js/tempo/impulso.js",
  "/js/tempo/main.js",
  "/js/tempo/metas.js",
  "/js/tempo/navegacao.js",
  "/js/tempo/periodo.js",
  "/js/tempo/registros.js",
  "/js/tempo/resumo.js",
  "/js/tempo/sessao.js",
  "/js/tempo/sync.js",
  "/js/tempo/ui.js",
  "/leitura.css",
  "/leitura.html",
  "/menu.js",
  "/pedal.css",
  "/pedal.html",
  "/reino.css",
  "/reino.html",
  "/tarefas.css",
  "/tarefas.html",
  "/tempo.css",
  "/tempo.html",
];
// <<< [sw-assets] fim do bloco gerado <<<

const pagina = (p) => {
  const k = String(p || "").replace(/\/+$/, "") || "/";
  const canon = { "/": "/foco", "/foco": "/foco", "/tarefas": "/tarefas", "/tempo": "/tempo", "/reino": "/reino", "/leitura": "/leitura", "/estudo": "/estudo", "/pedal": "/pedal", "/dados": "/dados" };
  return canon[k] || "/tarefas";
};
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

/* ====================== AGENDA DE AVISOS PROGRAMADOS ====================== */
// O app (lembretes e cronômetros) envia os horários já calculados no fuso local:
//   {type:"agenda-set", produtor:"lembrnetes", itens:[{chave,titulo,corpo,url,tag,atMs}]}
//   {type:"agenda-remove", produtor:"tempo-cronometro", chaves?:[...]}
//   {type:"badge-reset"}
// Os itens ficam em IndexedDB e o Service Worker mantém um timer em cadeia. É um
// REFORÇO de aviso (funciona com a página fechada apenas enquanto o navegador
// mantiver o Service Worker vivo e o aparelho ligado); a agenda do celular (.ics)
// continua sendo a rota garantida. Avisos vencidos demais (app fechado por horas)
// são silenciados, para não virar rajada ao reconectar.
const AG_DB = "meudia-agenda";
const AG_ITENS = "itens";
const AG_META = "meta";
const AG_ATRASO_MAX_MS = 2 * 3600 * 1000; // tolerância máxima para entregar um aviso vencido
let agDBPromise = null;
let agTimer = null;

function abrirAgDB() {
  if (!agDBPromise) {
    agDBPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(AG_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(AG_ITENS)) db.createObjectStore(AG_ITENS, { keyPath: "chave" });
          if (!db.objectStoreNames.contains(AG_META)) db.createObjectStore(AG_META, { keyPath: "k" });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }
  return agDBPromise;
}

function agTodos(db, loja) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(loja, "readonly");
      const req = tx.objectStore(loja).getAll();
      tx.oncomplete = () => resolve(req.result || []);
      tx.onerror = () => resolve([]);
    } catch { resolve([]); }
  });
}

function agPut(db, loja, valor) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(loja, "readwrite");
      tx.objectStore(loja).put(valor);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

function agDel(db, loja, chave) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(loja, "readwrite");
      tx.objectStore(loja).delete(chave);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

/** Substitui todos os itens de um produtor pelos novos (chamada única por refresh). */
async function agSubstituirProdutor(db, produtor, itens) {
  const antigos = await agTodos(db, AG_ITENS);
  for (const a of antigos) {
    if (a.produtor === produtor) await agDel(db, AG_ITENS, a.chave);
  }
  for (const it of itens) {
    if (!it || !it.chave) continue;
    await agPut(db, AG_ITENS, {
      chave: it.chave,
      produtor: produtor || "sem-produtor",
      titulo: String(it.titulo || "Meu Dia").slice(0, 80),
      corpo: String(it.corpo || "").slice(0, 180),
      url: typeof it.url === "string" && /^\//.test(it.url) ? it.url : "/tarefas",
      tag: it.tag ? String(it.tag) : undefined,
      atMs: Number(it.atMs) || 0,
    });
  }
}

async function agLimparProdutor(db, produtor) {
  const antigos = await agTodos(db, AG_ITENS);
  for (const a of antigos) {
    if (a.produtor === produtor) await agDel(db, AG_ITENS, a.chave);
  }
}

async function agApagarChaves(db, chaves) {
  for (const k of chaves || []) await agDel(db, AG_ITENS, k);
}

async function agMetaN(delta) {
  const db = await abrirAgDB();
  if (!db) return 0;
  const metas = await agTodos(db, AG_META);
  const atual = Number((metas.find((m) => m.k === "badge") || {}).n || 0) + delta;
  const seguro = Math.max(0, Math.min(atual, 99));
  await agPut(db, AG_META, { k: "badge", n: seguro });
  return seguro;
}

function agBroadcast(payload) {
  self.clients.matchAll({ type: "window" }).then((ws) => {
    ws.forEach((w) => { try { w.postMessage(payload); } catch {} });
  });
}

/** Dispara uma notificação e soma no badge do app (ícone com pontinho/contagem). */
async function agNotificar(it) {
  try {
    await self.registration.showNotification(it.titulo || "Meu Dia", {
      body: it.corpo || "",
      tag: it.tag || it.chave,
      icon: "/icon-192.png",
      vibrate: [120, 60, 120],
      data: { url: it.url || "/tarefas" },
    });
  } catch (e) {
    console.warn("[agenda] a notificação falhou:", e && e.message);
  }
  try {
    const n = await agMetaN(1);
    if (self.registration && self.registration.setAppBadge) await self.registration.setAppBadge(n);
  } catch {}
}

/** Marca como entregue e sai da agenda; avisa as páginas abertas para anotarem. */
async function agEncerrar(db, it, entregar) {
  await agDel(db, AG_ITENS, it.chave);
  if (entregar) await agNotificar(it);
  agBroadcast({ type: "agenda-disparado", chave: it.chave, produtor: it.produtor, titulo: it.titulo, corpo: it.corpo, url: it.url, entregue: !!entregar });
}

/** Processa vencidos e arma o timer para o próximo horário. */
async function agProcessar() {
  clearTimeout(agTimer);
  const db = await abrirAgDB();
  if (!db) return;
  let itens = await agTodos(db, AG_ITENS);
  const agora = Date.now();
  itens.sort((a, b) => a.atMs - b.atMs);
  for (const it of itens) {
    if (it.atMs > agora) continue;
    const atraso = agora - it.atMs;
    await agEncerrar(db, it, atraso <= AG_ATRASO_MAX_MS); // vence dentro da tolerância? entrega; senão, silencia
  }
  const futuros = (await agTodos(db, AG_ITENS)).filter((x) => x.atMs > Date.now());
  if (futuros.length) {
    const espera = Math.min(futuros[0].atMs - Date.now(), 2147483647);
    agTimer = setTimeout(() => { agProcessar().catch(() => {}); }, Math.max(1000, espera));
  }
}

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (!msg || !msg.type) return;
  const trabalho = (async () => {
    if (msg.type === "agenda-set") {
      const db = await abrirAgDB();
      if (db) { await agSubstituirProdutor(db, msg.produtor, Array.isArray(msg.itens) ? msg.itens : []); await agProcessar(); }
    } else if (msg.type === "agenda-remove") {
      const db = await abrirAgDB();
      if (db) {
        if (msg.produtor) await agLimparProdutor(db, msg.produtor);
        if (Array.isArray(msg.chaves)) await agApagarChaves(db, msg.chaves);
        await agProcessar();
      }
    } else if (msg.type === "badge-reset") {
      try {
        if (self.registration && self.registration.setAppBadge) await self.registration.setAppBadge(0);
        const db = await abrirAgDB();
        if (db) await agPut(db, AG_META, { k: "badge", n: 0 });
      } catch {}
    } else if (msg.type === "ping") {
      try { event.source && event.source.postMessage && event.source.postMessage({ type: "pong", versao: V }); } catch {}
    }
  })();
  event.waitUntil(trabalho.catch((e) => console.warn("[agenda]", e && e.message)));
});

// toque na notificação: foca o app (ou abre a página do lembrete)
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/tarefas";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => {
    const alvo = url.replace(/\/$/, "");
    const w = ws.find((x) => new URL(x.url).pathname.replace(/\/$/, "") === alvo);
    if (w) return w.focus();
    return ws.length && ws[0].navigate ? ws[0].navigate(url).then((x) => x && x.focus()) : clients.openWindow(url);
  }));
});
