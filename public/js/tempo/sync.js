// Carregamento dos dados e controle das gravações em andamento.
import { aplicarConfig } from "./ajustes.js";
import { chamar } from "./api.js";
import { msg, msgAtual } from "./aviso.js";
import { DIAS_BUSCA } from "./config.js";
import { ehTmp } from "./dados.js";
import { addDias, hojeStr } from "./datas.js";
import { S, renderizar } from "./estado.js";
import { ls } from "../lib/ls.js";

export const salvaCache = () => ls.set("tempo_cache", S.registros.filter((r) => !ehTmp(r)).map(({ salvando, ...r }) => r)); // não guarda registro novo sem confirmação
export const inicioGravacao = () => { S.pendentes++; S.versao++; };
export function fimGravacao() {
  S.pendentes--; S.versao++;
  if (!S.pendentes && S.recarregar) { S.recarregar = false; carregar(); }
}
window.addEventListener("beforeunload", (e) => { if (S.pendentes) { e.preventDefault(); e.returnValue = ""; } });
export const novoTmp = (v) => ({ ...v, id: "tmp:" + ++S.seqTmp });
export async function carregar() {
  const marca = S.versao;
  try {
    const desde = addDias(hojeStr(), -DIAS_BUSCA);
    const fresco = Date.now() - ls.get("tempo_ult_gravacao", 0) < 60000 ? "&fresco=1" : ""; // pula o cache do servidor logo após gravar
    const d = await chamar("/api/tudo?desde=" + desde + fresco); // uma só chamada: registros, configuração, estante e sessões
    if (S.pendentes) { S.recarregar = true; return; }        // volta a carregar quando a gravação terminar
    if (marca !== S.versao) return carregar();             // houve gravação no meio: a resposta está velha
    S.registros = d.registros;
    salvaCache();
    aplicarConfig(d.config);
    if (d.livros) { S.leitura = { livros: d.livros, sessoes: d.sessoes || [] }; ls.set("leitura_cache", S.leitura); }
    try { document.dispatchEvent(new CustomEvent("tempo:dados")); } catch {}
    const novo = d.leitura?.erro ? "📚 Leitura não carregou: " + d.leitura.erro : "";
    if (novo || msgAtual() === S.msgCarga) msg(novo, "warn");
    S.msgCarga = novo;
  } catch (e) {
    if (!e.login) { S.msgCarga = "Mostrando dados em cache. (" + e.message + ")"; msg(S.msgCarga, "warn"); }
  }
  renderizar();
}
