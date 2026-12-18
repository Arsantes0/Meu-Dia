// Núcleo de metas por período — cálculo único compartilhado por Tempo e Leitura (Lote B1).
// Regra canônica desde a V149: “o que falta” dividido pelos “dias restantes (contando hoje)”, arredondado para cima.
// É pura: recebe datas em ISO (AAAA-MM-DD) e números; não toca DOM, Notion nem armazenamento local.

const DIA_MS = 86400000;
// Dias civis como inteiros (fuso neutro — nada de conversão de horário de verão).
const diaNum = (iso) => Date.parse(iso + "T00:00:00Z") / DIA_MS;

/**
 * Plano de um período: distribui a meta igualmente pelos dias e diz quanto falta,
 * o quanto está recuperável (atraso) ou acima do ritmo, projeção e ritmo necessário.
 * @param {{ini:string, fim:string, meta:number, feito:number, hoje:string}} o
 * @returns {object} plano com todos os campos usados pelas duas telas
 */
export function planoDePeriodo(o) {
  const ini = String(o.ini), fim = String(o.fim), hoje = String(o.hoje);
  const meta = Number(o.meta) || 0, feito = Number(o.feito) || 0;
  const total = Math.floor(diaNum(fim) - diaNum(ini)) + 1;                      // dias do período (inclusive)
  const passou = hoje > fim, futuro = hoje < ini;
  const d = passou ? total : futuro ? 0 : Math.floor(diaNum(hoje) - diaNum(ini)) + 1; // dias corridos (inclui hoje)
  const diasRest = passou ? 0 : futuro ? total : total - d + 1;                 // dias que restam (inclui hoje)
  const q = meta / total, eps = 1e-6;
  const e1 = passou ? meta : q * d, e0 = passou ? meta : q * Math.max(0, d - 1);
  const atrasado = Math.max(0, Math.ceil(e0 - feito - eps));                    // para recuperar o ritmo do plano
  const acima = Math.max(0, Math.floor(feito - e1 + eps));                      // além do ritmo do plano
  const falta = Math.max(0, meta - feito);
  return {
    ini, fim, meta, feito, total, d, passou, futuro, diasRest, q, e0, e1, atrasado, acima, falta,
    hojeFalta: !atrasado && !acima && feito < e1 ? Math.ceil(e1 - feito - eps) : 0,
    // O que falta, dividido pelos dias que restam (contando hoje) — mesmo padrão que corrigiu o bug da sugestão 1 (V149).
    porDia: diasRest ? Math.ceil(falta / diasRest) : null,
    proj: d > 0 && !passou ? Math.round((feito / d) * total) : null,
  };
}
