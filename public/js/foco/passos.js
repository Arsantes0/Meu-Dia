// Próximos passos do Foco: cada item nasce de uma meta configurada ou de uma pendência real,
// e some quando é cumprido. Funções puras (sem DOM nem rede).
import { dias, somaDias, fmt } from "../lib/datas.js";
import { hm } from "../lib/formato.js";
import { FASES } from "../lib/roteiro.js";

const CATS = ["Estudo", "Leitura", "Atividade física"];
const METAS_PADRAO = { "Estudo": 60, "Leitura": 15, "Atividade física": 45 }; // as mesmas da página Tempo
const num = (v) => Number(v) || 0;
const diaSemana = (d) => new Date(d + "T12:00:00Z").getUTCDay(); // 0 = domingo

function periodos(hoje) {
  const seg = somaDias(hoje, -((diaSemana(hoje) + 6) % 7));
  const ano = hoje.slice(0, 4);
  const fimMes = new Date(Date.UTC(num(ano), num(hoje.slice(5, 7)), 0)).toISOString().slice(0, 10);
  return {
    semana: { ini: seg, fim: somaDias(seg, 6) },
    mes: { ini: hoje.slice(0, 8) + "01", fim: fimMes },
    ano: { ini: ano + "-01-01", fim: ano + "-12-31" },
  };
}

const somaEntre = (lista, campo, ini, fim) => lista.reduce((t, x) => (x.data >= ini && x.data <= fim ? t + num(x[campo]) : t), 0);

/** Texto de "quanto falta" num período, com ritmo necessário e atraso (mesma regra da página Leitura). */
function falta(meta, feito, p, hoje, f) {
  if (!(meta > 0) || feito >= meta) return null;
  const total = dias(p.ini, p.fim) + 1, d = dias(p.ini, hoje) + 1, restam = total - d + 1;
  const atraso = Math.ceil((meta / total) * (d - 1) - feito - 1e-6);
  return `faltam ${f(meta - feito)} de ${f(meta)} · ${f(Math.ceil((meta - feito) / restam))}/dia até ${fmt(p.fim)}` + (atraso > 0 ? ` · ${f(atraso)} atrás do ritmo` : "");
}

/** Igual a falta(), mas devolve também o % já cumprido (para a barra do cartão). */
function faltaP(meta, feito, p, hoje, f) {
  const t = falta(meta, feito, p, hoje, f);
  return t ? { t, p: Math.max(0, Math.min(100, Math.round((feito / meta) * 100))) } : null;
}
const pct = (feito, meta) => (meta > 0 ? Math.max(0, Math.min(100, Math.round((feito / meta) * 100))) : undefined);

const paginas = (n) => `${Math.ceil(n)} págs`;
const km = (n) => `${Math.round(n * 10) / 10} km`;
const NOME = { semana: "da semana", mes: "do mês", ano: "do ano" };

function tempo(dados, hoje, P, out) {
  const cfg = dados.tempo?.config;
  if (!cfg) return;
  const regs = dados.tempo.registros || [];
  for (const c of CATS) {
    const base = num(cfg.metas?.[c] ?? METAS_PADRAO[c]);
    const doCat = regs.filter((r) => r.categoria === c);
    const livre = num(cfg.semanas?.[c]), vezes = num(cfg.freq?.[c]);
    const metaDe = (d) => { const v = cfg.dias?.[c]?.[diaSemana(d)]; return num(v ?? base); };
    const derivada = (p) => {
      const n = dias(p.ini, p.fim) + 1;
      if (livre) return Math.round((livre * n) / 7);
      if (vezes) return Math.round((vezes * base * n) / 7);
      let t = 0; for (let d = p.ini; d <= p.fim; d = somaDias(d, 1)) t += metaDe(d);
      return t;
    };
    if (!livre && !vezes) {
      const meta = metaDe(hoje), feito = somaEntre(doCat, "minutos", hoje, hoje);
      if (feito < meta) out.dia.push({ t: `Tempo de ${c}: faltam ${hm(meta - feito)} para a meta de hoje (${hm(meta)}).`, href: "/tempo", p: pct(feito, meta) });
    }
    if (vezes) {
      let feitas = 0;
      for (let d = P.semana.ini; d <= hoje; d = somaDias(d, 1)) if (somaEntre(doCat, "minutos", d, d) >= base) feitas++;
      if (feitas < vezes) out.semana.push({ t: `Tempo de ${c}: faltam ${vezes - feitas} vez(es) de ${hm(base)} nesta semana (${feitas} de ${vezes}).`, href: "/tempo", p: pct(feitas, vezes) });
    } else {
      const f = faltaP(derivada(P.semana), somaEntre(doCat, "minutos", P.semana.ini, hoje), P.semana, hoje, hm);
      if (f) out.semana.push({ t: `Tempo de ${c}: ${f.t}.`, href: "/tempo", p: f.p });
    }
    for (const k of ["mes", "ano"]) {
      const meta = num(cfg.periodo?.[c]?.[k]) || derivada(P[k]);
      const f = faltaP(meta, somaEntre(doCat, "minutos", P[k].ini, hoje), P[k], hoje, hm);
      if (f) out[k].push({ t: `Tempo de ${c} (${NOME[k]}): ${f.t}.`, href: "/tempo", p: f.p });
    }
  }
}

function leitura(dados, hoje, P, out) {
  const cfg = dados.tempo?.config, lei = cfg?.leitura || {};
  const livros = dados.tempo?.livros || [], ses = dados.tempo?.sessoes || [];
  const lendo = livros.filter((l) => l.status === "Lendo");
  if (!cfg && !lendo.length) return;
  const metaDia = num(lei.dia) || num(cfg?.pag) || 20;
  const pagHoje = somaEntre(ses, "paginas", hoje, hoje);
  if (pagHoje < metaDia) {
    const livro = lendo[0] ? ` Continue “${lendo[0].titulo}”.` : "";
    out.dia.push({ t: `Leitura: faltam ${paginas(metaDia - pagHoje)} para a meta de hoje (${metaDia}).${livro}`, href: "/leitura", p: pct(pagHoje, metaDia) });
  }
  const metas = { semana: metaDia * 7, mes: num(lei.mes), ano: num(lei.ano) };
  for (const k of ["semana", "mes", "ano"]) {
    const f = faltaP(metas[k], somaEntre(ses, "paginas", P[k].ini, hoje), P[k], hoje, paginas);
    if (f) out[k].push({ t: `Leitura (páginas ${NOME[k]}): ${f.t}.`, href: "/leitura", p: f.p });
  }
  // prazos definidos por livro
  for (const l of lendo) {
    const prazo = lei.livros?.[l.id];
    if (!prazo || prazo.inicio > hoje) continue;
    const resta = num(l.paginas) - ses.reduce((t, s) => (s.livro === l.id ? t + num(s.paginas) : t), 0);
    if (resta <= 0) continue;
    const venceu = prazo.fim < hoje;
    const t = venceu ? `“${l.titulo}”: prazo venceu em ${fmt(prazo.fim)} e faltam ${paginas(resta)}.`
      : `“${l.titulo}”: faltam ${paginas(resta)} até ${fmt(prazo.fim)} (${paginas(resta / (dias(hoje, prazo.fim) + 1))}/dia).`;
    out[venceu || prazo.fim <= P.semana.fim ? "semana" : prazo.fim <= P.mes.fim ? "mes" : "ano"].push({ t, href: "/leitura" });
  }
}

function estudo(dados, hoje, P, out) {
  const assuntos = dados.estudo?.assuntos || [], ses = dados.estudo?.sessoes || [];
  const pend = assuntos.filter((a) => a.prox && a.prox <= hoje).length;
  if (pend) out.dia.push({ t: `Fazer ${pend} revisão(ões) em espera.`, href: "/estudo" });
  const aVencer = assuntos.filter((a) => a.prox && a.prox > hoje && a.prox <= P.semana.fim).length;
  if (aVencer) out.semana.push({ t: `${aVencer} revisão(ões) vencem até domingo.`, href: "/estudo" });

  const materia = Object.fromEntries(assuntos.map((a) => [a.id, a.materia]));
  for (const [m, meta] of Object.entries(dados.tempo?.config?.estudo?.semana || {})) {
    const feito = somaEntre(ses.filter((s) => materia[s.assunto] === m), "minutos", P.semana.ini, hoje);
    const f = faltaP(num(meta), feito, P.semana, hoje, hm);
    if (f) out.semana.push({ t: `${m}: ${f.t}.`, href: "/estudo", p: f.p });
  }

  // roteiro do mestrado: fase em andamento (no mês) ou a próxima (no ano)
  if (!dados.estudo) return;
  const datas = dados.tempo?.config?.estudo?.mestrado?.datas || {};
  const fase = FASES.map((f) => ({ ...f, ...datas[f.nome] })).find((f) => hoje <= f.fim);
  if (!fase) return;
  const naFase = assuntos.filter((a) => a.prazo && a.prazo >= fase.ini && a.prazo <= fase.fim);
  const abertos = naFase.filter((a) => !(a.status === "Dominado" || (a.metaItens > 0 && num(a.feitos) >= a.metaItens))).length;
  const semCadastro = fase.itens.filter(([titulo]) => !assuntos.some((a) => String(a.titulo || "").trim().toLowerCase() === titulo.toLowerCase())).length;
  const faltam = abertos + semCadastro;
  if (!faltam) return;
  if (hoje >= fase.ini) out.mes.push({ t: `Mestrado, fase “${fase.nome}”: ${faltam} item(ns) pendente(s) até ${fmt(fase.fim)}.`, href: "/estudo" });
  else out.ano.push({ t: `Mestrado, fase “${fase.nome}”: começa em ${dias(hoje, fase.ini)} dia(s), com ${faltam} item(ns) a cumprir.`, href: "/estudo" });
}

function pedal(dados, hoje, P, out) {
  const meta = dados.pedal?.meta || {}, saidas = dados.pedal?.saidas || [];
  const metas = { semana: num(meta.semanaKm), mes: num(meta.mesKm), ano: num(meta.anoKm) };
  for (const k of ["semana", "mes", "ano"]) {
    const f = faltaP(metas[k], somaEntre(saidas, "distancia", P[k].ini, hoje), P[k], hoje, km);
    if (f) out[k].push({ t: `Pedal (${NOME[k]}): ${f.t}.`, href: "/pedal", p: f.p });
  }
}

function tarefas(dados, hoje, P, out, pendentes) {
  const abertas = (dados.tarefas?.tarefas || []).filter((t) => t.status !== "Feito");
  const vencidas = abertas.filter((t) => t.venc && t.venc < hoje);
  const primeira = (pendentes.tarefas || [])[0];
  if (vencidas.length) out.dia.push({ t: `${vencidas.length} tarefa(s) vencida(s)${primeira ? ` · comece por “${primeira.nome}”` : ""}.`, href: "/tarefas" });
  const deHoje = abertas.filter((t) => t.venc === hoje).length;
  if (deHoje) out.dia.push({ t: `${deHoje} tarefa(s) vencem hoje.`, href: "/tarefas" });
  const meuDia = abertas.filter((t) => t.meuDia === hoje && t.ultima !== hoje).length;
  if (meuDia) out.dia.push({ t: `${meuDia} item(ns) pendente(s) no Meu dia.`, href: "/tarefas" });
  const semana = abertas.filter((t) => t.venc && t.venc > hoje && t.venc <= P.semana.fim).length;
  if (semana) out.semana.push({ t: `${semana} tarefa(s) vencem até domingo.`, href: "/tarefas" });
  const rotina = (pendentes.rotinas || [])[0];
  if (rotina) out.semana.push({ t: `Coloque “${rotina.nome}” de volta no trilho — ${rotina.det.toLowerCase()}.`, href: rotina.href });
  const mes = abertas.filter((t) => t.venc && t.venc > hoje && t.venc > P.semana.fim && t.venc <= P.mes.fim).length;
  if (mes) out.mes.push({ t: `${mes} tarefa(s) vencem até ${fmt(P.mes.fim)}, depois desta semana.`, href: "/tarefas" });
}

export function montarPassos(dados, hoje, pendentes = {}) {
  const P = periodos(hoje), out = { dia: [], semana: [], mes: [], ano: [] };
  tarefas(dados, hoje, P, out, pendentes);
  estudo(dados, hoje, P, out);
  leitura(dados, hoje, P, out);
  tempo(dados, hoje, P, out);
  pedal(dados, hoje, P, out);
  return out;
}
