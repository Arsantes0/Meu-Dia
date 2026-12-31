// Cartão "Portais" da aba Hoje do Tempo.
import { porDia } from "../dados.js";
import { S, renderizar } from "../estado.js";
import { desenhar, enviar, sincronizar } from "../../lib/portais-ui.js";
import { $ } from "../../lib/dom.js";
import { hojeBR } from "../../lib/datas.js";

let sincronizado = false;
document.addEventListener("tempo:dados", () => {
  if (sincronizado || !S.banco) return;
  sincronizado = true;
  sincronizar(porDia(), S.banco.desde);
});
document.addEventListener("portais:mudou", () => renderizar());
$("portal-criar").addEventListener("click", () => enviar({ acao: "criar", a: $("portal-area").value, d: $("portal-data").value || hojeBR(), m: $("portal-min").value, v: $("portal-valor").value, n: $("portal-nome").value }));
$("portal-q-salvar").addEventListener("click", () => enviar({ acao: "ajustes", q: Number($("portal-q").value) }));
$("portal-pausa").addEventListener("click", () => enviar({ acao: "pausa", off: true }));
$("portal-retomar").addEventListener("click", () => enviar({ acao: "pausa", off: false }));

export function renderPortais(mp) {
  desenhar($("portais-lista"), mp, S.banco?.desde || hojeBR(), true);
}
