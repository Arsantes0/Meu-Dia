// Arquivo e exportação (Fase 14 · Projeto Foco) — memória dos últimos 12 meses:
// linha do tempo mensal com os TOTAIS que a própria tela exibe (mesmas definições das áreas),
// marcos pessoais derivados dos dados reais e a montagem do texto exportado (.md).
// Regra central: "o arquivo confere com a tela" — os números vêm todos dos mesmos cálculos.

import { hojeBR, somaDias, fmt } from "../lib/datas.js";
import { sequenciasExtras } from "./analise.js";
import { maiorSaida, streakSemanas } from "../pedal/dados.js";

const num = (x) => Number(x) || 0;
const MESES_LABEL = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Chave AAAA-MM do mês anterior n passos (com rollover de ano). */
const mesAnterior = (anoMes, n) => {
  const [a, m] = anoMes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 - n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
const mesLabel = (ym) => {
  const [, m] = ym.split("-");
  return MESES_LABEL[Number(m) - 1];
};

/** Agrega TODOS os valores diários brutos por mês para as fontes conhecidas. */
function totaisPorMes(dados, meses) {
  const out = {};
  for (const ym of meses) out[ym] = { minTempo: 0, paginas: 0, minEstudo: 0, km: 0, tarefas: 0 };
  const emQual = (data) => {
    if (!data || data.length !== 10) return null;
    const ym = data.slice(0, 7);
    return out[ym] ? ym : null; // conta apenas meses dentro da janela
  };
  for (const r of ((dados.tempo && dados.tempo.registros) || [])) {
    if (!r || r.categoria === "Tela") continue;
    const ym = emQual(r.data); if (!ym) continue;
    out[ym].minTempo += num(r.minutos);
  }
  for (const s of ((dados.tempo && dados.tempo.sessoes) || [])) {
    const ym = emQual(s && s.data); if (!ym) continue;
    out[ym].paginas += num(s.paginas);
  }
  for (const s of ((dados.estudo && dados.estudo.sessoes) || [])) {
    const ym = emQual(s && s.data); if (!ym) continue;
    out[ym].minEstudo += num(s.minutos);
  }
  for (const t of ((dados.tarefas && dados.tarefas.tarefas) || [])) {
    if (!t || !t.ultima) continue;
    const ym = emQual(t.ultima); if (!ym) continue;
    out[ym].tarefas += 1; // cada tarefa conta uma única vez (na última conclusão)
  }
  for (const s of ((dados.pedal && dados.pedal.saidas) || [])) {
    const ym = emQual(s && s.data); if (!ym) continue;
    out[ym].km += num(s.distancia);
  }
  return out;
}

/** Meses da janela de 12 meses terminando no mês corrente (inclusive). */
export function mesesJanela(hoje) {
  const ini = hoje.slice(0, 7);
  const out = [];
  for (let k = 11; k >= 0; k--) out.push(mesAnterior(ini, k));
  return out;
}

/** Linha do tempo: um item por mês (mais recente primeiro) com rótulos prontos para exibição. */
export function linhaDoTempo(dados, hoje) {
  const meses = mesesJanela(hoje);
  const tot = totaisPorMes(dados, meses);
  const ativos = (ym) => Object.values(tot[ym]).reduce((a, b) => a + (b > 0 ? 1 : 0), 0);
  const ordenados = meses.slice().reverse();
  let melhorMes = null; // empates ficam com o mês mais recente (ordem desc da varredura)
  for (const ym of ordenados) if (!melhorMes || ativos(ym) > ativos(melhorMes)) melhorMes = ym;
  return ordenados.map((ym, i) => ({
    mes: ym,
    rotulo: mesLabel(ym) + "/" + ym.slice(2, 4),
    ...tot[ym],
    ativo: ativos(ym) > 0,
    destaque: ym === melhorMes && ativos(ym) > 0,
  }));
}

/** Marcos pessoais derivados dos DADOS REAIS (recordes anuais + primeiros registros). */
export function marcosPessoais(dados, hoje) {
  const extras = sequenciasExtras(dados, hoje);
  const marcos = [];
  const add = (icone, titulo, valor, detalhe) => {
    if (valor == null || valor <= 0) return;
    marcos.push({ icone, titulo, valor, detalhe });
  };
  const tempos = ((dados.tempo && dados.tempo.registros) || []).filter((r) => r.data && r.categoria !== "Tela");
  const sessAll = [...((dados.tempo && dados.tempo.sessoes) || []), ...((dados.estudo && dados.estudo.sessoes) || [])];
  const primeira = (listas) => {
    const ds = listas.map((x) => x.data).filter(Boolean).sort();
    return ds.length ? ds[0] : null;
  };
  const dpl = (n) => (n === 1 ? "dia seguido" : "dias seguidos");     // concordância honesta
  add("⏱️", "Maior sequência do ano (Tempo)", extras.tempo.melhor, `${dpl(extras.tempo.melhor)} com registro produtivo`);
  add("📚", "Maior sequência do ano (Leitura)", extras.leitura.melhor, `${dpl(extras.leitura.melhor)} com leitura`);
  add("🧠", "Maior sequência do ano (Estudo)", extras.estudo.melhor, `${dpl(extras.estudo.melhor)} com estudo`);
  add("🚲", "Maior sequência do ano (Pedal)", extras.pedal.melhor, extras.pedal.melhor === 1 ? "semana seguida com saída" : "semanas seguidas com saída");
  const pTempo = primeira(tempos), pLeitura = primeira((dados.tempo && dados.tempo.sessoes) || []), pEstudo = primeira((dados.estudo && dados.estudo.sessoes) || []);
  if (pTempo) add("🌱", "Primeiro registro produtivo", fmt(pTempo), "");
  if (pLeitura) add("📖", "Primeira sessão de leitura", fmt(pLeitura), "");
  if (pEstudo) add("✏️", "Primeira sessão de estudo", fmt(pEstudo), "");
  const somaAno = (lista, campo) => lista.reduce((t, x) => t + num(x[campo]), 0);
  const anos = hoje.slice(0, 4);
  const noAno = (lista) => lista.filter((x) => x.data && x.data.startsWith(anos));
  add("🧾", "Total do ano (Tempo produtivo)", Math.round(somaAno(noAno(tempos), "minutos")), "minutos registrados");
  add("📄", "Total do ano (Leitura)", Math.round(somaAno(noAno((dados.tempo && dados.tempo.sessoes) || []), "paginas")), "páginas lidas");
  add("⏳", "Total do ano (Estudo)", Math.round(somaAno(noAno((dados.estudo && dados.estudo.sessoes) || []), "minutos")), "minutos estudados");
  const saidasAno = noAno((dados.pedal && dados.pedal.saidas) || []);
  add("🚴", "Total do ano (Pedal)", Math.round(somaAno(saidasAno, "distancia") * 10) / 10, "km pedalados");
  const concluidasAno = ((dados.tarefas && dados.tarefas.tarefas) || []).filter((t) => t.ultima && t.ultima.startsWith(anos)).length;
  add("✅", "Total do ano (Tarefas)", concluidasAno, "tarefas concluídas");
  // Marcos do Pedal (antes ficavam também na página Pedal)
  const saidas = (dados.pedal && dados.pedal.saidas) || [];
  const dec = (n, c) => String(Math.round(n * 10 ** c) / 10 ** c).replace(".", ",");
  const mel = maiorSaida(saidas, "0000-01-01", hoje);
  if (mel && num(mel.distancia) > 0) add("🏆", "Maior saída (Pedal)", `${dec(num(mel.distancia), 1)} km`, `em ${fmt(mel.data)}`);
  let vel = null;
  for (const s of saidas) {
    const d = num(s.distancia), m = num(s.duracao);
    if (d >= 10 && m > 0 && (!vel || d / (m / 60) > vel.v)) vel = { v: d / (m / 60), s };
  }
  if (vel) add("⚡", "Melhor velocidade média (Pedal)", `${dec(vel.v, 2)} km/h`, `em ${fmt(vel.s.data)}`);
  const st = streakSemanas(saidas, num(dados.pedal?.meta?.semanaKm), hoje);
  if (st >= 2) add("🔥", "Sequência atual (Pedal)", st, "semanas batendo a meta");
  const pPedal = primeira(saidas);
  if (pPedal) add("🎯", "Primeira saída de pedal", fmt(pPedal), "");
  return marcos;
}

/** Monta o documento Markdown exportado — espelho fiel do que a tela mostra. */
export function montarMarkdown(dados, hoje) {
  const tl = linhaDoTempo(dados, hoje);
  const mk = marcosPessoais(dados, hoje);
  const L = [];
  L.push("# Meu Dia — Memória dos últimos 12 meses");
  L.push("");
  L.push(`Gerado em ${hoje.split("-").reverse().join("/")} · janela de ${tl[tl.length - 1].rotulo} a ${tl[0].rotulo}.`);
  L.push("");
  L.push("## Linha do tempo (totais por mês)");
  L.push("");
  L.push("| Mês | Tempo produtivo | Leitura | Estudo | Pedal | Tarefas |");
  L.push("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const m of tl) {
    L.push(`| ${m.rotulo} | ${Math.round(m.minTempo)} min | ${Math.round(m.paginas)} pág | ${Math.round(m.minEstudo)} min | ${(Math.round(m.km * 10) / 10)} km | ${m.tarefas} |`);
  }
  L.push("");
  L.push("## Marcos pessoais");
  L.push("");
  if (mk.length) {
    for (const m of mk) L.push(`- ${m.icone} **${m.titulo}** — ${typeof m.valor === "number" && m.valor % 1 !== 0 ? (Math.round(m.valor * 10) / 10) : m.valor}${m.detalhe ? " " + m.detalhe : ""}`);
  } else {
    L.push("- Ainda sem marcos registrados — eles aparecem conforme os dados existem.");
  }
  L.push("");
  L.push("---");
  L.push("");
  L.push("*Este é o mesmo conteúdo mostrado na página Foco (Arquivo). Os números seguem as mesmas definições das áreas: Tempo exclui Telas; Tarefas contam pela última conclusão.*");
  return L.join("\n");
}
