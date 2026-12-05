// Fim da contagem regressiva: aviso suave (faixa na tela + som baixo + vibração + notificação, o que estiver ligado).
// Vale para o cronômetro do Tempo e o do Estudo, em qualquer página. Cada sessão avisa uma vez só.
import { lerCfg } from "./cfg.js";
import { notificar, mostraAviso, somSuave, vibra } from "./avisos.js";

const CRONS = [["tempo_cron", "Tempo", "/tempo"], ["estudo_cron", "Estudo", "/estudo"]];
const lerJson = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

export function checaAlarmes() {
  for (const [chave, nome, url] of CRONS) {
    const c = lerJson(chave);
    if (!c || !(c.alvo > 0) || !c.t0 || c.pausado) continue;
    if (localStorage.getItem("tempo_logado") === "false") continue;
    const passou = (c.acc || 0) + Date.now() - c.t0, extra = passou - c.alvo;
    if (extra < 0) continue;
    const id = `${c.id || c.t0}:${c.alvo}`, marca = "alarme_feito_" + chave;
    if (localStorage.getItem(marca) === id) continue; // esta sessão já avisou
    try { localStorage.setItem(marca, id); } catch {}
    const min = Math.round(c.alvo / 60000), cfg = lerCfg();
    const texto = `O tempo combinado (${min} min) terminou. Você pode continuar ou encerrar quando quiser.`;
    mostraAviso("alarme-" + chave, texto, { url, botao: `Abrir ${nome}` });
    if (extra < 90000) { // só toca se o aviso é "de agora" (não ao reabrir o app muito depois)
      if (cfg.som) somSuave();
      if (cfg.vibra) vibra();
      notificar(`${nome}: tempo terminou`, "O tempo combinado acabou. Sem pressa: continue ou encerre.", url, "alarme-" + chave);
    }
  }
}
