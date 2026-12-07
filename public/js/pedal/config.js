// Constantes da página de Pedal.
export const R = "/api/pedal";
export const CACHE = "pedal_cache", ULT = "pedal_ult_gravacao";

// Tipos de pedal aceitos pela base (devem bater com TIPOS_PEDAL do src/colunas.js)
export const TIPOS = ["Estrada", "Mountain bike", "Trilha", "Indoor", "Deslocamento", "Competição"];
// Percepção subjetiva do esforço
export const PERCEPCOES = ["Leve", "Moderada", "Intensa"];

// Cores por tipo (usam a paleta existente; o verde é a identidade do Pedal)
export const COR_TIPO = {
  "Estrada": "var(--c-atividade)",
  "Mountain bike": "var(--c-leitura)",
  "Trilha": "var(--c-estudo)",
  "Indoor": "var(--warn)",
  Deslocamento: "var(--mute)",
  Competição: "var(--bad)",
};

// Janela padrão das análises (mesmo vocabulário das outras páginas)
export const JANELAS = [[7, "7 dias"], [30, "30 dias"], [90, "90 dias"], [0, "Tudo"]];
