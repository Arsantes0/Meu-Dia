// Constantes da página de Tarefas.
export const R = "/api/tarefas"; // rotas de tarefas no Worker único
export const ATRASO_LEVE = 7; // até 7 dias de atraso = amarelo; acima = vermelho
export const EM_BREVE = 3; // "vencendo em breve" = de hoje até daqui a 3 dias
export const REPETE = [["Única", ""], ["Diária", "1"], ["Semanal", "7"], ["Mensal", "30"]];
export const CACHE = "tarefas_cache", ULT = "tarefas_ult_gravacao";
export const STATUS = ["A fazer", "Fazendo", "Feito"], PRIORIDADES = ["Alta", "Média", "Baixa"];

// Manutenção = repete a cada 7 dias ou mais. Rotina = repete a cada 1 a 6 dias.
export const MIN_MANUT = 7;

export const ESCOPOS_AN = [["todas", "Todas"], ["pontuais", "Pontuais"], ["rotina", "Rotina (1–6d)"], ["manut", "Manutenção (7d+)"]];

export const PERIODOS = [["Semanal", 7], ["Quinzenal", 15], ["Mensal", 30], ["Trimestral", 90], ["Semestral", 180], ["Anual", 365]];

export const MODOS_ORDEM = [["prioridade", "Prioridade"], ["venc", "Vencimento"], ["andamento", "Em andamento"], ["tipo", "Tipo"], ["nome", "Nome (A–Z)"], ["manual", "Manual"]];
export const LS_ORD = "tarefas_ordem_modo", LS_MAN = "tarefas_ordem_manual";
