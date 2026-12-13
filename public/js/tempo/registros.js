// Gravação otimista de registros: criar, somar no registro do dia (em fila) e unificar repetidos.
import { chamar } from "./api.js";
import { aviso } from "./aviso.js";
import { achaDoDia, ehTmp, semNome } from "./dados.js";
import { rotulo } from "./datas.js";
import { S, renderizar } from "./estado.js";
import { fimGravacao, inicioGravacao, novoTmp, salvaCache } from "./sync.js";

export async function criarRegistro(v) {
  const tmp = novoTmp(v);
  inicioGravacao(); S.registros.push(tmp); renderizar();
  try {
    const d = await chamar("/api/registro", v, "POST");
    S.registros = S.registros.map((r) => (r.id === tmp.id ? d.registro : r)); salvaCache(); window.registrarMarco?.("tempo");
    if (d.avisoLivro && sessionStorage.getItem("av_livro") !== "1") { try { sessionStorage.setItem("av_livro", "1"); } catch {} aviso(d.avisoLivro, false); }
  } catch (e) {
    S.registros = S.registros.filter((r) => r.id !== tmp.id);
    if (!e.login) S.recarregar = true; // confere no servidor se chegou a gravar
    throw e;
  } finally { fimGravacao(); renderizar(); }
}
const pendSoma = new Map(); // "data|categoria" -> minutos ainda não confirmados pelo servidor
// Cada toque em +tempo é uma ação independente. Sem um identificador próprio, dois toques
// iguais (+60/+60) gerariam a mesma chave de idempotência e o segundo seria descartado como
// repetição — era por isso que o total parava de subir. Retries da MESMA operação continuam
// usando a chave original (guardada na fila) e seguem protegidos contra duplicação.
let seqTentativa = 0;
export function somarTempo(v) {
  const k = v.data + "|" + v.categoria;
  v = { ...v, tentativaId: `${Date.now()}-${++seqTentativa}` };
  let loc = achaDoDia(v);
  if ((loc ? loc.minutos : 0) + v.minutos > 1440) return Promise.reject(new Error(`o total de ${v.categoria} em ${rotulo(v.data)} passaria de 1440 min`));
  inicioGravacao();
  if (!loc) { loc = { id: "tmp:" + ++S.seqTmp, nome: "", categoria: v.categoria, data: v.data, minutos: 0 }; S.registros.push(loc); }
  loc.minutos += v.minutos; loc.salvando = true;
  pendSoma.set(k, (pendSoma.get(k) || 0) + v.minutos);
  renderizar();
  const op = S.filaSoma.then(() => executaSoma(v, k));
  S.filaSoma = op.catch(() => {});
  return op;
}
async function executaSoma(v, k) {
  const baixa = () => { const r = (pendSoma.get(k) || 0) - v.minutos; if (r > 0) pendSoma.set(k, r); else pendSoma.delete(k); return Math.max(0, r); };
  try {
    const alvo = achaDoDia(v);
    const d = alvo && !ehTmp(alvo)
      ? await chamar("/api/registro/somar", { id: alvo.id, minutos: v.minutos, tentativaId: v.tentativaId }, "POST")
      : await chamar("/api/registro", { ...v, somar: true }, "POST");
    const resta = baixa(), l = achaDoDia(v);
    const novo = { ...d.registro, minutos: d.registro.minutos + resta, ...(resta ? { salvando: true } : {}) };
    S.registros = S.registros.map((r) => (r === l ? novo : r));
    if (!resta) salvaCache();
  } catch (e) {
    baixa();
    const l = achaDoDia(v);
    if (l) {
      l.minutos -= v.minutos;
      if (l.minutos <= 0 && ehTmp(l)) S.registros = S.registros.filter((r) => r !== l);
      else if (!pendSoma.has(k)) l.salvando = false;
    }
    if (!e.login) S.recarregar = true;
    throw e;
  } finally { fimGravacao(); renderizar(); }
}
// Junta os registros repetidos que já existem (sem nome, mesma data e categoria)
export async function unificar() {
  inicioGravacao();
  let total = 0, ignorados = 0;
  try {
    // Cada rodada da unificação é uma operação nova; sem esse identificador todas as chamadas
    // teriam corpo {} e a mesma chave de idempotência — só a primeira unificaria de fato.
    const rodada = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    for (let i = 0; i < 20; i++) {
      const d = await chamar("/api/registro/mesclar", { rodada, passo: i }, "POST");
      total += d.arquivados; ignorados = d.ignorados;
      if (!d.restantes || !d.arquivados) break;
    }
    aviso(total ? `${total} registro(s) repetido(s) unificado(s) ✅` + (ignorados ? ` (${ignorados} grupo(s) ignorado(s): somariam mais de 1440 min)` : "") : "Nada para unificar: não há registros repetidos no mesmo dia e categoria.", true);
  } catch (e) { if (!e.login) aviso("Não concluiu a unificação: " + e.message, false); }
  finally { S.recarregar = true; fimGravacao(); }
}

// Quantos grupos de registros repetidos do mesmo dia/categoria existem (para o aviso na lista)
export function contarRepetidos() {
  const g = {};
  for (const r of S.registros) {
    if (r.externo || r.livro || !semNome(r)) continue; // com livro: não unifica (tem sessão vinculada)
    const k = r.data + "|" + r.categoria;
    g[k] = (g[k] || 0) + 1;
  }
  return Object.values(g).filter((n) => n > 1).length;
}
