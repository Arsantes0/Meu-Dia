// Constantes da página de Pedal.
export const R = "/api/pedal";
export const CACHE = "pedal_cache", ULT = "pedal_ult_gravacao";

// Percepção subjetiva do esforço (escala 1 a 10)
export const PERCEPCOES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];

// O que o corpo costuma sentir em cada nível
export const SENSACOES = {
  1: "Muito leve: respiração como em repouso, pernas soltas, nenhum cansaço.",
  2: "Leve: respiração calma, dá até para cantar; músculos quase sem esforço.",
  3: "Confortável: respiração um pouco mais funda, conversa fácil; pernas aquecendo.",
  4: "Moderado leve: respiração perceptível, ainda conversa bem; leve trabalho nas coxas.",
  5: "Moderado: respiração mais rápida, frases completas; pernas trabalhando, cansaço controlado.",
  6: "Um pouco puxado: fala em frases curtas; coxas esquentando, cansaço começa a aparecer.",
  7: "Puxado: respiração forte, poucas palavras por vez; músculos ardendo um pouco, exige concentração.",
  8: "Muito puxado: ofegante, quase sem conversar; pernas ardendo e pesadas, vontade de reduzir.",
  9: "Quase máximo: muito ofegante, só uma palavra ou outra; ardência intensa, aguenta pouco tempo.",
  10: "Máximo: sem fôlego para falar; pernas travando, exaustão, não dá para sustentar.",
};

// Janela padrão das análises (mesmo vocabulário das outras páginas)
export const JANELAS = [[7, "7 dias"], [30, "30 dias"], [90, "90 dias"], [0, "Tudo"]];
