// Textos do passo a passo e do glossário. Mudar o texto do app? É só editar aqui.
export const PASSOS = [
  { t: "Bem-vindo(a)", p: ["O app tem seis áreas, no menu do topo. Use uma de cada vez, só quando fizer sentido:"],
    l: ["Foco: o resumo do dia e o próximo passo.", "Tarefas: o que fazer hoje. As da casa ficam em Todas, no filtro “🏠 Casa”.", "Tempo: registrar quanto tempo você dedicou a cada coisa.", "Leitura e Estudo: sessões com cronômetro e metas.", "Pedal: seus pedais e metas em km."] },
  { t: "Comece pela aba “Hoje”", p: ["Em Tarefas, a aba “Hoje” mostra só o que vence hoje ou ficou pendente, com a próxima ação em destaque. O resto fica em grupos fechados: toque na seta para abrir.", "“Pendente” é só uma informação de que a data passou. Não é falha, e você pode remarcar ou pular sem culpa."] },
  { t: "Você controla quanta informação vê", p: ["Logo abaixo do menu há botões que ajustam a tela ao seu jeito:"],
    l: ["Só o essencial: esconde números, gráficos e abas de análise.", "Ocultar contagens: esconde pendências em número e sequências de dias.", "Ajuda e aparência: tamanho do texto, espaçamento e animações."] },
  { t: "Avisos e lembretes (opcionais)", p: ["No botão 🔔 Lembretes você liga lembretes diários e escolhe se quer som, vibração ou notificação. Tudo começa desligado.", "No cronômetro, escolha “Contagem regressiva” para ver o tempo acabando. Em segundo plano, o app pode avisar pelo sistema; se o aparelho suspender tudo, a garantia é a agenda do celular — o painel gera um arquivo para ela."] },
  { t: "Sempre dá para voltar aqui", p: ["A faixa no topo diz se tudo foi salvo (“Tudo salvo”, “Salvando…” ou “Sem conexão”). Sem conexão, o app guarda as alterações e tenta enviar sozinho quando a rede voltar — nada se perde nem se duplica. Se algo falhar, a tela volta ao que era e o app avisa com calma.", "Este passo a passo e o significado das palavras do app ficam sempre no botão “Ajuda e aparência”."] },
];

export const GLOSSARIO = [
  ["Hoje", "Aba de Tarefas com o que você separou para o dia (botão ＋ Meu dia). É a tela para começar."],
  ["Uma vez só", "Tarefa que não se repete."],
  ["Rotina", "Tarefa que se repete a cada 1 a 6 dias."],
  ["Manutenção", "Tarefa que se repete a cada 7 dias ou mais (limpezas, revisões, contas)."],
  ["Pendente", "A data passou e a tarefa ainda não foi feita. É informação, não falha."],
  ["Grupos fechados", "Listas escondidas atrás de uma seta (como “Concluídas hoje” ou “Próximas”). Toque para abrir ou fechar."],
  ["Meta por dia / N× por semana", "No Tempo, você escolhe: bater um mínimo de minutos todo dia, ou cumprir N dias por semana."],
  ["Sequência", "Quantos dias (ou semanas) seguidos você bateu a meta. Em Tempo › Ajustes dá para tolerar faltas por semana."],
  ["Folga", "Dia com meta 0. Não quebra a sequência."],
  ["Contagem regressiva", "Cronômetro que mostra o tempo que falta, e não o que passou."],
  ["Revisão", "No Estudo, rever um assunto já estudado. Depois você diz como foi, e o app agenda a próxima."],
];
