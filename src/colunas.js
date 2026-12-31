// Nomes das colunas do Notion e listas de valores aceitos. Se renomear uma coluna na sua base, ajuste aqui.
// ====== AJUSTE AQUI os nomes das colunas da sua base ======
export const P = {
  titulo: "Nome",          // coluna de título (title)
  categoria: "Categoria",  // select: Estudo / Leitura / Atividade física / Tela / Assistir
  data: "Data",            // date
  minutos: "Minutos",      // number
  livro: "Livro",          // opcional: título do livro vinculado ao tempo de leitura
  paginas: "Páginas lidas",// opcional: páginas anotadas junto ao registro
};
// Categorias aceitas (devem ser iguais às do site)
export const CATEGORIAS = ["Estudo", "Leitura", "Atividade física", "Tela", "Assistir"];
export const PROD = ["Estudo", "Leitura", "Atividade física"];
// ===========================================================

// ----- Crônica do reino (card no Tempo). Variável: DB_CRONICA -----
export const PC = { titulo: "Nome", data: "Data", relato: "Relato", capitulo: "Capítulo", origem: "Origem", estabilidade: "Estabilidade", portal: "Portal" };

export const STATUS_LIVRO = ["Quero ler", "Lendo", "Lido"];

// ----- Diário de leitura: traz as sessões de leitura (minutos) para a categoria Leitura -----
// Variáveis: DB_LEITURA_SESSOES (obrigatória para ativar) e DB_LEITURA_LIVROS (opcional, para mostrar o título do livro)
export const PL = {
  data: "Data", minutos: "Minutos", paginas: "Páginas lidas", livro: "Livro", sessTitulo: "Nome", // sessões
  livroTitulo: "Título", autor: "Autor", totalPag: "Páginas", status: "Status", nota: "Nota",     // livros
};

// ----- configurações (metas etc.) guardadas no Notion, numa linha especial "__config__" -----
export const PFX = "__config__";

// ----- Estudo: assuntos (com revisões espaçadas) e sessões de estudo -----
// Variáveis: DB_ESTUDO_ASSUNTOS e DB_ESTUDO_SESSOES (as duas são necessárias para ativar o /estudo)
export const PE = {
  titulo: "Título", materia: "Matéria", status: "Status", meta: "Meta (min)", prazo: "Prazo", prox: "Próxima revisão", revs: "Revisões", // assuntos
  intervalo: "Intervalo (dias)", facil: "Facilidade",                                                                                      // assuntos (desempenho nas revisões; opcionais)
  metaItens: "Meta (itens)", feitos: "Itens feitos", unidade: "Unidade",                                          // assuntos (meta por contagem; opcionais)
  sTitulo: "Nome", sData: "Data", sMin: "Minutos", sAssunto: "Assunto", sTipo: "Tipo", sNota: "Desempenho",                                    // sessões (Desempenho é opcional)
};

export const STATUS_ESTUDO = ["A estudar", "Estudando", "Revisando", "Dominado"], TIPOS_ESTUDO = ["Estudo", "Revisão", "Fichamento", "Escrita", "Simulado", "Prática oral"];

// ====== TAREFAS: base unificada "Tarefas unificadas" (site em /tarefas, API em /api/tarefas/*) ======
// Variável: DB_TAREFAS (ID da base). Opcional: DS_TAREFAS (ID do data source, pula a busca automática)
export const PT = { nome: "Tarefa", tipo: "Tipo", comodo: "Cômodo", prioridade: "Prioridade", ciclo: "Ciclo (dias)", repete: "Repetição", ultima: "Última conclusão", venc: "Vencimento", status: "Status", meuDia: "Meu dia", ordem: "Ordem do dia", rotina: "Ordem da rotina", rotinaDias: "Ordem da rotina (dias)" };

export const STATUS_T = ["A fazer", "Fazendo", "Feito"];

export const PRIORIDADES = ["Alta", "Média", "Baixa"];

// ====== PEDAL: base própria de saídas de bicicleta (site em /pedal, API em /api/pedal/*) ======
// Variável: DB_PEDAL (ID da base "Pedal"). Opcional: DS_PEDAL (ID do data source, pula a busca automática)
export const PD = {
  titulo: "Nome",              // título (texto da saída; gerado automaticamente se não informado)
  data: "Data",                // date
  tipo: "Tipo",                // select (campo legado; vazio quando não informado)
  dist: "Distância (km)",      // number
  dur: "Duração (min)",        // number
  fc: "FC média (bpm)",        // número (opcional)
  cad: "Cadência média (rpm)", // número (opcional)
  elev: "Elevação (m)",        // número (opcional) ganho de elevação da saída
  bike: "Bicicleta",           // texto (opcional)
  perc: "Percepção",           // select (PERCEPCOES_PEDAL; opcional)
  notas: "Notas",              // texto (opcional)
};

// TIPOS_PEDAL saiu do app (v88): a coluna "Tipo" da base virou campo legado de leitura;
// o formulário não pede mais tipo e nenhuma validação é feita sobre ela.
const TIPOS_PEDAL_LEGADO = ["Estrada", "Mountain bike", "Trilha", "Indoor", "Deslocamento", "Competição"];
export const PERCEPCOES_PEDAL = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
