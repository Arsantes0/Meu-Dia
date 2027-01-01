// Página Reino: império, indicadores, portais e crônica. Ponto de entrada (carregado como módulo).
import { carregarCronica, renderCronica } from "./cronica.js";
import { atualizarDiario } from "./diario.js";
import { desenhar, enviar, sincronizar } from "../lib/portais-ui.js";
import { encerrarSessao, mostrarFormLogin, tentarEntrar } from "../lib/login.js";
import { $, h } from "../lib/dom.js";
import { hojeBR } from "../lib/datas.js";

let mp = {}, desde = null;
const aviso = (...filhos) => $("app").replaceChildren(h("div", { class: "card" }, ...filhos));
const pintar = () => { if (desde) { desenhar($("portais-lista"), mp, desde, true); renderCronica(); atualizarDiario(); } };
document.addEventListener("portais:mudou", pintar);

function login(erro) {
  $("reino").hidden = true;
  mostrarFormLogin(async (ev) => {
    const r = await tentarEntrar(ev);
    if (r?.ok) iniciar(); else if (r) login(r.erro);
  });
  if (erro) $("app").append(h("p", { class: "erro", role: "alert" }, erro));
}

async function iniciar() {
  aviso("Carregando…");
  let d;
  try {
    const r = await fetch("/api/tudo", { credentials: "same-origin" });
    if (r.status === 401) return login();
    if (!r.ok) throw new Error();
    d = await r.json();
  } catch { return aviso("Não foi possível carregar o reino agora. Confira a conexão e toque em Atualizar."); }
  mp = {};
  for (const x of d.registros) { mp[x.data] ??= {}; mp[x.data][x.categoria] = (mp[x.data][x.categoria] || 0) + (x.minutos || 0); }
  desde = d.config?.banco?.desde || null;
  if (!desde || desde > hojeBR()) {
    desde = null;
    return aviso(h("p", {}, "O reino começa com o banco de horas ativado."), h("a", { href: "/tempo" }, "Ativar no Tempo"));
  }
  $("app").replaceChildren();
  window.marcarAtualizacao?.();
  $("reino").hidden = false;
  await sincronizar(mp, desde, d.config.banco, d.config.periodo);
  carregarCronica(mp, desde);
  atualizarDiario();
}

// o campo "Valor" só vale para Tela
const ajustarValor = () => { $("portal-valor").parentElement.hidden = $("portal-area").value !== "Tela"; };
$("portal-area").addEventListener("change", ajustarValor);
ajustarValor();
$("portal-criar").addEventListener("click", () => enviar({ acao: "criar", a: $("portal-area").value, d: $("portal-data").value || hojeBR(), m: $("portal-min").value, v: $("portal-valor").value, n: $("portal-nome").value }));
$("portal-q-salvar").addEventListener("click", () => enviar({ acao: "ajustes", q: Number($("portal-q").value) }));
$("portal-pausa").addEventListener("click", () => enviar({ acao: "pausa", off: true }));
$("portal-retomar").addEventListener("click", () => enviar({ acao: "pausa", off: false }));
$("recarregar").addEventListener("click", () => location.reload());
$("sair").addEventListener("click", async () => { await encerrarSessao(); login(); });

$("data").textContent = new Date(hojeBR() + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
iniciar();
