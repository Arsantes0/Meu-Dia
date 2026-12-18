// Planejamento do estado de uma tarefa após conclusão — a MESMA regra do servidor,
// compartilhada entre Casa e Tarefas (evita que cada página replique a regra e divirja).
import { somaDias } from "./datas.js";
import { proximaDe } from "./repeticao.js";

/** Devolve o próximo estado { ultima, venc, status } depois de concluir a tarefa hoje. */
export function aposConclusao(t, hoje) {
  const baseRep = t.venc && t.venc > hoje ? t.venc : hoje; // por dia da semana: conta do vencimento se foi feita antes da hora
  return t.repete ? { ultima: hoje, venc: proximaDe(t, baseRep), status: "A fazer" }
    : t.ciclo > 0 ? { ultima: hoje, venc: somaDias(hoje, t.ciclo), status: "A fazer" }
    : { ultima: hoje, status: "Feito" };
}
