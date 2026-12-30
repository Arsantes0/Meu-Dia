// Checklist de primeira vez ("Seu dia começa aqui"): um card discreto que aparece em
// todas as páginas enquanto houver passos por fazer, ligando as áreas vazias entre si.
// As conquistas são registradas pelas próprias ações do app (hooks em Tarefas, Tempo,
// Leitura e Estudo chamam window.registrarMarco) e ficam salvas neste aparelho. Nada é
// apagado ou alterado nos dados; o card pode ser fechado definitivamente em "Não agora".
(function () {
  const K_MARCOS = "ob_marcos";
  const K_OCULTO = "ob_oculto";
  const PASSOS = [
    { area: "tarefas", titulo: "Marcar a primeira tarefa", dica: "Abra Tarefas e conclua algo do seu dia.", url: "/tarefas" },
    { area: "tempo", titulo: "Registrar o primeiro tempo", dica: "No Tempo, inicie o cronômetro ou lance os minutos.", url: "/tempo" },
    { area: "leitura", titulo: "Começar um livro", dica: "Em Leitura, registre a primeira sessão de leitura.", url: "/leitura" },
    { area: "estudo", titulo: "Estudar um assunto", dica: "No Estudo, inicie o cronômetro de um assunto.", url: "/estudo" },
  ];

  function le(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function gravar(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }

  function lerMarcos() {
    try { return JSON.parse(le(K_MARCOS) || "{}") || {}; } catch { return {}; }
  }
  function salvarMarcos(m) { gravar(K_MARCOS, JSON.stringify(m)); }

  // ---------- celebração discreta ----------
  let toastEl = null;
  function celebrar(texto) {
    try {
      if (!toastEl) {
        toastEl = document.createElement("div");
        toastEl.className = "ob-toast";
        toastEl.setAttribute("role", "status");
        toastEl.setAttribute("aria-live", "polite");
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = texto;
      toastEl.classList.add("visivel");
      clearTimeout(celebrar._t);
      celebrar._t = setTimeout(() => toastEl && toastEl.classList.remove("visivel"), 3800);
    } catch {}
  }

  // ---------- renderização do card ----------
  function contarFeitos(m) { return PASSOS.reduce((n, p) => n + (m[p.area] ? 1 : 0), 0); }

  function desenhar(container) {
    if (le(K_OCULTO) === "1") return;
    const m = lerMarcos();
    const feitos = contarFeitos(m);
    if (feitos >= PASSOS.length) { // completou tudo: despedida silenciosa
      const jaDespediu = le("ob_despedida_vista");
      if (jaDespediu === "1") return;
      container.innerHTML = "";
      const card = document.createElement("section");
      card.className = "ob-card ob-feito";
      card.innerHTML = "<h3>Tudo pronto por aqui 🎉</h3><p>Você já deu os primeiros passos nas quatro áreas. Este checklist saiu de cena — aproveite o seu dia!</p>";
      container.appendChild(card);
      gravar("ob_despedida_vista", "1");
      return;
    }
    container.innerHTML = "";
    const card = document.createElement("details"); // recolhido: não empurra o conteúdo do dia
    card.className = "ob-card";
    card.setAttribute("aria-label", "Checklist de primeiros passos");
    const cab = document.createElement("summary");
    cab.textContent = "Seu dia começa aqui ";
    const conta = document.createElement("span");
    conta.textContent = `· ${feitos} de ${PASSOS.length} passos`;
    cab.appendChild(conta);
    card.appendChild(cab);
    const sub = document.createElement("p");
    sub.className = "mut";
    sub.textContent = "Cada passo fica marcado automaticamente.";
    card.appendChild(sub);
    const ul = document.createElement("ul");
    ul.className = "ob-passos";
    for (const p of PASSOS) {
      const li = document.createElement("li");
      const done = !!m[p.area];
      li.className = "ob-passo" + (done ? " feito" : "");
      const bolinha = document.createElement("span");
      bolinha.className = "ob-bolinha";
      bolinha.setAttribute("aria-hidden", "true");
      bolinha.textContent = done ? "✓" : "";
      li.appendChild(bolinha);
      const conteudo = document.createElement("span");
      conteudo.innerHTML = "<b></b>" + (done ? "" : "<a href='" + p.url + "'>" + p.dica + "</a>");
      conteudo.querySelector("b").textContent = p.titulo;
      li.appendChild(conteudo);
      ul.appendChild(li);
    }
    card.appendChild(ul);
    const rodape = document.createElement("div");
    rodape.className = "ob-acoes";
    const fechar = document.createElement("button");
    fechar.type = "button";
    fechar.className = "sec";
    fechar.textContent = "Não agora";
    fechar.onclick = () => { gravar(K_OCULTO, "1"); card.remove(); };
    rodape.appendChild(fechar);
    card.appendChild(rodape);
    container.appendChild(card);
  }

  function ondeInserir() {
    const calma = document.querySelector(".calma");
    if (calma && calma.parentNode) return calma.parentNode.insertBefore(document.createElement("div"), calma.nextSibling);
    const produtos = document.querySelector(".produtos");
    if (produtos && produtos.parentNode) return produtos.parentNode.insertBefore(document.createElement("div"), produtos.nextSibling);
    const app = document.getElementById("app") || document.querySelector("main");
    return app;
  }

  // expõe o gancho para os módulos das áreas
  window.registrarMarco = function (area) {
    const m = lerMarcos();
    if (m[area]) return; // já registrado: silencioso
    m[area] = Date.now();
    salvarMarcos(m);
    const passo = PASSOS.find((p) => p.area === area);
    celebrar(`Primeiro passo dado: ${passo ? passo.titulo : area} 🎉`);
    // atualiza o card aberto em qualquer página
    const container = document.currentScript && document.currentScript.__obBox;
    const alvo = container && container.isConnected ? container : null;
    Promise.resolve().then(() => {
      const boxes = document.querySelectorAll(".ob-box");
      boxes.forEach((b) => desenhar(b));
      if (!alvo) desenhaGlobal();
    });
  };
  window.__onboardDebug = () => ({ marcos: lerMarcos(), oculto: le(K_OCULTO) });

  function desenhaGlobal() {
    const box = ondeInserir();
    if (!box) return;
    box.classList.add("ob-box");
    box.__obBox = box;
    desenhar(box);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", desenhaGlobal);
  else desenhaGlobal();
})();
