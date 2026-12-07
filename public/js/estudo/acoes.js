// Ações do usuário que gravam no servidor.
import { METAK, R } from "./config.js";
import { D, S, renderizar } from "./estado.js";
import { chamar, op, trocaAssunto } from "./sync.js";
import { mostrarErro } from "../lib/erro.js";

export const registrarSessao = (assunto, minutos, data, tipo, nota) => op(async () => {
  const r = await chamar(R + "/sessao", { assunto, minutos, data, tipo, ...(nota ? { nota } : {}) }, "POST");
  D.sessoes.push({ id: "tmp:" + ++S.seqTmp, assunto, data, minutos: Math.round(minutos), tipo, nota: nota || null });
  trocaAssunto(r.assunto); S.recarregar = true;
  window.registrarMarco?.("estudo");
  if (r.aviso) setTimeout(() => mostrarErro(r.aviso), 0); // depois do fim da gravação, que limpa avisos antigos
});
// avaliação da revisão: grava uma sessão de Revisão com a nota; o servidor calcula a data da próxima
export const avaliarRevisao = (a, nota, min) => { S.avalId = null; return registrarSessao(a.id, Math.max(0, Math.round(min || 0)), D.hoje, "Revisão", nota); };
export const apagarSessao = (id) => op(async () => { await chamar(R + "/sessao?id=" + id, null, "DELETE"); D.sessoes = D.sessoes.filter((s) => s.id !== id); S.recarregar = true; });
const avisa = (r) => { if (r.aviso) setTimeout(() => mostrarErro(r.aviso), 0); }; // depois do fim da gravação, que limpa avisos antigos
export const mudarAssunto = (id, campos) => op(async () => { const r = await chamar(R + "/assunto", { id, ...campos }, "PATCH"); trocaAssunto(r.assunto); avisa(r); });
export const novoAssunto = (campos) => op(async () => { const r = await chamar(R + "/assunto", campos, "POST"); D.assuntos.push(r.assunto); S.recarregar = true; avisa(r); });
// Meta por contagem: +1 / −1 aparece na hora; o servidor recebe o valor final
export const contarItem = (a, delta) => {
  const x = D.assuntos.find((y) => y.id === a.id); if (!x) return false;
  x.feitos = Math.max(0, (x.feitos || 0) + delta); renderizar();
  const n = x.feitos;
  return op(async () => { avisa(await chamar(R + "/assunto", { id: a.id, feitos: n }, "PATCH")); });
};
// Metas semanais por matéria e autoavaliações: PUT { semana?, barema? } (ficam na configuração sincronizada)
export const salvarCfg = (parte) => op(async () => { await chamar(R + "/cfg", parte, "PUT"); D.cfg = { ...(D.cfg || {}), ...parte }; S.recarregar = true; });
export const apagarAssunto = (id) => op(async () => { await chamar(R + "/assunto?id=" + id, null, "DELETE"); D.assuntos = D.assuntos.filter((a) => a.id !== id); S.recarregar = true; });

// A meta diária é a mesma da página Tempo (configuração sincronizada, definida na página Tempo); o valor local serve só de reserva offline.
export async function carregaMeta() {
  try {
    const r = await chamar("/api/config"); const m = r.config?.metas?.["Estudo"];
    if (m > 0) { S.metaDia = m; try { localStorage.setItem(METAK, String(m)); } catch {} renderizar(); }
  } catch {}
}
