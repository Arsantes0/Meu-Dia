// Ações do usuário que gravam no servidor (concluir, desfazer, pular, Meu dia, excluir).
import { R } from "./config.js";
import { porId, troca } from "./dados.js";
import { D, S, anterior, anunciar, fecharEdicao, renderizar } from "./estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "./sync.js";
import { fmt, somaDias } from "../lib/datas.js";
import { proximaDe } from "../lib/repeticao.js";
import { mostrarErro } from "../lib/erro.js";
import { celebrar, desfazerRegistro, registrarConclusao } from "./abas/impulso.js";
import { marcarExtra, registrar } from "../lib/impulso.js";

export async function concluir(id) {
  const t = porId(id); if (!t || t.pend) return;
  const antes = { ultima: t.ultima, venc: t.venc, status: t.status };
  // mesma regra do servidor, aplicada na hora
  const baseRep = t.venc && t.venc > D.hoje ? t.venc : D.hoje; // por dia da semana: conta do vencimento se foi feita antes da hora
  const previsto = t.repete ? { ultima: D.hoje, venc: proximaDe(t, baseRep), status: "A fazer" }
    : t.ciclo > 0 ? { ultima: D.hoje, venc: somaDias(D.hoje, t.ciclo), status: "A fazer" } : { ultima: D.hoje, status: "Feito" };
  const extra = !(t.venc && t.venc <= D.hoje); // adiantada ou sem data: não entra na meta dos 70%
  marcarExtra(D.hoje, id, extra);
  inicioGravacao(); troca(id, { ...t, ...previsto, pend: true }); registrarConclusao(); renderizar(); celebrar();
  try {
    const r = await chamar(R + "/concluir", { id });
    anterior.set(id, r.anterior); troca(id, r.tarefa); window.registrarMarco?.("tarefas");
    anunciar(r.tarefa.status === "Feito" ? `Concluída: ${t.nome}` : `Concluída: ${t.nome} — volta ${r.tarefa.venc ? fmt(r.tarefa.venc) : "em breve"}`);
  } catch (e) { troca(id, t); marcarExtra(D.hoje, id, false); desfazerRegistro(); falhaGravacao(`concluir "${t.nome}"`, e); }
  finally { fimGravacao(); }
}
export async function desfazer(id) {
  const t = porId(id), p = anterior.get(id); if (!t || t.pend) return;
  if (!p) return mostrarErro("O desfazer deste item não está disponível. Ajuste a data em Editar.");
  const eraHoje = t.ultima === D.hoje; // desfazer uma conclusão de hoje tira ela da contagem do dia
  inicioGravacao(); troca(id, { ...t, ...p, pend: true }); if (eraHoje) desfazerRegistro(); renderizar();
  try {
    await chamar(R + "/restaurar", { id, ...p });
    troca(id, { ...t, ...p }); anterior.delete(id);
    anunciar(`Desfeita: ${t.nome}`);
  } catch (e) { troca(id, t); if (eraHoje) registrar(D.hoje); falhaGravacao(`desfazer "${t.nome}"`, e); }
  finally { fimGravacao(); }
}
export async function pular(id) {
  const t = porId(id); if (!t || t.pend) return;
  const base = t.venc && t.venc > D.hoje ? t.venc : D.hoje;
  const novaData = proximaDe(t, base);
  inicioGravacao(); anterior.delete(id);
  troca(id, { ...t, venc: novaData, status: "A fazer", ...(t.meuDia === undefined ? {} : { meuDia: null }), pend: true }); renderizar();
  try {
    const r = await chamar(R + "/pular", { id });
    troca(id, r.tarefa);
    anunciar(`Pulada: ${t.nome} — próxima em ${fmt(r.tarefa.venc || novaData)}`);
  } catch (e) { troca(id, t); falhaGravacao(`pular "${t.nome}"`, e); }
  finally { fimGravacao(); }
}

export async function marcarDia(id, incluir) {
  const t = porId(id); if (!t || t.pend) return;
  inicioGravacao(); troca(id, { ...t, meuDia: incluir ? D.hoje : null, ...(t.ordem === undefined ? {} : { ordem: null }), pend: true }); renderizar();
  try {
    const r = await chamar(R + "/meudia", { id, incluir });
    troca(id, r.tarefa);
    anunciar(incluir ? `Adicionada ao Meu dia: ${t.nome}` : `Tirada do Meu dia: ${t.nome}`);
  } catch (e) { troca(id, t); falhaGravacao("atualizar o Meu dia (" + t.nome + ")", e); }
  finally { fimGravacao(); }
}
export async function excluir(id) {
  const t = porId(id);
  const botoes = S.formAtual ? S.formAtual.querySelectorAll("button") : [];
  botoes.forEach((b) => (b.disabled = true));
  inicioGravacao();
  try {
    await chamar(R + "/excluir", { id });
    D.tarefas = D.tarefas.filter((x) => x.id !== id); anterior.delete(id); fecharEdicao();
    anunciar(t ? `Excluída: ${t.nome}` : "Tarefa excluída.");
  } catch (e) { botoes.forEach((b) => (b.disabled = false)); if (!e.login) { S.recarregar = true; mostrarErro(e); } }
  finally { fimGravacao(); }
}

// Edição rápida de um único campo direto da lista (prioridade, data…).
export async function ajustar(id, campo, valor) {
  const t = porId(id); if (!t || t.pend) return;
  inicioGravacao(); troca(id, { ...t, [campo]: valor, pend: true }); renderizar();
  try {
    const r = await chamar(R + "/editar", { id, [campo]: valor });
    troca(id, r.tarefa);
  } catch (e) { troca(id, t); falhaGravacao(`alterar ${campo} de "${t.nome}"`, e); }
  finally { fimGravacao(); }
}
