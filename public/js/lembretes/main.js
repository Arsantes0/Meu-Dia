// Lembretes (painel 🔔 na faixa de ajustes) + avisos de fim de tempo. Carregado em todas as páginas.
// Limite honesto: com o app FECHADO só a agenda do celular avisa (arquivo .ics). Com ele aberto ou instalado em segundo plano, avisa daqui.
import { checaAlarmes } from "./alarme.js";
import { gravaCfg, gravaFeito, lerCfg, lerFeitos } from "./cfg.js";
import { dataLocal, devidos, gerarIcs, horaValida } from "./core.js";
import { mostraAviso, notificar, notificarTesteLocal, somSuave, vibra } from "./avisos.js";
import { h } from "../lib/dom.js";
import { notificarTeste, publicarPlano } from "../lib/agenda.js";
import { lerPref, lerSnapshot, proximoAgendamento, salvarPref, publicarResumo, limparResumo } from "../lib/resumo-semanal.js";

// ---------- verificação periódica ----------
function checaLembretes() {
  if (localStorage.getItem("tempo_logado") === "false") return;
  const agora = new Date(), cfg = lerCfg();
  for (const { l, atrasoMin } of devidos(cfg.lista, agora, lerFeitos())) {
    gravaFeito(l.id, dataLocal(agora));
    const quando = l.hora + (atrasoMin > 10 ? ` (o app estava fechado)` : "");
    mostraAviso("lembrete-" + l.id, `Lembrete das ${quando}: ${l.texto || "Gerente de Tempo"}`, { url: l.url, botao: "Abrir" });
    if (atrasoMin <= 10) { // só toca quando é "de agora"
      if (cfg.som) somSuave();
      if (cfg.vibra) vibra();
      notificar("Lembrete · " + l.hora, l.texto || "Gerente de Tempo", l.url, "lembrete-" + l.id);
    }
  }
}
function tick() { try { checaAlarmes(); checaLembretes(); } catch {} }
setInterval(tick, 1000 * 5);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { tick(); republishPlano(); } });
window.addEventListener("focus", tick);
window.addEventListener("storage", (e) => { if (e.key === "lembretes_cfg") tick(); });
tick();

// Mantém a agenda do Service Worker alinhada aos lembretes deste aparelho: publica
// o plano dos próximos dias quando algo muda e de tempos em tempos (nunca fica velho).
function republishPlano() {
  try { publicarPlano(lerCfg().lista).catch(() => {}); } catch {}
}
setInterval(republishPlano, 30 * 60 * 1000);
window.addEventListener("storage", (e) => { if (e.key === "lembretes_cfg") republishPlano(); });
republishPlano();

// ---------- painel ----------
function baixar(texto, nome, tipo) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo })), a = document.createElement("a");
  a.href = url; a.download = nome; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const novoId = () => "l" + Math.random().toString(36).slice(2, 8);

function statusNotificacao() {
  if (!("Notification" in window)) return "Este navegador não mostra notificações. Os avisos aparecem só dentro do app.";
  if (Notification.permission === "granted") return "Notificações ligadas neste aparelho.";
  if (Notification.permission === "denied") return "Notificações bloqueadas. Para liberar, mude a permissão do site nas configurações do navegador.";
  return "Notificações desligadas. No iPhone, só funcionam com o app instalado na tela inicial.";
}

let dlg = null;
function abrir() {
  if (!dlg) { dlg = h("dialog", { class: "lembretes", "aria-labelledby": "lem-tit" }); document.body.append(dlg); dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); }
  desenha();
  if (!dlg.open) dlg.showModal();
}
function desenha() {
  const cfg = lerCfg(), salva = () => { gravaCfg(cfg); republishPlano(); };
  const linha = (l) => h("div", { class: "lem-linha" },
    h("input", { type: "checkbox", checked: l.ativo ? "" : false, "aria-label": "Lembrete ligado", onchange: (e) => { l.ativo = e.target.checked; salva(); } }),
    h("input", { type: "time", value: l.hora, "aria-label": "Hora do lembrete", onchange: (e) => { if (horaValida(e.target.value)) { l.hora = e.target.value; salva(); } else e.target.value = l.hora; } }),
    h("input", { type: "text", class: "lem-texto", value: l.texto, maxlength: "80", placeholder: "O que lembrar", "aria-label": "Texto do lembrete", onchange: (e) => { l.texto = e.target.value.trim(); salva(); } }),
    h("button", { type: "button", "aria-label": "Remover lembrete", onclick: () => { cfg.lista = cfg.lista.filter((x) => x !== l); salva(); desenha(); } }, "Remover"),
    h("select", { class: "lem-dias", "aria-label": "Dias do lembrete", onchange: (e) => { l.dias = e.target.value; salva(); } },
      h("option", { value: "todos", selected: l.dias === "todos" ? "" : false }, "Todos os dias"),
      h("option", { value: "semana", selected: l.dias === "semana" ? "" : false }, "Segunda a sexta")));
  const opcao = (id, rotulo, chave) => h("div", { class: "lem-opcao" },
    h("input", { type: "checkbox", id, checked: cfg[chave] ? "" : false, onchange: (e) => { cfg[chave] = e.target.checked; salva(); } }),
    h("label", { for: id }, rotulo));
  const status = h("p", { role: "status" }, statusNotificacao());
  dlg.replaceChildren(h("div", { class: "lem-corpo" },
    h("h2", { id: "lem-tit" }, "🔔 Lembretes e avisos"),
    h("p", {}, "Você escolhe o que quer receber. Tudo começa desligado e fica só neste aparelho."),
    h("h3", {}, "Lembretes diários"),
    h("div", { class: "lem-lista" }, cfg.lista.map(linha)),
    h("div", { class: "lem-acoes" },
      h("button", { type: "button", onclick: () => { if (cfg.lista.length < 12) { cfg.lista.push({ id: novoId(), ativo: true, hora: "12:00", texto: "", dias: "todos", url: "/tarefas" }); salva(); desenha(); } } }, "+ Adicionar lembrete")),
    h("h3", {}, "Como avisar"),
    opcao("lem-som", "Som suave (também no fim da contagem regressiva)", "som"),
    opcao("lem-vibra", "Vibração (em aparelhos que têm)", "vibra"),
    opcao("lem-notif", "Notificação, quando o app estiver em segundo plano", "notif"),
    status,
    h("div", { class: "lem-acoes" },
      h("button", { type: "button", onclick: async () => {
        if (!("Notification" in window)) return;
        try { await Notification.requestPermission(); } catch {}
        status.textContent = statusNotificacao();
        if (Notification.permission === "granted") {
          const okLocal = await notificarTesteLocal("Notificações ligadas ✅", "Se você viu isto, os avisos do app chegam neste aparelho.", "/tarefas");
          status.textContent = okLocal
            ? "Notificações liberadas — enviei um teste agora."
            : "Permissão concedida. Se o teste não aparecer em instantes, confira as configurações do aparelho.";
        }
      } }, "Ativar notificações"),
      h("button", { type: "button", class: "sec", onclick: async () => {
        notificarTeste("Teste de notificação", "Se você viu isto, os avisos do app estão funcionando neste aparelho.", "/tarefas");
        let mensagem = "Teste enviado: se aparecer uma notificação, está tudo certo.";
        if (Notification.permission === "granted") {
          const okLocal = await notificarTesteLocal("Teste de notificação", "Se você viu isto, os avisos do app estão funcionando neste aparelho.", "/tarefas");
          if (okLocal) mensagem = "Teste enviado pelos dois caminhos (imediato e agendado).";
        } else {
          mensagem = "Ainda sem permissão: toque antes em “Ativar notificações”.";
        }
        status.textContent = mensagem;
      } }, "Testar notificação")),
    h("h3", {}, "Resumo semanal"),
    h("p", {}, "Uma notificação opcional aos domingos à noite resume os registros da semana."),
    h("div", { class: "lem-acoes" },
      h("label", { class: "chk" },
        h("input", { type: "checkbox", ...(lerPref() ? { checked: true } : {}), onchange: async (ev) => {
          const on = ev.target.checked;
          salvarPref(on);
          try {
            if (on) { await publicarResumo("Seu resumo da semana está pronto 📊"); status.textContent = "Resumo semanal ligado. Próximo envio: domingo, 20h30."; }
            else { await limparResumo(); status.textContent = "Resumo semanal desligado."; }
          } catch { status.textContent = "Não foi possível ajustar o resumo semanal neste aparelho."; }
        } }),
        h("span", {}, "Ligar o resumo semanal")),
      h("button", { type: "button", class: "sec", onclick: async () => {
        const snap = lerSnapshot();
        await notificarTeste("Resumo semanal (teste)", snap && snap.corpo ? snap.corpo : "Os dados desta semana vão aparecer aqui.", "/tempo");
        status.textContent = "Teste enviado: procure a notificação em instantes.";
      } }, "Enviar teste agora")),
    h("p", { class: "mut" }, lerPref() ? "Status: ligado · envios estimados todo domingo, 20h30." : "Status: desligado."),
    h("h3", {}, "Para avisar com o app fechado"),
    h("p", {}, "Com o app aberto ou em segundo plano, os lembretes podem tocar pelo próprio sistema: o app programa os horários no navegador. Se o aparelho suspender tudo, a rota garantida continua sendo a agenda do celular — baixe o arquivo abaixo e abra no seu calendário. Os lembretes ligados viram eventos repetidos, com alarme na hora certa."),
    h("div", { class: "lem-acoes" },
      h("button", { type: "button", class: "principal", onclick: () => {
        const ativos = cfg.lista.filter((l) => l.ativo);
        if (!ativos.length) { status.textContent = "Ligue pelo menos um lembrete (a caixinha à esquerda) para gerar o arquivo."; return; }
        baixar(gerarIcs(cfg.lista), "lembretes-gerente-de-tempo.ics", "text/calendar;charset=utf-8");
        status.textContent = "Arquivo baixado. Abra-o para adicionar à agenda. Se mudar os lembretes aqui, baixe de novo.";
      } }, "Baixar para a agenda (.ics)")),
    h("div", { class: "lem-acoes" }, h("button", { type: "button", onclick: () => dlg.close() }, "Fechar"))));
}

// botão na faixa de ajustes (criada pelo comum.js, que roda antes deste módulo)
const btns = document.querySelector(".calma-btns");
if (btns) {
  const b = h("button", { type: "button", class: "chip", title: "Lembretes e avisos de fim de tempo", onclick: abrir }, "🔔 Lembretes");
  btns.append(b);
}
