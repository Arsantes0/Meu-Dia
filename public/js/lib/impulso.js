// Impulso: sequência de dias, comparação com a semana anterior e mensagens de incentivo.
// A parte de cálculo é pura (recebe dados, devolve números/textos); só o registro local usa localStorage.
//
// De onde vêm os números: cada tarefa guarda apenas a ÚLTIMA data em que foi feita. Por isso este
// aparelho também anota quantas tarefas você concluiu em cada dia (impulso_log). O painel usa, para
// cada dia, o maior valor entre as duas fontes — nunca fica abaixo do que o Notion já mostra.
//
// Sequência: o dia só conta com pelo menos 70% das tarefas que vencem hoje + atrasadas concluídas.
// Como o Notion não guarda o que estava pendente em cada dia, o aparelho anota o placar (impulso_dias).
import { somaDias } from "./datas.js";
import { ls } from "./ls.js";

const K_LOG = "impulso_log";
const K_REC = "impulso_recorde";
const MANTER_DIAS = 150;
const K_DIAS = "impulso_dias";        // { data: { f: feitas, t: total, x: [ids que não contam] } }
const K_DESDE = "impulso_meta_desde"; // primeiro dia em que a regra dos 70% valeu neste aparelho
const MANTER_PLACAR = 400;
export const META_PCT = 70;
const MARCOS = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];

// ---------- registro local (concluídas por dia) ----------
export function lerLog() {
  const v = ls.get(K_LOG, {});
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}
function gravarLog(log, hoje) {
  const corte = somaDias(hoje, -MANTER_DIAS);
  for (const d of Object.keys(log)) if (d < corte) delete log[d];
  ls.set(K_LOG, log);
}
export function registrar(hoje) {
  const log = lerLog();
  log[hoje] = (log[hoje] || 0) + 1;
  gravarLog(log, hoje);
}
export function desregistrar(hoje) {
  const log = lerLog();
  const n = Math.max(0, (log[hoje] || 0) - 1);
  if (n) log[hoje] = n; else delete log[hoje];
  gravarLog(log, hoje);
}
export const lerRecorde = () => Number(ls.get(K_REC, 0)) || 0;
export const gravarRecorde = (n) => ls.set(K_REC, n);

// ---------- placar do dia (meta de 70%) ----------
const objeto = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
export const lerDias = () => objeto(ls.get(K_DIAS, {}));

/** Marca (ou desmarca) uma conclusão de tarefa que não vencia até hoje (adiantada ou sem data): não entra na meta. */
export function marcarExtra(hoje, id, extra) {
  const dias = lerDias(), r = dias[hoje] || { f: 0, t: 0 };
  const x = (r.x || []).filter((i) => i !== id);
  if (extra) x.push(id);
  dias[hoje] = { ...r, x };
  ls.set(K_DIAS, dias);
}

/** Quantas concluídas garantem o dia (70% arredondado para cima). */
export const metaDoDia = (total) => Math.ceil((total * META_PCT) / 100);
export const faltamParaMeta = (feitas, total) => Math.max(0, metaDoDia(total) - feitas);

/** Placar de hoje: concluídas × (concluídas + em aberto que vencem hoje ou estão atrasadas). */
export function placarDoDia(tarefas, hoje, extras = []) {
  let feitas = 0, pendentes = 0;
  for (const t of tarefas || []) {
    if (t.ultima === hoje) { if (!extras.includes(t.id)) feitas++; }
    else if (t.status !== "Feito" && t.venc && t.venc <= hoje) pendentes++;
  }
  return { feitas, total: feitas + pendentes };
}

/** Cálculo puro do placar: devolve os dias com hoje atualizado e os anteriores completados com o que foi concluído depois. Não grava nada. */
export function calcularDias(tarefas, hoje, diasAntes) {
  const dias = {}, corte = somaDias(hoje, -MANTER_PLACAR);
  for (const [d, r] of Object.entries(diasAntes || {})) if (d >= corte) dias[d] = { ...r };
  for (const [d, r] of Object.entries(dias)) {
    if (d < hoje) {
      const n = (tarefas || []).filter((t) => t.ultima === d && !(r.x || []).includes(t.id)).length;
      r.f = Math.max(r.f, Math.min(n, r.t));
    }
  }
  const { feitas, total } = placarDoDia(tarefas, hoje, dias[hoje]?.x);
  dias[hoje] = { ...dias[hoje], f: feitas, t: total };
  return { dias, feitas, total };
}

/** Grava o placar de hoje e completa dias anteriores com o que foi concluído depois (outro aparelho, Casa, Notion). */
export function anotarDia(tarefas, hoje) {
  let desde = ls.get(K_DESDE, null);
  if (!desde) { desde = hoje; ls.set(K_DESDE, desde); }
  const { dias, feitas, total } = calcularDias(tarefas, hoje, lerDias());
  ls.set(K_DIAS, dias);
  return { dias, desde, feitas, total };
}

/**
 * Sequência de tarefas para outras páginas (Foco): mesma regra da página Tarefas (70% do que vence hoje + atrasadas),
 * mas SOMENTE LEITURA — não grava o placar, para uma lista incompleta nunca sobrescrever o que já foi anotado.
 * Devolve null quando este aparelho ainda não começou a anotar o placar (a página Tarefas nunca foi aberta).
 */
export function sequenciaDeTarefas(tarefas, hoje, { dias = lerDias(), log = lerLog(), desde = ls.get(K_DESDE, null) } = {}) {
  if (!desde || !Array.isArray(tarefas)) return null;
  const calc = calcularDias(tarefas, hoje, dias);
  const estados = estadoDias(porDia(tarefas, log), calc.dias, desde, hoje);
  const seq = sequencia(estados, hoje);
  return { ...seq, feitas: calc.feitas, total: calc.total, faltam: faltamParaMeta(calc.feitas, calc.total) };
}

/**
 * Situação de cada dia para a sequência: 1 = garantido, "livre" = nada vencia (não conta nem quebra),
 * ausente = não garantido. Antes de "desde" vale a regra antiga (1 tarefa), para não apagar o histórico.
 * Dias já vencidos SEM nenhum registro neste aparelho entram como livres: esquecer de abrir o app (ou usar
 * outro aparelho) não derruba a sequência acumulada. Datas com registro (mesmo abaixo da meta) são puladas —
 * elas seguem quebrando a sequência. Hoje fica fora do preenchimento (segue quebrável).
 */
export function estadoDias(m, dias, desde, hoje) {
  const e = {};
  for (const [d, n] of Object.entries(m)) if (d < desde && n > 0) e[d] = 1;
  for (const [d, r] of Object.entries(dias)) {
    if (d < desde) continue;
    if (!r.t) e[d] = "livre";
    else if (r.f >= metaDoDia(r.t)) e[d] = 1;
  }
  if (hoje && desde) {
    let d = somaDias(hoje, -1), passos = 0;
    while (d >= desde && passos++ < 730) {
      // só vira "livre" o dia que ninguém registrou nada (nem tarefas feitas, nem placar)
      if (!(d in e) && !(d in dias) && !(d in m)) e[d] = "livre";
      d = somaDias(d, -1);
    }
  }
  return e;
}

// ---------- sincronização do placar com o Notion (linha "__placar__" da base de tarefas) ----------
/** Estado bruto do placar local, no formato que vai para o servidor. */
export function estadoPlacarLocal() {
  const d = ls.get(K_DESDE, null);
  return { desde: typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null, dias: lerDias() };
}

/** Funde o placar vindo do Notion com o deste aparelho: máximos nos totais, união dos extras, início mais antigo. */
export function aplicarPlacarNuvem(placar) {
  if (!placar || typeof placar !== "object" || !placar.dias || typeof placar.dias !== "object") return false;
  const antes = JSON.stringify(estadoPlacarLocal());
  const diasLocais = lerDias(), dias = {};
  const chaveOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  const numOk = (v) => Number.isFinite(v) && v >= 0 && v <= 10000;
  for (const [d, r] of Object.entries(placar.dias)) {
    if (!chaveOk(d) || !r || typeof r !== "object") continue;
    dias[d] = {
      f: numOk(r.f) ? Math.round(r.f) : 0,
      t: numOk(r.t) ? Math.round(r.t) : 0,
      x: Array.isArray(r.x) ? [...new Set(r.x.filter((i) => typeof i === "string"))] : [],
    };
  }
  for (const [d, r] of Object.entries(diasLocais)) {
    const s = dias[d];
    const x = [...new Set([...((s && s.x) || []), ...(r.x || [])])];
    dias[d] = { // o que foi concluído em qualquer aparelho conta nos dois sentidos
      f: Math.max(s ? s.f : 0, r.f || 0),
      t: Math.max(s ? s.t : 0, r.t || 0),
      ...(x.length ? { x } : {}),
    };
  }
  for (const d of Object.keys(dias)) if (!dias[d].x || !dias[d].x.length) delete dias[d].x; // nenhum campo vazio é guardado
  const desdeLoc = estadoPlacarLocal().desde;
  const desdeServ = typeof placar.desde === "string" && /^\d{4}-\d{2}-\d{2}$/.test(placar.desde) ? placar.desde : null;
  const desde = desdeLoc && desdeServ ? (desdeLoc < desdeServ ? desdeLoc : desdeServ) : (desdeLoc || desdeServ);
  ls.set(K_DIAS, dias);
  if (desde) ls.set(K_DESDE, desde);
  return JSON.stringify(estadoPlacarLocal()) !== antes;
}

// ---------- cálculos ----------
/** Concluídas por dia = maior valor entre o registro local e a contagem de "última vez feita" das tarefas. */
export function porDia(tarefas, log) {
  const m = {};
  for (const t of tarefas || []) if (t && t.ultima) m[t.ultima] = (m[t.ultima] || 0) + 1;
  for (const [d, n] of Object.entries(log || {})) m[d] = Math.max(m[d] || 0, Number(n) || 0);
  return m;
}

/** Dias seguidos garantidos (dia "livre" é pulado). Se hoje ainda não garantiu, conta até ontem (a sequência segue viva até o fim do dia). */
export function sequencia(m, hoje) {
  const feitoHoje = m[hoje] > 0;
  let d = feitoHoje ? hoje : somaDias(hoje, -1), n = 0;
  while ((m[d] > 0 || m[d] === "livre") && n < 1000) { if (m[d] !== "livre") n++; d = somaDias(d, -1); }
  return { n, feitoHoje, emRisco: !feitoHoje && m[hoje] !== "livre" && n > 0 };
}

/** Maior sequência já registrada no mapa de dias. */
export function melhorSequencia(m) {
  const datas = Object.keys(m).filter((d) => m[d] > 0 || m[d] === "livre").sort();
  let melhor = 0, atual = 0, prev = null;
  for (const d of datas) {
    if (!prev || somaDias(prev, 1) !== d) atual = 0;
    if (m[d] !== "livre") atual++;
    if (atual > melhor) melhor = atual;
    prev = d;
  }
  return melhor;
}

/** Semana atual (segunda a domingo) × semana anterior, no mesmo ponto da semana. */
export function semana(m, hoje) {
  const dow = (new Date(hoje + "T00:00:00Z").getUTCDay() + 6) % 7; // 0 = segunda
  const ini = somaDias(hoje, -dow), iniAnt = somaDias(ini, -7);
  const dias = [];
  let atual = 0, anteriorAteAqui = 0, anteriorTotal = 0;
  for (let i = 0; i < 7; i++) {
    const data = somaDias(ini, i);
    const futuro = data > hoje;
    const n = futuro ? 0 : m[data] || 0;
    const ant = m[somaDias(iniAnt, i)] || 0;
    atual += n; anteriorTotal += ant;
    if (i <= dow) anteriorAteAqui += ant;
    dias.push({ data, n, ant, futuro, hoje: data === hoje });
  }
  return { dias, atual, anteriorAteAqui, anteriorTotal, delta: atual - anteriorAteAqui };
}

/** Minutos que faltam para a meia-noite em São Paulo (a sequência "vira" à meia-noite). */
export function minutosAteFimDoDia(agora = new Date()) {
  const partes = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(agora);
  const get = (t) => Number((partes.find((p) => p.type === t) || {}).value) || 0;
  return Math.max(1, 24 * 60 - ((get("hour") % 24) * 60 + get("minute")));
}
export function rotuloRestante(min) {
  if (min >= 60) { const m = min % 60; return Math.floor(min / 60) + "h" + (m ? String(m).padStart(2, "0") : ""); }
  return min + " min";
}

// ---------- mensagens (tom de parceiro: direto, caloroso, sem cobrança) ----------
const dias_ = (n) => (n === 1 ? "1 dia seguido" : n + " dias seguidos");
const tarefas_ = (n) => (n === 1 ? "1 tarefa" : n + " tarefas");

/** Frase principal do painel: diz o que fazer agora. */
export function mensagemPainel({ seq, feitas, total, restante }) {
  const faltam = faltamParaMeta(feitas, total);
  if (total === 0) return "Nada vencendo hoje nem atrasado. Dia livre: não conta nem quebra a sequência.";
  if (seq.emRisco) {
    return `Sua sequência de ${dias_(seq.n)} segue de pé até a meia-noite (faltam ${restante}). Conclua mais ${tarefas_(faltam)} para chegar a ${META_PCT}% e garantir o dia.`;
  }
  if (!seq.feitoHoje) return `Conclua ${tarefas_(faltam)} para chegar a ${META_PCT}% e começar uma sequência.`;
  if (feitas >= total) return `Dia fechado. Sequência de ${dias_(seq.n)} garantida. Aproveite o descanso.`;
  return `Sequência garantida hoje. Faltam ${tarefas_(total - feitas)} para fechar o dia.`;
}

/** Frase curta da comparação com a semana passada (no mesmo ponto da semana). */
export function fraseComparacao(sem) {
  const d = sem.delta;
  if (sem.anteriorTotal === 0) return "Esta é sua primeira semana com registro. A partir da próxima, você compete com você mesmo.";
  if (d > 0) return `${tarefas_(d)} à frente da semana passada. Mantenha o ritmo.`;
  if (d < 0) return `${tarefas_(-d)} atrás da semana passada, mas ainda dá para virar.`;
  return "Empatado com a semana passada neste ponto da semana.";
}

const POOL = ["Mais uma.", "Boa, assim mesmo.", "Ritmo bom.", "Um passo de cada vez.", "Você está construindo algo.", "Isso aí."];

/** Mensagem de comemoração logo após concluir uma tarefa. */
export function mensagemConclusao({ seq, feitas, total, sem }) {
  if (total > 0 && feitas >= total) return "Dia fechado! Tudo o que vencia até hoje está feito.";
  if (seq.feitoHoje && total > 0 && feitas === metaDoDia(total)) { // a conclusão que acabou de bater a meta
    if (MARCOS.includes(seq.n)) return `${dias_(seq.n)}. Marco alcançado, parabéns!`;
    if (seq.n >= 2) return `Sequência garantida: ${dias_(seq.n)}. Boa!`;
    return `Meta de ${META_PCT}% batida. Sua sequência começou!`;
  }
  if (sem && sem.anteriorTotal > 0 && sem.atual > sem.anteriorTotal && sem.atual - 1 <= sem.anteriorTotal) {
    return "Você já superou a semana passada inteira. Orgulho disso!";
  }
  const base = POOL[(feitas + (sem ? sem.atual : 0)) % POOL.length];
  const faltam = faltamParaMeta(feitas, total);
  if (faltam > 0) return `${base} Faltam ${tarefas_(faltam)} para garantir o dia.`;
  return total > feitas ? `${base} ${feitas} de ${total} hoje.` : base;
}
