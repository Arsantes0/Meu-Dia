# Changelog — Meu Dia

Registro completo por versão (mais recente primeiro). O resumo enxuto vive no `README.md`.

### V234 · Portais pelas tarefas pendentes e pelas metas do mês e do ano (01/01/2027)

- Área com meta de mês ou de ano ganha um portal diário com o que falta dividido pelos dias restantes (vale o maior dos dois), limitado ao dobro da meta do dia. Ele substitui o sorteio semanal dessa área; folga e pausa continuam valendo.
- Com tarefas vencidas, de hoje ou no Meu dia, aparece o “Portal de tarefas” no Foco e no Reino. Não é salvo nem dá XP. Service Worker vai a **v256**.

Arquivos: public/js/lib/portais.js, public/js/lib/portais-ui.js, public/js/foco/portais.js, public/js/reino/main.js, public/js/tempo/abas/portais.js, public/sw.js, CHANGELOG.md, test/portais-metas.test.mjs.

### V233 · A dívida abre fendas que crescem com o tempo (01/01/2027)

- Com o banco negativo, o Sistema abre portais pequenos (fendas de 15 min): 1 no primeiro dia, 2 no segundo, até 4 por dia. A contagem zera quando a dívida é quitada.
- As fendas contam no banco e no reino (+2 no indicador por fenda vencida, até −3 por fenda perdida), são obrigatórias e respeitam a pausa e os dias de folga. Service Worker vai a **v255**.

Arquivos: public/js/lib/portais.js, public/js/lib/portais-ui.js, public/js/tempo/abas/portais.js, src/rotas/diario.js, public/sw.js, CHANGELOG.md, test/fendas.test.mjs.

### V232 · A dívida do banco de horas vira portal (01/01/2027)

- Com saldo negativo, aparece o “Portal de dívida” no Tempo (no lugar da lista “Para zerar”), no Foco e no Reino, com o quanto fazer de cada atividade.
- Ele se fecha sozinho quando o saldo deixa de ser negativo. Não é salvo, não dá XP, não mexe no reino e não pode ser cancelado. Service Worker vai a **v254**.

Arquivos: public/js/lib/portais-ui.js, public/js/tempo/abas/banco.js, public/js/foco/portais.js, public/js/reino/main.js, public/tempo.css, public/sw.js, CHANGELOG.md.

### V231 · Plano salvo, várias tarefas, revisão semanal, mapa e meta de moedas (01/01/2027)

- Foco: o plano do dia fica salvo no aparelho, com itens marcáveis; novo botão “Revisar minha semana”.
- Tarefas: uma frase pode virar até 5 tarefas.
- Reino: cenário cresce com o título, obras ganham estrelas pela sequência e uma recompensa pode virar meta. Service Worker vai a **v253**.

Arquivos: src/rotas/ia.js, public/js/lib/ia-ui.js, public/js/lib/portais-ui.js, public/reino.css, public/sw.js, CHANGELOG.md, test/fixtures/chaves-localstorage.json, test/fixtures/linha-de-base.json.

### V230 · Reino: visual, objetivos, regras e textos (01/01/2027)

- Paisagem: obras em andamento ganham cor a cada mês da sequência; ruínas aparecem marcadas.
- Título do reino pela população (Acampamento a Império) e quadro “Próximos objetivos”.
- Indicadores mostram a área de origem; nova seção “O que afeta o reino”.
- Crônica continua o capítulo anterior, com cenas; Diário narra cenas variadas. Service Worker vai a **v252**.

Arquivos: public/js/lib/imperio.js, public/js/lib/portais-ui.js, public/reino.css, src/rotas/cronica.js, src/rotas/diario.js, public/sw.js, CHANGELOG.md, test/reino-titulo.test.mjs.

### V229 · Respostas da IA com mais contexto e datas certas (01/01/2027)

- Tarefa por frase: a IA recebe um calendário de 21 dias com o dia da semana, para acertar “sexta” ou “semana que vem”.
- Plano do dia: recebe tipo, dias de atraso e nome dos portais; Tela é tratada como limite, não como atividade; estima minutos por item.
- Portais: recebe os dias da semana e os portais já abertos, para não repetir. Service Worker vai a **v251**.

Arquivos: src/rotas/ia.js, public/js/lib/ia-ui.js, public/sw.js, CHANGELOG.md, test/ia-contexto.test.mjs.

### V228 · Mais tempo na segunda tentativa (31/12/2026)

- A segunda tentativa da IA espera 45 s, e o erro mostra o motivo de cada modelo.
- Nas sugestões, o modelo principal volta a usar raciocínio baixo. Service Worker vai a **v250**.

Arquivos: src/rotas/cronica.js, public/sw.js, CHANGELOG.md.

### V227 · Segundo modelo quando o primeiro falha (31/12/2026)

- Com sobrecarga (503), cota (429) ou demora, a IA tenta uma vez o outro modelo (leve ou principal). Service Worker vai a **v249**.

Arquivos: src/rotas/cronica.js, src/rotas/ia.js, public/sw.js, CHANGELOG.md, test/gemini.test.mjs.

### V226 · Sugestões da IA com modelo leve (31/12/2026)

- Portais, plano do dia e tarefa por frase usam o `gemini-3.5-flash-lite` (troque com `GEMINI_MODELO_RAPIDO`), para não estourar os 25 segundos.
- Crônica e Diário seguem no modelo principal. Service Worker vai a **v248**.

Arquivos: src/rotas/cronica.js, src/rotas/ia.js, public/sw.js, CHANGELOG.md.

### V225 · Erro da IA com o motivo (31/12/2026)

- As mensagens de falha da IA mostram a causa (chave, cota, tempo esgotado, resposta cortada).
- Respostas em JSON usam modo JSON e raciocínio baixo, para responder mais rápido. Service Worker vai a **v247**.

Arquivos: src/rotas/cronica.js, src/rotas/ia.js, public/sw.js, CHANGELOG.md.

### V224 · Mais portais e sugestões da IA (31/12/2026)

- O Sistema gera 3 portais a mais por semana, além da quantidade escolhida.
- Reino: **Sugerir portais com IA** propõe até 5, a partir do seu objetivo e das médias de 14 dias; você abre os que quiser.
- Service Worker vai a **v246**.

Arquivos: public/js/lib/portais.js, public/js/lib/ia-ui.js, src/rotas/ia.js, public/reino.html, public/sw.js, test/portais.test.mjs, CHANGELOG.md.

### V223 · Sistema abre portais de Tela (31/12/2026)

- Tela entra no rodízio dos portais automáticos: o limite parte da sua meta de Tela e vale 30 min. Elite e invasão seguem sem Tela.
- Vale a partir da próxima geração semanal. Service Worker vai a **v245**.

Arquivos: public/js/lib/portais.js, public/sw.js, test/portais.test.mjs, CHANGELOG.md.

### V222 · Reino com objetivos e recompensas (31/12/2026)

- **Recompensas** compradas com moedas, definidas por você.
- Progresso de cada construção (x de 4 meses) e resumo dos portais da semana.
- A Crônica cita os portais da semana registrados no Diário.
- "Valor" só aparece para portal de Tela; ajustes para celular e tema escuro.
- Service Worker vai a **v244**.

Arquivos: src/rotas/portais.js, src/rotas/cronica.js, public/js/lib/portais-ui.js, public/js/reino/main.js, public/reino.css, public/sw.js, test/premios.test.mjs, CHANGELOG.md.

### V221 · IA no Foco e em Tarefas (30/12/2026)

- Foco: cartão **Plano do dia** sugere a ordem das pendências e portais de hoje.
- Tarefas: **Preencher com IA** transforma uma frase nos campos da nova tarefa; você confirma.
- Service Worker vai a **v243**.

Arquivos: src/rotas/ia.js, src/worker.js, public/js/lib/ia-ui.js, public/foco.html, public/tarefas.html, public/sw.js, CHANGELOG.md.

### V220 · Portais antigos entram na história (30/12/2026)

- Portais encerrados antes da V218, ainda guardados, passam a mudar população e tesouro e ganham história no Diário (até 7 por visita).
- Os da era de um reino que caiu continuam fora. Service Worker vai a **v242**.

Arquivos: public/js/lib/imperio.js, src/rotas/diario.js, public/sw.js, test/imperio.test.mjs, CHANGELOG.md.

### V219 · Reino mais visual (30/12/2026)

- Página Reino ganha uma **paisagem com castelo**: o céu segue a estabilidade, as casas seguem a população e as obras não construídas aparecem tracejadas.
- Estabilidade, habitantes e moedas em destaque; indicadores em quadros com barras coloridas; rank dos portais com cor por letra.
- Service Worker vai a **v241**.
- **Correções do CI:** apagado o `cronica.js` antigo de Tempo e o teste da Crônica volta a rodar no Node 18.

Arquivos: public/js/lib/portais-ui.js, public/reino.css, public/sw.js, test/cronica.test.mjs, CHANGELOG.md. Apagar: public/js/tempo/abas/cronica.js.

### V218 · Cada portal vira história (30/12/2026)

- Portal completo, falhado ou abandonado muda a população e o tesouro: completo +10 e +50 moedas; falha até −20; fuga −15; elite vencida +25 e +75; invasão +30 e +100, ou até −60.
- **Diário do reino** na página Reino: uma história curta por portal (Gemini, ou texto pronto se a IA falhar).
- As 50 moedas por vitória saem do fechamento do mês. Portais encerrados antes desta versão não contam.
- Uma derrota vira vitória se o registro atrasado for lançado depois.
- Nova coluna `Portal` (texto) na base Crônica. Service Worker vai a **v240**.

Arquivos: public/js/lib/imperio.js, public/js/lib/portais-ui.js, src/rotas/portais.js, src/rotas/cronica.js, src/rotas/diario.js, src/colunas.js, src/worker.js, public/js/reino/diario.js, public/js/reino/main.js, public/reino.html, public/sw.js, test/imperio.test.mjs, test/diario.test.mjs, test/cronica.test.mjs, README.md, CHANGELOG.md.

### V217 · Página Reino (30/12/2026)

- Nova página **Reino**, no menu depois de Tempo: império, indicadores, portais e Crônica saem de Tempo › Hoje.
- O Foco continua mostrando o portal do dia; o banco de horas continua no Tempo.
- Service Worker vai a **v239**.

Arquivos: public/reino.html, public/reino.css, public/js/reino/main.js, public/js/reino/cronica.js, public/tempo.html, public/tempo.css, public/js/tempo/main.js, public/js/tempo/abas/portais.js, public/js/lib/portais-ui.js, public/menu.js, public/sw.js, scripts/gerar-sw-assets.mjs, scripts/build.mjs, test/invariantes-menu.test.mjs, README.md, CHANGELOG.md, test/invariantes-sw.test.mjs. Apagar: public/js/tempo/abas/cronica.js.

### V216 · Meses do reino, população e tesouro (30/12/2026)

- Cada semana (seg–dom) é um **mês** do reino; 12 meses são um ano. O Mês 1 começa na semana da publicação. Semana pausada não conta.
- **População** começa em 1.000: Estabilidade 80+ soma 4%; 60–79, 2%; 35–59, 0,5%; abaixo de 35 perde 10% e mais 50.
- **Tesouro** (placar): a cada mês, 1 moeda por 100 habitantes e 50 por portal vencido.
- **Construções:** indicador em 70+ por 4 meses seguidos ergue Escola, Biblioteca, Muralha ou Torre do Relógio.
- **Abandono:** semana sem nenhum registro (Estudo, Leitura, Atividade física ou Tela) e sem pausa tira 10 de cada indicador, no lugar dos 5 da semana sem vitória.
- **Queda:** com população zero, um novo reino é fundado e os indicadores voltam a 50. Ficam as ruínas, o recorde do tesouro e as crônicas. Nível e XP não mudam.
- A Crônica passa a narrar o mês, com os números do reino.
- Os meses são fechados quando o Tempo ou o Foco é aberto depois do domingo.
- Service Worker vai a **v238**.

Arquivos: public/js/lib/imperio.js, public/js/lib/portais.js, public/js/lib/portais-ui.js, public/js/tempo/abas/cronica.js, src/rotas/portais.js, src/rotas/cronica.js, public/sw.js, test/imperio.test.mjs, CHANGELOG.md.

### V215 · Crônica do reino (30/12/2026)

- **Crônica** em Tempo › Hoje, com o banco de horas ativado. Aos domingos você escreve sobre a semana e a IA (Gemini) cria um capítulo do Reino.
- Um capítulo por domingo, salvo na base **Crônica** do Notion; reescrever substitui o do dia. Não muda XP, nível nem Estabilidade.
- Sem chave ou se a IA falhar, entra um texto simples. Uma falha não apaga um capítulo já escrito pela IA.
- Configuração: `DB_CRONICA`, segredo `GEMINI_API_KEY` e, opcional, `GEMINI_MODELO` (padrão `gemini-3.8-flash`).
- Service Worker vai a **v237**.

Arquivos: src/rotas/cronica.js, src/worker.js, src/colunas.js, public/js/tempo/abas/cronica.js, public/js/tempo/main.js, public/js/lib/portais-ui.js, public/tempo.html, public/tempo.css, public/sw.js, wrangler.jsonc, test/cronica.test.mjs, README.md, CHANGELOG.md.

### V214 · Reino, nível que sobe e desce e portais mais difíceis (30/12/2026)

- **Reino:** Saber (Estudo), Cultura (Leitura), Defesa (Atividade), Ordem (Tela) e Estabilidade, com a sua influência na semana. Começa em 50.
- **Estabilidade** define os portais do Sistema: quantidade, duração, elite opcional (80+) e invasão obrigatória (abaixo de 35).
- **Nível** pelo XP das últimas 8 semanas (dias pausados não contam), com recorde e evolução semanal.
- Limite de multa sobe de 3h para **5h** por semana. Semana sem vitória desgasta o reino.
- Os portais da nova dificuldade valem a partir da próxima geração semanal.
- Service Worker vai a **v236**.

Arquivos: public/js/lib/portais.js, public/js/lib/portais-ui.js, public/comum.css, public/sw.js, test/portais.test.mjs, CHANGELOG.md.

 · Portais (30/12/2026)

- **Portais** em Tempo › Hoje, para Estudo, Leitura, Atividade física e Tela, com ranks de E a S, XP e níveis. O portal do dia também aparece no **Foco**.
- **Sistema:** abre de 1 a 7 portais por semana (padrão 3), com a duração da meta do dia; pode ser pausado.
- **Banco de horas:** vitória soma metade do tempo exigido; derrota desconta em proporção ao que faltou, até 3h por semana. Fugir no dia custa metade. Remarcar: uma vez, até a véspera.
- Portais só funcionam com o banco de horas ativado. Portais de **Tarefas** ficam para uma próxima versão.
- Service Worker vai a **v235**.

Arquivos: public/js/lib/portais.js, public/js/lib/portais-ui.js, public/js/tempo/abas/portais.js, public/js/foco/portais.js, src/rotas/portais.js, src/rotas/tempo.js, src/configuracao.js, src/worker.js, public/js/tempo/banco-horas.js, public/js/tempo/abas/banco.js, public/js/tempo/main.js, public/tempo.html, public/foco.html, public/comum.css, public/sw.js, test/portais.test.mjs, CHANGELOG.md.

### V212 · Textos atualizados e tela estreita no Estudo (30/12/2026)

- **Correção:** em Estudo › Progresso, o botão de adicionar itens do roteiro ultrapassava a largura da tela no celular. Agora o texto quebra linha, assim como as etiquetas dos cartões.
- **Passo a passo e glossário:** passam a citar as seis áreas, a Casa como filtro de Tarefas e a aba **Hoje**.
- **Textos antigos:** removidas as referências à página Casa (Dados) e às abas Análises, Metas e Plano (Pedal, Tempo e Estudo).
- Service Worker vai a **v234**.

Arquivos: public/js/guia/conteudo.js, public/dados.html, public/js/dados/main.js, public/js/dados/importar.js, public/js/dados/montar.js, public/js/pedal/abas/metas.js, public/js/estudo/abas/metas.js, public/tempo.html, public/estudo.css, public/sw.js, CHANGELOG.md.

### V211 · Aviso Creative Commons (30/12/2026)

- Rodapé em todas as páginas com o aviso **CC BY-NC 4.0** (crédito a Arsantes0, sem uso comercial).
- Novo `LICENSE.md` e menção no README. A licença cobre conteúdo e visual, não o código-fonte.
- Service Worker vai a **v233**.

Arquivos: public/dados.html, public/estudo.html, public/foco.html, public/leitura.html, public/pedal.html, public/tarefas.html, public/tempo.html, public/comum.css, public/sw.js, LICENSE.md, README.md, CHANGELOG.md.

### V210 · Sequência de Estudo conta o Tempo (30/12/2026)

- **Correção:** a sequência de dias de **Estudo**, o recorde e a última ocorrência consideravam só as sessões da página Estudo. Agora também contam os dias com **Estudo** lançado no Tempo.
- **Teste novo** em `test/foco-analise.test.mjs`.
- Service Worker vai a **v232**.

Arquivos: public/js/foco/pulso.js, public/js/foco/analise.js, public/sw.js, test/foco-analise.test.mjs, CHANGELOG.md.

### V209 · Remoção do Modo Pomodoro (30/12/2026)

- O **Modo Pomodoro** saiu do cronômetro do Tempo: interruptor, campos de foco e pausa, troca automática de fases e salvamento por bloco.
- O cronômetro e a contagem regressiva continuam iguais. Os registros já salvos não mudam.
- Uma contagem em andamento no modo Pomodoro passa a ser uma contagem regressiva comum: salve com **Parar e salvar**.
- Service Worker vai a **v231**.

Arquivos: public/tempo.html, public/tempo.css, public/js/tempo/cronometro.js, public/js/tempo/estado.js, public/js/tempo/main.js, public/sw.js, test/fixtures/chaves-localstorage.json, CHANGELOG.md.

### V208 · Editar e excluir livro (30/12/2026)

- **Editar:** cada livro da estante ganhou o botão **Editar** (título, autor e total de páginas). Ao mudar o título, os lançamentos do Tempo ligados ao livro passam a usar o nome novo.
- **Excluir:** botão **Excluir** com confirmação. O livro vai para a lixeira do Notion; os registros de leitura não são apagados.
- Títulos repetidos são recusados na edição.
- **Teste novo** (`test/livro-editar-excluir.test.mjs`), com o Notion simulado.
- Service Worker vai a **v230**.

Arquivos: src/rotas/leitura.js, public/js/leitura/abas/livros.js, public/js/leitura/estado.js, public/js/leitura/sessao.js, public/js/leitura/registros.js, public/sw.js, test/livro-editar-excluir.test.mjs, CHANGELOG.md.

### V207 · Estudo correto na memória de 12 meses (30/12/2026)

- **Correção:** a **Memória dos últimos 12 meses** somava só as sessões da página Estudo. Agora também entram os lançamentos **Estudo** do Tempo, sem contar duas vezes as sessões espelhadas. Vale para os meses, o **Total do ano (Estudo)** e o arquivo exportado.
- **Horas sem arredondamento:** os meses mostravam 1h30 como “2h”; agora aparecem horas e minutos (“1h30”), no Tempo e no Estudo.
- **Teste novo** em `test/foco-arquivo.test.mjs` para a soma do Estudo.
- Service Worker vai a **v229**.

Arquivos: public/js/foco/arquivo.js, public/js/foco/ui-memoria.js, public/sw.js, test/foco-arquivo.test.mjs, CHANGELOG.md.

### V206 · Assistir fora do tempo produtivo (30/12/2026)

- **Correção:** o tempo lançado em **Assistir** era somado como produtivo no **Mapa do Ano**. O mesmo filtro afetava os outros números de Tempo do Foco (métricas e comparação semanal, resumo do dia, sequências, pulso e Arquivo). Agora **Tela** e **Assistir** ficam de fora em todos eles.
- A regra passa a ter um ponto único (`ehProdutivo`, em `public/js/tempo/config.js`). Nenhum dado foi alterado: o banco de horas continua contando Assistir como gasto.
- **Teste novo** em `test/foco-mapa.test.mjs`: Assistir não entra no mapa.
- Service Worker vai a **v228**.

Arquivos: public/js/tempo/config.js, public/js/foco/mapa.js, public/js/foco/pulso.js, public/js/foco/analise.js, public/js/foco/arquivo.js, public/sw.js, test/foco-mapa.test.mjs, CHANGELOG.md.

### V205 · Filtro Casa completo e teste de importação (30/12/2026)

- **Concluídas no filtro Casa:** o fim da tela mostra “Concluídas em casa (N)” recolhido, respeitando o cômodo selecionado e a busca. O resumo passa a contar pendentes e concluídas; quando não há nada pendente, as concluídas continuam visíveis.
- **Cabeçalho de cada cômodo:** além do anel de % em dia, agora informa pendentes, quantas repetem, concluídas na última semana e a próxima data (ou “vence hoje” / “venceu …”). É a leitura rápida que a página Casa antiga dava por cômodo.
- **Teste novo** (`test/invariantes-imports.test.mjs`): detecta função compartilhada chamada sem import ou definição local — exatamente o defeito que derrubou a aba Tarefas com “atrasada is not defined”. Validado removendo a importação de propósito e vendo o teste falhar.
- Service Worker vai a **v227**.

Arquivos: public/js/tarefas/abas/hoje.js, public/sw.js, test/invariantes-imports.test.mjs, test/fixtures/linha-de-base.json, CHANGELOG.md.

### V204 · Botão Casa corrigido e filtros completos (30/12/2026)

- **Correção:** o chip **“🏠 Casa”** não abria porque `atrasada` não tinha sido importada em `public/js/tarefas/abas/hoje.js`; ao clicar, o desenho quebrava antes de mostrar a lista. Import adicionado e o filtro agora abre normalmente.
- **Filtros da Casa portados para o filtro:** por **cômodo** (Todos + cada cômodo), por **situação** (Todas, Pendentes, Nunca feitas, Repetem, Uma vez só, com contagem) e **ordenação** (Urgência, Vence antes, Nome, Cômodo, Última conclusão). O botão **“✕ Limpar filtros”** aparece quando há filtro ativo ou busca.
- **Rótulos:** “Tarefas e Casa” virou **“Tarefas”** no Foco, na exportação “Dados para IA” e nos nomes de área dos dados. As tarefas domésticas continuam identificadas pelo Tipo “Doméstica”; só o nome do grupo mudou.
- Service Worker vai a **v226**.

Arquivos: public/js/tarefas/abas/hoje.js, public/js/tarefas/estado.js, public/js/foco/main.js, public/js/foco/analise.js, public/js/dados/montar.js, public/js/dados/main.js, public/js/dados/coletar.js, public/sw.js, test/fixtures/linha-de-base.json, CHANGELOG.md.

### V203 · Casa apagada e Tempo invertido (30/12/2026)

- **A página Casa foi removida** (`public/casa.html`, `public/casa.css` e `public/js/casa/`). As tarefas domésticas continuam todas na base `DB_TAREFAS`; o acesso agora é **Tarefas › Todas › filtro “🏠 Casa”**, com agrupamento por cômodo. Nada foi apagado do Notion.
- Os scripts de build/SW e os testes que citavam a página foram atualizados; as chaves de preferências exclusivas da Casa (`casa_*`) saíram do código e do registro congelado. Isso não afeta tarefas nem metas — só filtros locais e o desfazer daquela página.
- **Tempo**: as abas agora são **Hoje · Progresso**, com **Hoje** como aba padrão. O link `#metas` continua abrindo Progresso.
- Service Worker vai a **v225**; fixtures e README ajustados. Estrutura final: **6 páginas no menu, 7 arquivos HTML e 13 telas**.

Arquivos: public/sw.js, public/comum.css, public/js/tempo/config.js, public/js/tempo/main.js, public/js/tempo/estado.js, public/js/tarefas/abas/hoje.js, public/js/tarefas/edicao.js, public/js/tarefas/novo.js, scripts/gerar-sw-assets.mjs, scripts/build.mjs, test/invariantes-menu.test.mjs, test/invariantes-sw.test.mjs, test/fase5-deslizar.test.mjs, test/fixtures/linha-de-base.json, test/fixtures/chaves-localstorage.json, README.md, DEPLOY.md, CHANGELOG.md. Removidos: public/casa.html, public/casa.css, public/js/casa/main.js.

### V202 · Fechamento da reorganização (30/12/2026)

- **Dados** agora abre pelo botão **Dados** em **Opções**, em qualquer página — o link repetido no rodapé das sete páginas saiu. A página `/dados` continua igual.
- Os atalhos do **Foco** que diziam “Casa” passam a levar para **Tarefas › Todas › filtro “🏠 Casa”**, o novo caminho padrão das tarefas domésticas.
- A página legada `/casa` ganhou um aviso no topo com link para esse filtro; ela segue disponível como visão detalhada por cômodo.
- `README.md` atualizado: Casa fora do menu, filtro por cômodo e acesso a Dados via Opções.
- Service Worker vai a **v223**. Estrutura final: **6 páginas no menu e 13 telas**.

Arquivos: public/comum.js, public/casa.html, public/estudo.html, public/foco.html, public/leitura.html, public/pedal.html, public/tarefas.html, public/tempo.html, public/js/foco/analise.js, public/js/foco/trilha.js, public/js/foco/ui-passos.js, public/js/foco/ui-trilha.js, public/sw.js, README.md, CHANGELOG.md.

### V201 · Casa dentro de Tarefas (30/12/2026)

- **Casa sai do menu.** O menu fica com **6 páginas**: Foco, Tarefas, Tempo, Leitura, Estudo e Pedal.
- A aba **Todas** de Tarefas ganha o filtro **“🏠 Casa”**: mostra só as tarefas com Tipo “Doméstica”, **agrupadas por cômodo**, cada grupo com o anel de % em dia e a contagem de pendentes. O filtro é compartilhável (`#hoje?casa=1`) e não altera a aba Hoje nem o Meu dia.
- O formulário **“Nova tarefa”** passa a mostrar o campo **Cômodos** quando o tipo é “Doméstica”, com as sugestões já usadas. Assim dá para criar tarefa doméstica sem sair de Tarefas — antes era exclusivo da página Casa.
- A página `/casa` continua existindo como visão detalhada por cômodo (acessível por link direto e pelos atalhos do Foco); ela só deixa de ocupar uma entrada no menu. Nenhum dado foi movido ou apagado.
- Teste de invariantes do menu atualizado para as 6 entradas. Service Worker vai a **v222**.

Arquivos: public/menu.js, public/tarefas.html, public/tarefas.css, public/js/tarefas/main.js, public/js/tarefas/estado.js, public/js/tarefas/abas/hoje.js, public/js/tarefas/novo.js, test/invariantes-menu.test.mjs, public/comum.css, public/sw.js, CHANGELOG.md.

### V200 · Tarefas com três abas (30/12/2026)

- **Tarefas** fica com **Hoje**, **Todas** e **Progresso**. “Meu dia” passa a se chamar **Hoje**; a chave interna da aba continua `dia`, então links e preferências existentes não quebram.
- **Manutenção** deixa de ser aba. A tela inteira — saúde do ciclo, filtros por tipo e situação, classificação em lote e lista — vai para **Progresso › “Manutenção e recorrência”**, recolhido. O formulário **“＋ Nova tarefa de manutenção”** também aparece em Progresso.
- Link antigo `#manut` cai em Progresso. Nenhum dado ou ação foi removido: concluir, pular, editar e criar continuam disponíveis nas listas.
- Service Worker vai a **v221**.

Arquivos: public/tarefas.html, public/js/tarefas/main.js, public/js/tarefas/abas/progresso.js, public/js/tarefas/abas/manutencao.js, public/comum.css, public/sw.js, CHANGELOG.md.

### V199 · Tarefas com “Progresso” (30/12/2026)

- A aba **Análises** de Tarefas virou **Progresso**: o painel de impulso (sequência, meta do dia e concluídas na semana) fica no topo; panorama e prazos, ciclos fora do prazo, carga por tipo/cômodo, gargalos, semana × anterior e histórico de eventos vão para **“Ver detalhes”**.
- Nenhum dado ou ação saiu da página: o bloco de detalhes é o mesmo conteúdo de antes. Link antigo `#analises` continua funcionando e abre o bloco já expandido.
- No modo **“Só o essencial”**, o bloco de detalhes também fica escondido, como nas outras páginas.
- Service Worker vai a **v220**.

Arquivos: public/tarefas.html, public/js/tarefas/main.js, public/js/tarefas/abas/progresso.js (novo), public/comum.css, public/sw.js, CHANGELOG.md.

### V198 · Correção: Leitura com “Progresso” (30/12/2026)

- A mudança registrada na V195 não estava nos arquivos da Leitura, que seguia com três abas. Agora são **Livros** e **Progresso**.
- Em Progresso, as metas ficam no topo e as análises em “Ver detalhes” (oculto no modo “Só o essencial”). Links antigos continuam funcionando.
- Service Worker vai a **v219**.

Arquivos: public/leitura.html, public/js/leitura/main.js, public/js/leitura/estado.js, public/js/leitura/abas/livros.js, public/sw.js, CHANGELOG.md.

### V197 · Estudo com três abas (30/12/2026)

- Análises e Metas do Estudo viraram **Progresso**: metas no topo e análises em “Ver detalhes” (oculto no modo “Só o essencial”).
- O **Plano** passou para dentro de **Estudar**, recolhido, com o número de revisões pendentes no título. Links antigos continuam funcionando.
- Service Worker vai a **v218**.

Arquivos: public/estudo.html, public/js/estudo/main.js, public/comum.css, public/sw.js, CHANGELOG.md.

### V196 · Tempo com “Progresso” (30/12/2026)

- Histórico, Metas e Análises do Tempo viraram **Progresso**: metas no topo e o restante em “Ver detalhes” (oculto no modo “Só o essencial”). Links antigos continuam funcionando.
- **Ajustes** deixa de ser aba e abre pelo botão no topo da página.
- Service Worker vai a **v217**.

Arquivos: public/tempo.html, public/js/tempo/config.js, public/js/tempo/navegacao.js, public/js/tempo/main.js, public/comum.css, public/sw.js, CHANGELOG.md.

### V195 · Leitura com “Progresso” (30/12/2026)

- As abas Metas e Análises da Leitura viraram **Progresso**: metas no topo e análises em “Ver detalhes” (oculto no modo “Só o essencial”). Links antigos continuam funcionando.
- Service Worker vai a **v216**.

Arquivos: public/leitura.html, public/js/leitura/main.js, public/js/leitura/estado.js, public/js/leitura/abas/livros.js, public/comum.css, public/sw.js, CHANGELOG.md.

### V194 · Sugestões em Opções e Pedal com “Progresso” (30/12/2026)

- **Sugestões** deixa de ser aba de Tarefas e abre pelo botão em **Opções**, em qualquer página com menu.
- **Pedal:** as abas Análises e Metas viraram **Progresso**, com as metas no topo e as análises em “Ver detalhes” (oculto no modo “Só o essencial”). Links antigos continuam funcionando.
- Service Worker vai a **v215**.

Arquivos: public/comum.js, public/comum.css, public/tarefas.html, public/js/tarefas/main.js, public/pedal.html, public/js/pedal/main.js, public/sw.js, README.md, CHANGELOG.md.

### V193 · Menos cartões, telas mais curtas (29/12/2026)

- Removidos “Seu dia começa aqui” (todas as páginas), “Nota do dia” (Tempo) e “Pulso” (Foco). As notas já escritas continuam guardadas no aparelho, só não aparecem.
- “Metas do mês e do ano” mostra o resumo; projeção e previsão ficam em “Ver detalhes”.
- Registro de chaves dos testes atualizado. Service Worker vai a **v214**.

Arquivos: public/js/onboarding/checklist.js, public/comum.css, public/js/tempo/main.js, public/js/tempo/periodo.js, public/js/foco/main.js, public/sw.js, test/fixtures/chaves-localstorage.json, CHANGELOG.md.

### V192 · Build verificado no GitHub e limpeza ao sair (29/12/2026)

- A CI passa a executar `npm run build` (esbuild 0.25.0), para que uma quebra do build apareça no próprio push.
- “Sair” agora apaga as respostas da API guardadas na aba pelo cache condicional.
- Service Worker vai a **v213**.

Arquivos: .github/workflows/ci.yml, public/js/lib/cache-condicional.js, public/js/lib/login.js, public/sw.js, CHANGELOG.md.

### V191 · Banco de horas acumulativo (29/12/2026)

- O saldo deixa de zerar a cada semana: sobras e dívidas acumulam desde a data em “Contar a partir de” (limite: os 400 dias de histórico carregados). Substitui o cálculo semanal da V183.
- O cartão passa a mostrar os totais “Desde” a data de início.
- Service Worker vai a **v212**.

Arquivos: public/js/tempo/banco-horas.js, public/js/tempo/abas/banco.js, public/sw.js, test/banco-horas.test.mjs, CHANGELOG.md.

### V190 · Letras e cantos padronizados (29/12/2026)

- Tamanhos de fonte quase iguais passaram a usar uma escala única (`--fs-xs` a `--fs-h1`); 206 declarações atualizadas.
- Arredondamentos soltos passaram a usar `--r-sm`, `--r-ctl` e `--r-pill`; 70 declarações atualizadas.
- Ficaram como estavam: rótulos muito pequenos de gráficos, números grandes de destaque e cantos de barras.
- Service Worker vai a **v211**.

Arquivos: public/casa.css, public/comum.css, public/dados.css, public/estudo.css, public/foco.css, public/leitura.css, public/pedal.css, public/tarefas.css, public/tempo.css, public/sw.js, CHANGELOG.md.

### V189 · Menu e abas mostram que há mais itens (29/12/2026)

- Em telas estreitas, a borda do menu e das abas fica esmaecida do lado em que ainda há itens para deslizar; o efeito some ao chegar ao fim.
- Service Worker vai a **v210**.

Arquivos: public/comum.js, public/comum.css, public/sw.js, CHANGELOG.md.

### V188 · Topo das páginas mais limpo (29/12/2026)

- O título passa a ser o primeiro item abaixo do menu; a faixa de status vem em seguida.
- Os botões de ajuste (essencial, contagens, calmo, lembretes e ajuda) foram reunidos em **Opções**.
- O carimbo “Atualizado às” saiu: a faixa “Tudo salvo · HH:MM” já informa o horário.
- “Seu dia começa aqui” fica recolhido numa linha; corrigidos o título colado à descrição e o botão “Não agora” sem estilo.
- Service Worker vai a **v209**.

Arquivos: public/comum.js, public/comum.css, public/js/onboarding/checklist.js, public/sw.js, CHANGELOG.md.

### V187 · Correção: ações repetidas eram ignoradas em silêncio (29/12/2026)

- **Erro corrigido (importante):** a chave anti-duplicação nascia do endereço + conteúdo do pedido e o Worker memoriza a resposta por 24 h. Assim, repetir uma ação idêntica (concluir a mesma tarefa de novo após desfazer, ou no dia seguinte antes de completar 24 h; voltar uma configuração ao valor anterior; lançar duas sessões ou pedais iguais) **não era gravado**, embora a tela mostrasse sucesso. Agora cada operação recebe uma chave própria. Os reenvios da fila mantêm a chave, e uma nova tentativa manual logo após uma falha reaproveita a do item pendente.
- **Fila de reenvio:** uma resposta 304 (“nada mudou”) também passa a confirmar a conexão e disparar o envio das pendências.
- **Cache condicional:** o Worker reconhece o ETag também na forma fraca (`W/"…"`), que a CDN pode gerar ao comprimir.
- **Build de produção:** `npm run build` falhava sempre (não copiava `sw.js`, `comum.js`, `menu.js` e `deslizar.js`) e deixava as páginas Foco e Pedal sem JavaScript. Corrigido em `scripts/build.mjs`.
- **Teste:** novo `test/idempotencia-cliente.test.mjs`.
- Service Worker vai a **v208**.

Atenção: ações repetidas nas últimas versões podem não ter chegado ao Notion; vale conferir tarefas e registros recentes.

Arquivos: public/js/lib/api.js, public/js/lib/fila-sync.js, src/worker.js, public/sw.js, scripts/build.mjs, test/idempotencia-cliente.test.mjs, CHANGELOG.md.

### V186 · Correção: gravar “Assistir” parava com erro 500 (29/12/2026)

- **Correção:** ao gravar pela primeira vez uma categoria que ainda não existe como opção da coluna “Categoria” no Notion, a API falhava e o site mostrava “O servidor teve um problema agora…”. O Worker agora **garante as opções do select antes de gravar** (cria só as que faltam, sem mexer nas existentes) e a busca pelo registro do dia passou a filtrar por **data + título automático**, sem depender do select — funciona já na primeira gravação.
- **Interface:** rótulo do cartão Assistir corrigido (“0 min min hoje” → “0 min hoje”).
- Service Worker vai a **v207**.

Arquivos: src/rotas/tempo.js, public/js/tempo/abas/hoje.js, public/sw.js, CHANGELOG.md.

### V185 · Catálogo atualizado: dinâmicas do cache condicional (29/12/2026)

- **Qualidade:** o registro congelado de chaves (`test/fixtures/chaves-localstorage.json`) passou a catalogar os dois usos dinâmicos introduzidos pelo cache condicional de leitura (`public/js/lib/cache-condicional.js`: a chave derivada de URL `chave(url)` e o apagador por prefixo `k`). A causa-raiz do vermelho residual da CI era exatamente essa: código novo correto, porém ainda não registrado na base congelada.
- Nenhum comportamento muda: é atualização de catálogo de teste. Service Worker segue v206.

Arquivos: test/fixtures/chaves-localstorage.json, CHANGELOG.md.

### V184 · Receitas operacionais fora do repositório (29/12/2026)

- **Operações:** novo guia [`OPERACOES.md`](./OPERACOES.md) com as três receitas que faltavam sair do papel — **R1** regra de rate-limiting na Cloudflare complementando o anti-brute-force interno do login, **R2** ativação opcional do Workers Analytics Engine via endpoint `/api/eventos` (privacy-first; tipos `erro_script`/`fim_pendencias`) e **R3** procedimento completo de rotação de segredos (`NOTION_TOKEN`, `SENHA`, `TOKEN_SECRET`) com inventário, checklist, teste de fumaça e rollback. Inclui anexo de diagnóstico rápido de CI.
- Documentação apenas; nenhum arquivo servido ao navegador mudou (Service Worker segue v206).

Arquivos: OPERACOES.md, CHANGELOG.md.

### V183 · Categoria “Assistir”, banco semanal e fim do anel branco (29/12/2026)

- **Nova categoria “Assistir” em Tempo:** anime, filme, série e jogo entram como gasto do Banco de horas (fora das metas semanais, das sequências e do Foco), com botões rápidos **+25** e **+50** (“um episódio / dois episódios”) nos cartões da aba Hoje. A API valida a categoria; histórico, CSV e a exportação “Dados para IA” passam a citá-la naturalmente.
- **Banco de horas:** passa a descontar **Assistir** (não mais a Tela inteira) e calcula **apenas a semana corrente** (segunda a domingo) — implementa a *opção recomendada* da especificação: o saldo não carrega dívida entre semanas. Cartão ajustado (“Nesta semana…”, aviso de dia sem lançamento) e sugestão de taxas registrada no formulário (Estudo 90 · Leitura 60 · Atividade física 30).
- **Correção visual:** eliminado o anel branco gigante que aparecia ao redor do conteúdo ao entrar em qualquer página (o foco automático de acessibilidade no `#conteudo`, criado no V179, herdava o outline global de foco visível; contornado apenas para o container — os focos reais continuam visíveis).
- Service Worker vai a **v206**; teste ampliado com casos novos (semana anterior, Tela alta sem desconto, dia sem Assistir).

Arquivos: public/js/tempo/config.js, public/js/tempo/abas/hoje.js, public/js/tempo/banco-horas.js, public/js/tempo/abas/banco.js, public/js/dados/montar.js, public/tempo.html, public/comum.css, public/sw.js, src/colunas.js, test/banco-horas.test.mjs, CHANGELOG.md.

### V182 · Convenção de montagem segura (29/12/2026)

- **Documentação:** nova `CONVENCAO-MONTAGEM.md` reúne as regras para pontos dinâmicos do app (montagem idempotente, escape de dados do usuário, eventos, acessibilidade, convivência com o cache condicional e checagem antes de publicar), referenciada no `README.md`. Ajuda a evitar regressões acidentais em edições futuras.
- Documentação apenas; as correções de código desta rodada estão no V181 (que leva o Service Worker a v205).

Arquivos: CONVENCAO-MONTAGEM.md, README.md, CHANGELOG.md.

### V181 · Correções pós-revisão: erro “rate limit” e registro do Service Worker (29/12/2026)

- **Classificação de erro:** o padrão que reconhece avisos de ritmo limitado só capturava a forma com underline (“rate_limit”). Passou a aceitar também as formas usuais com espaço ou traço (“rate limit”, “rate-limit”), mantendo os demais casos iguais. Descoberta na rodada de validação desta sessão (cenário coberto pelo teste dedicado).
- **Registro do Service Worker:** removida de `public/js/foco/main.js` a linha local de registro que havia reaparecido numa edição anterior — o registro volta a ser 100% centralizado no `comum.js`, como definido desde a V176.
- Service Worker v205.

Arquivos: src/util.js, public/js/foco/main.js, public/sw.js, CHANGELOG.md.

### V180 · Carimbo “Atualizado às HH:MM” em todas as páginas (29/12/2026)

- **Experiência:** o cabeçalho de cada página agora mostra o horário da última atualização bem-sucedida dos dados (“Atualizado às 14:32”). É acionado por qualquer leitura que chega ao fim — recargas normais, silenciosas e respostas 304 (quando nada mudou).
- **Implementação:** um ponto único cria o elemento no cabeçalho (`public/comum.js`); o transportador geral das páginas e o painel Foco disparam o carimbo após cada leitura. O carimbo detalhado do Foco (“Painel atualizado às … · dados até …”) continua onde sempre esteve, no rodapé.
- Service Worker v204.

Arquivos: public/comum.js, public/comum.css, public/js/lib/api.js, public/js/foco/main.js, public/sw.js, CHANGELOG.md.

### V179 · Erros mais humanos e cache sob medida (29/12/2026)

- **Back-end:** mensagens técnicas cruas (do Notion/rede) deixam de vazar para o usuário: entram frases calmas em português, categorizadas por tipo de problema (ritmo limitado, demora, conexão, autorização, dado ausente, envio inválido). Mensagens já curtas e legíveis continuam passando como estão.
- **Cache do servidor:** a invalidação deixou de ser “tudo ou nada” — cada gravação descarta apenas as áreas afetadas pela rota (gravar no Pedal não derruba o cache do Tempo). Rotas sem mapa definido mantêm a limpeza total, por segurança.
- **Acessibilidade:** “Pular para o conteúdo” agora move o foco para o bloco principal sem recarregar a âncora; ao abrir uma página, o teclado já entra direto no conteúdo; o ícone decorativo “⬇” do botão de exportação fica invisível para leitores de tela.
- Service Worker v203.

Arquivos: src/notion.js, src/util.js, src/worker.js, src/rotas/tempo.js, src/rotas/leitura.js, src/rotas/estudo.js, public/comum.js, public/tempo.html, public/sw.js, test/cache-routes.test.mjs, test/mensagens-erro.test.mjs, CHANGELOG.md.

### V178 · Caminho de build corrigido e guia de publicação (29/12/2026)

- **Deploy:** novo `DEPLOY.md` documenta o fluxo completo da versão buildada (instalação única do esbuild, `npm run build`, servir `dist/public`), incluindo as conferências obrigatórias antes de publicar.
- **Correções no gerador do pacote:** `js/onboarding/checklist.js` entrou nas entradas do bundle; `js/menu.js` (clássico) e `js/lib/deslizar.js` (carregado sob demanda pelo `comum.js`) passaram a ser copiados intactos para o `dist/` — antes, esses arquivos ficariam ausentes na pasta de saída.
- **Higiene:** `dist/` agora é ignorado no Git.
- Nenhum arquivo servido ao navegador mudou nesta rodada (o Service Worker segue na v202).

Arquivos: scripts/build.mjs, .gitignore, DEPLOY.md, README.md.

### V177 · Cache condicional: nada é baixado duas vezes sem mudança (29/12/2026)

- **API:** todo `GET` que devolve JSON ganhou suporte a **ETag**. Quando o cliente já possui exatamente a mesma versão dos dados, o Worker responde **304 (Not Modified)**, sem corpo — menos tráfego e mais rapidez nas recargas.
- **Frontend:** o transporte geral (`lib/api.js`) e as chamadas do painel Foco passaram a enviar `If-None-Match` e a reaproveitar a última resposta local em caso de 304 (guardada na sessão do aparelho). Sem cache, tudo funciona como sempre.
- Serviço compatível: os endpoints continuam respondendo normalmente mesmo sem os cabeçalhos condicionais.
- Service Worker v202 (os novos módulos locais entram no pré-cache).

Arquivos: src/util.js, src/worker.js, public/js/lib/api.js, public/js/lib/cache-condicional.js, public/js/foco/main.js, public/sw.js, test/etag.test.mjs, CHANGELOG.md.

### V176 · Registro do Service Worker centralizado (29/12/2026)

- **Manutenção:** o registro do Service Worker saiu dos oito `main.js` (era uma linha copiada em cada página) e passou a existir em **um ponto único**, no fim de `public/comum.js` (que todas as páginas carregam). Comportamento idêntico; acaba a possibilidade de divergência entre as páginas.
- Service Worker v201.

Arquivos: public/comum.js, public/js/casa/main.js, public/js/dados/main.js, public/js/estudo/main.js, public/js/foco/main.js, public/js/leitura/main.js, public/js/pedal/main.js, public/js/tarefas/main.js, public/js/tempo/main.js, public/sw.js.

### V175 · Site fora de buscadores e títulos com marca (29/12/2026)

- **Privacidade:** todas as respostas do site passaram a enviar `X-Robots-Tag: noindex, nofollow`, e cada página ganhou `<meta name="robots" content="noindex, nofollow">` — o painel deixa de aparecer em resultados de buscadores.
- **Títulos padronizados:** todas as páginas seguem o padrão “Página · Meu Dia” (antes só Foco tinha).
- Service Worker v200.

Arquivos: src/worker.js, as 8 páginas em `public/*.html`, public/sw.js.

### V174 · Marcador “para zerar” mais útil e casos-limite testados (29/12/2026)

- **Tempo › Hoje › Banco de horas:** as opções do marcador agora vêm **da que exige menos minutos para a de mais** (empate segue a ordem Estudo → Leitura → Atividade física). Exemplo: antes aparecia “38 min de Estudo” e depois “19 min de Leitura”; agora Leitura vem primeiro.
- O bloco virou **lista semântica** (`<ul>/<li>`) e recebeu o fundo de advertência do app (cores válidas para tema claro e escuro).
- **Testes novos:** saldo zero não ativa o marcador; taxas todas em zero deixam-no sem opções; ordenação das opções conferida diretamente.
- Service Worker v199.

Arquivos: public/js/tempo/banco-horas.js, public/js/tempo/abas/banco.js, public/tempo.css, public/sw.js, test/banco-horas.test.mjs.

### V173 · Quanto falta para zerar o banco (29/12/2026)

- **Tempo › Hoje › Banco de horas:** com saldo negativo, um marcador mostra quantos minutos de cada atividade (qualquer uma delas sozinha) zeram a dívida, conforme as regras do banco.
- Service Worker v198.

Arquivos: public/js/tempo/banco-horas.js, public/js/tempo/abas/banco.js, public/tempo.css, public/sw.js, test/banco-horas.test.mjs, CHANGELOG.md.

### V172 · Banco de horas para assistir (29/12/2026)

- **Tempo › Hoje:** novo cartão “Banco de horas”. Estudo, Leitura e Atividade física viram minutos para assistir; o que for lançado em **Tela** é descontado. Mostra o saldo, o ganho e o gasto de hoje e do período, e avisa quando o saldo fica negativo.
- **Regras:** minutos ganhos a cada 60 min por categoria (padrão 30, de 0 a 120) e data de início. Sincroniza entre aparelhos pela configuração; dá para desativar.
- O saldo é calculado a partir dos registros (editar ou apagar um registro corrige o banco) e considera no máximo os últimos 400 dias.
- Dias sem lançamento de Tela não descontam nada; o cartão avisa quantos são.
- Service Worker v197.

Arquivos: public/js/tempo/banco-horas.js (novo), public/js/tempo/abas/banco.js (novo), public/js/tempo/main.js, public/js/tempo/estado.js, public/js/tempo/ajustes.js, public/tempo.html, public/tempo.css, public/sw.js, src/configuracao.js, src/rotas/tempo.js, test/banco-horas.test.mjs (novo), test/fixtures/chaves-localstorage.json, CHANGELOG.md.

### V171 · Semana × semana anterior mais visual (29/12/2026)

- **Tarefas › Análises:** o cartão ganhou a diferença em destaque (verde quando melhorou, amarelo quando caiu), barras comparando os totais e cada tipo, e colunas lado a lado por dia, com legenda.
- Service Worker v196.

Arquivos: public/js/tarefas/historico.js, public/tarefas.css, public/sw.js, CHANGELOG.md.

### V170 · Semana × semana anterior nas Tarefas (29/12/2026)

- **Tarefas › Análises:** novo cartão “Semana × semana anterior” (inclui Casa). Compara as conclusões de segunda até hoje com os mesmos dias da semana anterior, com o total da anterior, o detalhe por dia e a separação em Rotina, Manutenção e Uma vez só.
- Os números vêm do histórico de eventos; “reaberta” anula a conclusão. A separação usa o cadastro atual da tarefa.
- Se o histórico carregado não cobrir a semana anterior inteira, o cartão avisa e não diz qual foi melhor.
- Service Worker v195.

Arquivos: public/js/lib/semana-tarefas.js (novo), public/js/tarefas/historico.js, public/js/tarefas/abas/analises.js, public/sw.js, test/semana-tarefas.test.mjs (novo), CHANGELOG.md.

### V169 · Tela honesta, histórico na exportação e faxina (23/12/2026)

- **Tempo › Tela:** “não registrei” deixou de valer como “usei zero”. Saldo, médias, Análises e Comparação usam só os dias registrados e avisam quantos faltam. Agora dá para lançar **0 minutos** em Tela (botão “Usei zero” ou formulário).
- **Exportação:** em `tempo_diario`, a Tela sem registro fica vazia.
- **Dados:** nova tabela `tarefas_historico`, com o histórico completo (`/api/tarefas/historico?tudo=1`). Se passar do limite de leituras, a exportação avisa.
- **Repositório:** README atualizado, workflow de CI com selo e Dependabot para as actions.
- Service Worker v194.

Arquivos: README.md, public/js/dados/coletar.js, public/js/dados/montar.js, public/js/tempo/abas/analises.js, public/js/tempo/abas/hoje.js, public/js/tempo/comparacao.js, public/js/tempo/formulario.js, public/js/tempo/metas.js, public/sw.js, src/historico.js, src/rotas/tarefas.js, src/rotas/tempo.js, .github/workflows/ci.yml, .github/dependabot.yml, test/v169.test.mjs.

### V168 · Limpeza do código morto do check-in e da revisão semanal (23/12/2026)

- **Correção — testes do Service Worker:** apagados `public/js/foco/checkin.js`, `revisao.js` e `ui-rituais.js`, sem uso desde a V164 e fora do pré-cache, o que deixava 2 testes falhando.
- Apagados os testes desses módulos: `test/foco-checkin.test.mjs` e `test/foco-revisao.test.mjs`.
- Os registros já salvos continuam na configuração.

Arquivos apagados: os cinco acima. Arquivo alterado: `CHANGELOG.md`.

### V167 · Tarefas fora da memória dos últimos 12 meses (23/12/2026)

- **Foco › Memória dos últimos 12 meses:** removidas as tarefas dos totais por mês, do detalhe do mês, do marco “Total do ano (Tarefas)” e do arquivo `.md` exportado. O Notion guarda só a última data de realização, então esses números não eram confiáveis.
- O destaque “mais ativo” passa a considerar só Tempo, Páginas, Estudo e Pedal.
- Service Worker v193.

Arquivos alterados: `public/js/foco/arquivo.js`, `ui-memoria.js`, `public/sw.js`, `test/foco-arquivo.test.mjs`, `CHANGELOG.md`.

### V166 · Estudo soma todos os registros (23/12/2026)

- **Foco:** os minutos de estudo deixam de usar o **maior** valor do dia. Agora **somam** o que foi lançado como “Estudo” no Tempo com as sessões da página Estudo, pois são registros diferentes. Vale para Pulso, Faixa típica, Tendência, Metas desta semana e Diagnóstico.
- Sessão que a integração já copiou para o Tempo conta **uma vez só**.
- Service Worker v192.

Arquivos alterados: `public/js/foco/pulso.js`, `analise.js`, `public/sw.js`, `test/foco-analise.test.mjs`, `test/foco-tipica.test.mjs`, `CHANGELOG.md`.

### V165 · Sugestões de 23/12/2026 — Tarefas fora das comparações do Foco e estudo completo na Tendência (23/12/2026)

- **Foco › Pulso:** removido o cartão **Tarefas** da comparação semana contra semana. Ficam Foco, Páginas, Estudo e Pedal.
- **Foco › Diagnóstico:** a linha de Tarefas não traz mais o “% vs semana anterior”. O Notion guarda só a última data de realização, então a comparação não era confiável.
- **Correção — Foco › Tendência das últimas semanas:** o Estudo somava só as sessões do Estudo e deixava de fora o que foi lançado como “Estudo” no Tempo. Agora, por dia, vale o maior entre os dois (mesma regra do Pulso). A série semanal do Diagnóstico também é corrigida.
- Service Worker v191.

Arquivos alterados: `public/js/foco/pulso.js`, `tipica.js`, `analise.js`, `ui-console.js`, `ui-diagnostico.js`, `public/sw.js`, `test/foco-analise.test.mjs`, `test/foco-pulso.test.mjs`, `test/foco-tipica.test.mjs`, `CHANGELOG.md`.

### V164 · Estudo no Pulso; saem o check-in da noite e a revisão semanal (22/12/2026)

- **Pulso:** novo cartão **Estudo** (minutos), com a mesma janela dos demais.
- **Foco:** removidos os blocos “Check-in da noite” e “Revisão semanal”. Registros já salvos continuam na configuração geral.
- Service Worker v190.

### V163 · Sugestões de 22/12/2026 — estudo por tempo, sensações do esforço, ícone novo e livros sem nota (22/12/2026)

- **Foco › Metas desta semana:** o Estudo passa a comparar **minutos** (segunda até hoje contra os mesmos dias da semana anterior), não mais sessões. O Diagnóstico usa a mesma comparação.
- **Pedal › Esforço percebido:** descrição do que o corpo sente no nível escolhido e guia com os 10 níveis.
- **Ícone:** fundo verde-petróleo no lugar do roxo (SVG e PNGs).
- **Leitura:** removidos o botão “Dar nota” e a nota nas Análises. Notas já salvas continuam no Notion, na exportação e na importação.
- Service Worker v189.

### V162 · Foco › Faixa típica: sai “Tarefas”, entra “Estudo” (19/12/2026)

- **Faixa típica (Foco)** passa a mostrar **Foco · Páginas · Estudo · Pedal**. O sinal **Tarefas** (conclusões por semana) saiu; o **Estudo** (minutos por semana) ocupa o lugar dele, com a mesma regra da faixa: média ± 1 desvio-padrão das últimas 8 semanas fechadas contra a semana corrente (parcial), e “ainda sem base” abaixo de 4 semanas com registro.
- **Como os minutos de estudo são contados:** por dia vale o **maior** entre as sessões do Estudo e o que foi lançado como “Estudo” no Tempo — a mesma regra já usada nos indicadores do Foco (`analise.js`), para não contar em dobro quando a integração grava nos dois lados.
- **O que não mudou:** o bloco **Pulso** continua com Foco · Páginas · **Tarefas** · Pedal (a troca vale só para a Faixa típica). Isso é feito por uma lista própria `SINAIS_TIPICA` em `foco/tipica.js`; o sinal `estudo` foi adicionado ao motor (`foco/pulso.js`) sem entrar nos 4 cartões do Pulso.
- **Testes:** `test/foco-tipica.test.mjs` ganhou 3 casos (ordem dos sinais; regra do “maior entre sessões e Tempo”, acima da faixa; estudo sem registros = sem base). Suíte completa **225 passa / 0 falha**. Service Worker v188.

Arquivos alterados: `public/js/foco/pulso.js`, `public/js/foco/tipica.js`, `test/foco-tipica.test.mjs`, `public/sw.js`, `test/fixtures/linha-de-base.json`, `CHANGELOG.md`, `README.md`.

### V161 · Correção — “Ver todos” das listas longas (Concluídas antes, Sem data, Próximas) não fazia nada (19/12/2026)

- **Causa:** em `tarefas/abas/hoje.js`, o conjunto que lembra quais listas longas estão expandidas (`longasAbertas`) estava declarado **dentro de `telaHoje()`**, função que roda a cada desenho da tela. Ao tocar em “Ver todos (N)” o app marcava a lista como aberta e redesenhava — e o redesenho criava um conjunto novo, vazio, esquecendo o toque na hora. O botão parecia morto (e “Mostrar menos” nunca aparecia).
- **Correção:** o estado (`LIM_LONGAS` e `longasAbertas`) foi para o nível do módulo, fora de `telaHoje()`. Agora “Ver todos” expande a lista inteira e “Mostrar menos” volta aos 8 primeiros; a escolha dura enquanto a página estiver aberta.
- **Detalhe de brinde:** o número no título do grupo (“Concluídas antes (N)”) contava o próprio botão “Ver todos” como se fosse uma tarefa (aparecia 9 para 8 tarefas mostradas). Passa a mostrar o total real da lista.
- Aplica-se às três listas longas da aba Todas: **Concluídas antes**, **Sem data** e **Próximas (> 7 dias)**. Sem mudança de servidor, chaves ou endpoints. Service Worker v187.

Arquivos alterados: `public/js/tarefas/abas/hoje.js`, `public/sw.js`, `test/fixtures/linha-de-base.json`, `CHANGELOG.md`, `README.md`.

### V160 · “Selecionar várias” também na aba Todas (19/12/2026)

- **Aba Todas (Tarefas):** o botão **“☑ Selecionar várias”** agora aparece também aqui, logo abaixo de “Ordenar por” (com 2+ tarefas na lista). No modo seleção cada tarefa ganha a caixa de marcar (os botões Editar/Pular/Meu dia somem para não atrapalhar) e a barra mostra **Excluir (N)** — com confirmação em segundo toque — e **Cancelar**. Também funciona na lista filtrada “Ver quais são” (sem tipo). Aqui não há “Tirar do Meu dia” nem “Selecionar todas”: as listas têm grupos recolhidos e marcar tudo poderia excluir o que não está à vista.
- **Código compartilhado:** a barra e a lógica de seleção saíram de `abas/dia.js` para o novo `abas/lote.js`, usado por Meu dia e Todas. A caixa de marcar passou a ser desenhada por `itemHoje` (`abas/hoje.js`). O modo seleção vale só para a aba em que foi ligado e se desfaz ao trocar de aba.
- Sem mudança de servidor, chaves de armazenamento ou endpoints. Service Worker v186.

Arquivos alterados: `public/js/tarefas/abas/lote.js` (novo), `abas/dia.js`, `abas/hoje.js`, `estado.js`, `public/sw.js`, `test/fixtures/linha-de-base.json`, `CHANGELOG.md`, `README.md`.

### V159 · Foco — remove os cartões de métricas do topo (e devolve a Faixa do Dia) (19/12/2026)

- **Correção da v158.** Na v158 o “primeiro card” do Foco foi entendido como a Faixa do Dia e ela foi removida por engano. O pedido era outro: os **cinco cartões de métricas** (Tempo, Leitura, Estudo, Tarefas e Casa, Pedal). Agora **eles** saem do painel e a **Faixa do Dia volta** ao topo, como antes.
- Removidos `heroCard`/`metricaItem` de `foco/ui-console.js` e a chamada em `foco/main.js`. O restante do painel (Pior do dia, Pulso, Trilha, metas etc.) não muda; os dados desses cartões continuam sendo calculados porque a seção de metas usa os mesmos números.
- Sem mudança de chaves, endpoints ou servidor. Service Worker v185.

Arquivos alterados: `public/js/foco/main.js`, `public/js/foco/ui-console.js`, `public/sw.js`, `test/fixtures/linha-de-base.json`, `CHANGELOG.md`, `README.md`.

### V158 · Sugestões de 19/12/2026 — seleção em lote, “Minha rotina” por dia da semana e Foco sem a Faixa do Dia (19/12/2026)

**1 · Remover várias tarefas de uma vez (Tarefas › Meu dia).** Novo botão **“☑ Selecionar várias”** (aparece com 2+ tarefas no dia). No modo seleção cada tarefa ganha uma caixa de marcar (alça de arrastar, ▲▼ e ✕ somem para não atrapalhar) e surge uma barra com **Selecionar todas / Limpar seleção**, **Tirar do Meu dia (N)**, **Excluir (N)** — a exclusão pede confirmação com um segundo toque — e **Cancelar**. “Tirar” reaproveita a ação de uma tarefa, uma por vez (some na hora e volta sozinha se a gravação falhar); “Excluir” arquiva no Notion (continua restaurável pela lixeira), segue mesmo se uma falhar e avisa quantas não foram. Sem rota nova no servidor. Arquivos: `tarefas/abas/dia.js`, `tarefas/acoes.js`, `tarefas/estado.js`, `tarefas.css`.

**2 · “Minha rotina” grava a ordem por dia da semana.** Análise de viabilidade e impacto:
- **Viável e de baixo risco**, porque a ordem só é lida em dois lugares (Meu dia e a aba Todas, via `comparador`) e só é gravada pelo arrastar em “Minha rotina”.
- **Armazenamento:** guardar 7 posições exigiria 7 colunas novas no Notion ou inchar a linha `__config__` (limite de 18 mil caracteres, compartilhado com todas as metas). Em vez disso, **uma única coluna Texto** na base de tarefas — **“Ordem da rotina (dias)”** — guarda por tarefa as suas posições, ex.: `{"1":0,"3":2}` (0 = domingo … 6 = sábado). A coluna é opcional: sem ela a ordem por dia fica só no aparelho (mesma chave `tarefas_rotina_ordem`, campo novo `dias`, sem chave nova).
- **Compatibilidade:** a coluna numérica “Ordem da rotina” vira a **ordem geral de reserva**. Um dia da semana que ainda não foi reordenado herda essa ordem; ninguém perde a trilha atual. Ao arrastar numa segunda, só a segunda é gravada — terça, quarta etc. não são tocadas.
- **Custo:** a primeira reordenação de cada dia grava todas as tarefas visíveis (poucas dezenas de escritas, em lotes de 3); depois só o que mudou (delta). A rota `/api/tarefas/rotinaordem` aceita agora `{id,pos,dia}`; sem `dia` age como antes. O servidor lê o valor atual antes de gravar, para não apagar o que outro aparelho gravou em outro dia.
- **Limites assumidos:** a ordem de cada dia vale para qualquer semana (é “toda segunda”, não “esta segunda”); tarefas que saem da base deixam uma posição órfã inofensiva; tarefa nova entra no fim do dia até ser arrastada.
- **Correção de brinde:** a fila de envio da rotina agora **junta** as alterações pendentes em vez de sobrescrever (arrastes rápidos em sequência podiam perder o primeiro).
- Texto de ajuda da barra de ordem atualizado (“o que você ordenar hoje (terça-feira) vale só para as próximas terças-feiras…”). Arquivos: `lib/rotina-dias.js` (novo, regras puras), `tarefas/ordem.js`, `src/rotas/tarefas.js`, `src/colunas.js`.

**3 · Foco sem o primeiro card (REVISTO NA V159: a Faixa do Dia voltou; saíram os cartões de métricas).** Removida a **Faixa do Dia** (saudação + linha hora a hora) do topo do painel, e o espaço dela no esqueleto de carregamento. O painel abre agora no “Pior do dia” (quando houver) e nos indicadores. O cálculo (`foco/faixa.js`) e o registro por hora continuam intactos, só não são desenhados. Arquivos: `foco/main.js`, `foco/ui-console.js`.

**Validações:** novo `test/rotina-dias.test.mjs` (7 casos: dia da semana, leitura tolerante do texto, mescla sem tocar outros dias, ordem efetiva, delta só do dia pedido). Suíte completa **222 passa / 0 falha**; sintaxe dos arquivos alterados conferida. Service Worker v184 (lista de assets regenerada); fixtures recomputados.

**Para ativar a rotina por dia em todos os aparelhos:** no Notion, na base de tarefas, crie a coluna **Ordem da rotina (dias)** do tipo **Texto**.

### V157 · Lote H — sugestões de meta do Pedal seguem a mesma trava da Leitura (18/12/2026)

- **Trava “≤110%” chega à aba Metas do Pedal.** Até agora, “Usar sugestões” e a linha “Sugestão agora” preenchiam alvos de mês/ano calculados pelas últimas 4 semanas fechadas (+10%), mesmo quando a meta já estava sendo cumprida sem folga. Passam a respeitar exatamente o modelo da Leitura (lib/trava-meta.js, régua única `FOLGA_MAX` exportada): quem está entre 100% e 110% do ritmo ideal vê apenas “manter os alvos atuais”; o botão some quando **ambos** os alvos estão nesse intervalo, e um lado continua sugerindo normalmente enquanto o outro estiver travado. Ritmo abaixo de 100% ou acima de 110% mantém as sugestões como antes.
- Mesmo comportamento já vigente em: Leitura (abas/Metas), Tempo (aba Ajustes) e Pedal (aba Análises, alvo semanal exclusivo) — todos usam a mesma biblioteca desde a Fase 4; faltava esta superfície.
- Sem mudanças em chaves de armazenamento nem endpoints. Service Worker v181 (pré-carga renova os arquivos das páginas).

### V156 · Fechamento — suíte 100% verde (dois defeitos reais de teste corrigidos) (18/12/2026)

- **Falha nº 1 (ordem-core):** o arquivo importava `describe`/`it` nominais do `node:test` — exportações que só existem desde o Node 20. Como o projeto precisa rodar onde o runner estiver (Node 18+), passou a usar `import { test as it }` + um agrupador local de uma linha para o `describe`. Nenhuma regra de ordenação foi tocada (`tarefas/ordem-core.js` intocado).
- **Falha nº 2 (v123):** WebCrypto só virou global no Node 19; no Node 18 o teste morria em `crypto is not defined` antes de tocar o worker. Polyfill mínimo **dentro do próprio teste** (`webcrypto` de `node:crypto` quando ausente). Produção intocada — no runtime dos Workers o `crypto` já é global.
- **Resultado:** suíte completa **39 passa / 0 falha** — primeiro verde total desta montagem. Só arquivos de teste + este registro mudaram; nada de código de aplicação, logo sem novo Service Worker nesta etapa.
- **Varredura final de duplicação — encerrada sem novas extrações, com justificativa:** `painelPeriodo` (Leitura × Pedal) divergem de propósito (a Leitura calcula o plano interno; o Pedal recebe valores prontos); gráficos/cartões restantes já usam libs compartilhadas ou têm montagem própria barata. Extrair mais seria risco sem retorno.
- **Documentação:** README alinhado ao estado atual — novidades até v156 e remoção da nota desatualizada sobre `describe`/`it` (Node 22).

### V155 · Lote E — consolidação: conclusão compartilhada (Casa/Tarefas) + núcleo dos cronômetros (Tempo/Estudo) (18/12/2026)

**E1 · um só planejamento pós-conclusão.** A regra espelhada do servidor (“concluiu → recorrente pega a próxima ocorrência; ciclo soma dias; única fica Feito”) vivia copiada, linha a linha, na Casa e nas Tarefas. Vai para `lib/concluir-tarefa.js` (`aposConclusao`), e as duas páginas passam a chamar a mesma função. Mesma expressão literal de antes — comportamento preservado — e o import órfão de `somaDias` saiu das ações das Tarefas.

**E2 · núcleo puro dos cronômetros.** `msDecorrido` (contagem com pausa congelando o total) e `alternarPausa` (pausa/retomada sem perder milissegundos) estavam duplicados nos cronômetros do Tempo e do Estudo. Extraídos para `lib/cron-core.js`; cada página continua dona do próprio estado persistido, da UI, da agenda/wake-lock (mensagens próprias por área) e do Pomodoro/modo simulado, que são exclusivos de cada uma.

**Fora de escopo, de propósito**: os dois arquivos carregam bastante lógica legítima e específica (formulários, Pomodoro, tela cheia do simulador). Concentrar onde bug custa caro — a matemática de contagem — foi o corte de melhor risco/benefício; o resto segue candidato a ondas futuras.

**Testes e validações**: novos `test/concluir-tarefa.test.mjs` (única, ciclo, recorrente, vencimento futuro) e `test/cron-core.test.mjs` (conta, congela, retoma, campos extras); suíte completa verde exceto as duas falhas ambientais já conhecidas do Node 18 deste container (ordem-core, v123). Service Worker v180 (novos módulos na pré-carga). Nenhuma mudança em chaves de armazenamento ou endpoints.

### V154 · Lote D0 — higiene de exportação CSV (Estudo e Pedal alinhados ao padrão) (18/12/2026)

- **Sem mudança de comportamento relevante.** Estudo (`abas/analises.js`) e Pedal (`abas/analises.js`) usavam cópias locais do escape de células (esc/escv, sempre entre aspas); passam a usar o `csvEsc` já compartilhado de `lib/exportar.js` — o mesmo que Tempo e Leitura usam. Efeito único: aspas apenas quando necessário, igual às demais exportações do app.
- **Nenhuma chave, endpoint ou arquivo novo/removido.** Duas linhas locais retiradas, imports ajustados.
- **Validações:** sintaxe ok; suíte idêntica à anterior. Service Worker v179.

Arquivos alterados: `public/js/estudo/abas/analises.js`, `public/js/pedal/abas/analises.js`, `public/sw.js`, `CHANGELOG.md`, fixtures recomputados.

### V153 · Lote C1 — divisão do `foco/main.js` + estado compartilhado (18/12/2026)

- **Sem mudança de comportamento observável.** A única exceção é um ajuste aprovado neste lote, cosmético: o carimbo “painel atualizado às HH:MM” saiu do fluxo dos cartões e passou a morar no rodapé da página.
- **Divisão estrutural:** `public/js/foco/main.js` caiu de **1261 para 344 linhas**, com a lógica distribuída em 10 módulos novos: `estado.js` (a instância viva da página), `ui-console.js` (faixa do dia, herói, sinais vitais e o pior atraso), `ui-trilha.js`, `ui-toasts.js`, `retrato.js` (fast-start/offline), `ui-passos.js` (próximos passos), `ui-memoria.js` (memória de 12 meses, sequências e detalhe colapsável), `ui-ritmo.js` (mapa do ano, faixa típica, metas e tendência), `ui-diagnostico.js` (+ carimbo) e `ui-rituais.js` (check-in e revisão semanais).
- **Estado compartilhado explícito:** `S` e `D` passam a viver em `public/js/foco/estado.js` e são importados como a MESMA instância pelas partes que precisam ler/escrever (antes ficavam soltos dentro do main e atravessavam o arquivo inteiro).
- **Injeção explícita:** os laços que precisam redesenhar a página viraram canais configuráveis (`initRituais`, `configurarRitmo`, `configurarRetrato`) — nada de referência cruzada escondida entre módulo e orquestrador.
- **“Sequências”:** mantida como painel colapsável recolhido por padrão (decisão registrada; era o único corte candidato deste lote).
- **Registros atualizados:** fixtures recomputados — as mesmas **77 chaves** de localStorage (nenhuma entrada nova ou removida; apenas 4 chaves tiveram o arquivo-fonte atualizado pela realocação); Service Worker **v178** com assets regenerados.
- **Validações:** sintaxe ok nos 11 arquivos tocados; contratos de export/import conferidos símbolo a símbolo; suíte permanece **35 passa / 2 falha** — as duas únicas falhas continuam sendo limitações pré-existentes do Node 18 deste ambiente (`ordem-core` usa `describe/it`; `v123` usa o global `crypto`).
- Arquivos alterados: `public/js/foco/main.js`, `public/js/foco/estado.js`, `public/js/foco/ui-console.js`, `public/js/foco/ui-trilha.js`, `public/js/foco/ui-toasts.js`, `public/js/foco/retrato.js`, `public/js/foco/ui-passos.js`, `public/js/foco/ui-memoria.js`, `public/js/foco/ui-ritmo.js`, `public/js/foco/ui-diagnostico.js`, `public/js/foco/ui-rituais.js`, `public/sw.js`, `test/fixtures/chaves-localstorage.json`, `test/fixtures/linha-de-base.json`, `CHANGELOG.md`.

### V152 · Lote B — motor único de metas + shell comum (18/12/2026)

- **B1 · Motor de metas:** novo `public/js/lib/meta-core.js` concentra o cálculo de “quanto falta” e do “ritmo por dia” de um período — a regra canônica da sugestão corrigida na V149 (faltando ÷ dias restantes contando hoje, sempre arredondado para cima). Tempo (`periodo.js`) e Leitura (`plano.js`) passaram a consultar o núcleo: os dois lados eram o MESMO algoritmo reimplementado (~60 linhas duplicadas). Nenhum resultado mudou; novos testes em `test/meta-core.test.mjs` cobrem a regressão exata do bug, período encerrado/futuro, fevereiro bissexto e guarda contra meta zerada.
- **B2 · Shell comum:** o menu de aplicativos agora vive só em `public/menu.js`; os 8 HTMLs ficaram com um marcador idêntico (`<nav class="produtos">` + `<script src="/menu.js">`). Trocar página ou a ordem do menu passou de 8 edições para 1; o destaque (`aria-current`) passou a ser decidido pela rota atual, no próprio script. Os 8 menus saíram iguais por construção, então o teste de invariantes virou uma conferência do marcador + da lista declarada no `menu.js`.
- **Desvio conhecido fechado (registrado no Lote A):** `sw.js` agora reconhece "/", "/foco" e "/pedal" na função `pagina()` (offline abre a própria página em vez de cair em `/tarefas`); o gerador pré-cacheia as duas rotas; o teste do SW saiu do modo TODO e valida as páginas do menu. Lista de assets regenerada (198 entradas).
- **Sem mudança de dados:** nenhuma chave nova de localStorage (registro congelado segue com 77 chaves), nenhum endpoint alterado, nada removido do Notion.
- Arquivos alterados: `public/js/lib/meta-core.js` (novo), `public/menu.js` (novo), `test/meta-core.test.mjs` (novo), `public/js/tempo/periodo.js`, `public/js/leitura/plano.js`, `public/sw.js`, `scripts/gerar-sw-assets.mjs`, `scripts/catalogar.mjs`, `test/invariantes-menu.test.mjs`, `test/invariantes-sw.test.mjs`, `test/fixtures/linha-de-base.json`, `public/*.html` (×8), `CHANGELOG.md`.
- Service Worker **v177**.

### V151 · Lote A2 — higiene: exports, órfão e CSS morto (18/12/2026)

- **Sem mudança de comportamento.** Backup datado do estado anterior feito antes de aplicar.
- **12 `export`s retirados** (símbolos usados só no próprio arquivo e sem teste que os importe): `piorAtraso` (`foco/analise.js`), `nivelFaixa` (`foco/faixa.js`), `MIN_DX`, `RAZAO`, `MAX_MS`, `BORDA` e `mostrarAbaAtiva` (`lib/deslizar.js`), `FOLGA_MAX` (`lib/trava-meta.js`), `LIMITE_ATIVO_HORA` (`lib/uso.js`), `COOKIE` (`src/auth.js`; `SESSAO_SEG`, `JANELA_MS` e `MAX_FALHAS` seguem exportados), `MAX_IMGS_SUG` (`src/configuracao.js`) e `SOMAR_A_PARTIR` (`src/rotas/pedal.js`). Os 41 que os testes importam ficaram como estão.
- **Símbolo órfão removido:** `fraseComparacao` (`lib/impulso.js`), sobra da comparação semanal retirada na V149. Os órfãos que só os testes usam (`rotuloNivel`, `resumoRegistro`, `resumoUso`) foram mantidos.
- **CSS morto removido** (classes que nenhum HTML/JS usa): `comum.css` (21 regras), `foco.css` (29), `leitura.css` (8), `pedal.css` (6), `tarefas.css` (13), `tempo.css` (9). Entre elas: utilitários `.u-*` sem uso, resto do recurso de captura (`.fab-*`, `.dialogo-captura`…), selos e blocos de pendências do Foco, `.imp-*` do painel de impulso antigo e a legenda do mapa de calor do Tempo (`.sw0`–`.sw4`, `.swf`, `.sws`).
- **Mantidas de propósito:** classes montadas por concatenação (`.md-l1`–`.md-l4`, `.ft-dentro/acima/abaixo`, `.n2`–`.n4`) e `.area-dados`.
- **Simplificação:** `:not(.tab-cal)` saiu dos 7 seletores da tabela do Tempo em tela estreita (a classe nunca era aplicada, então a condição era sempre verdadeira). Nenhuma outra regra concorre com esses seletores.
- Arquivos alterados: `public/js/foco/analise.js`, `public/js/foco/faixa.js`, `public/js/lib/deslizar.js`, `public/js/lib/trava-meta.js`, `public/js/lib/uso.js`, `public/js/lib/impulso.js`, `src/auth.js`, `src/configuracao.js`, `src/rotas/pedal.js`, `public/comum.css`, `public/foco.css`, `public/leitura.css`, `public/pedal.css`, `public/tarefas.css`, `public/tempo.css`, `public/sw.js`, `test/fixtures/linha-de-base.json`, `CHANGELOG.md`.
- Service Worker **v176**.

### V150 · Lote A1 — andaime de testes de invariantes (18/12/2026)

- **Só adição, nenhum arquivo funcional alterado** (nada em `public/` nem em `src/`; Service Worker continua **v175**).
- Novos testes de invariantes:
  - `invariantes-menu`: o menu de aplicativos é idêntico nos 8 HTMLs (links, ordem, textos); `aria-current` só na própria página; todo link aponta para uma página existente.
  - `invariantes-sw`: bloco `ASSETS` ≡ arquivos reais de `public/` (nos dois sentidos); tudo que as páginas pedem está no cache.
  - `invariantes-endpoints`: todo `/api/...` chamado pelo front tem rota no servidor.
  - `invariantes-chaves`: registro central das chaves de localStorage/sessionStorage (77 chaves, congeladas em `test/fixtures/chaves-localstorage.json`); chave sumida, renomeada ou nova falha o teste.
- Novo `npm run catalogar` (`scripts/catalogar.mjs`): regrava o registro de chaves e a linha de base (`test/fixtures/linha-de-base.json`: linhas por arquivo, endpoints, rotas, menu).
- Varredura compartilhada em `test/_util/varredura.mjs` (somente leitura).
- Correção de teste (não do app): o stub de `document` de `test/v123.test.mjs` não tinha `querySelectorAll`, então o teste "ajustes do tempo: a frequência semanal…" falhava desde antes; o código de `ajustes.js` não mudou.
- **Desvio conhecido, registrado como TODO** (não quebra a suíte): `pagina()` do `sw.js` só reconhece 6 rotas; offline, `/foco` (start_url do manifest) e `/pedal` caem na página `/tarefas`. Fica para o B2 (shell comum).

### V149 · Aplicação das sugestões do "Meu dia" (18/12/2026)

- **Sugestão 1 · Tempo (metas de mês e ano):** o "precisa de X por dia" estava errado (ex.: faltavam 15 min em 14 dias e mostrava 7 min/dia). A conta somava o que já tinha sido feito hoje ao que faltava. Agora é simplesmente o que falta dividido pelos dias restantes (contando hoje), arredondado para cima: 15 min em 14 dias = 2 min por dia.
- **Sugestão 2 · Tarefas (painel de impulso):** saiu a comparação com a semana anterior ("26 esta semana · 9 na anterior", o +17, o traço da semana passada e a frase "à frente da semana passada"). Tarefas rotineiras não ficam registradas como feitas, então o histórico da semana anterior sempre ficava menor. Fica só "N concluídas esta semana" e as barras por dia. A conta `semana()` em `lib/impulso.js` não mudou.
- **Sugestão 3 · Foco (Próximos passos) no computador:** faltava um `}` no `foco.css`; o `@media (max-width:430px)` ficava aberto e os estilos das abas e cartões de Próximos passos só valiam em tela de celular. Chave fechada: agora o visual é o mesmo no computador e no celular.
- Novo teste `test/css-balanceado.test.mjs`: falha se algum `.css` de `public/` ficar com chave aberta.
- Arquivos alterados: `public/foco.css`, `public/js/tempo/periodo.js`, `public/js/tarefas/abas/impulso.js`, `public/sw.js`, `test/css-balanceado.test.mjs` (novo), `CHANGELOG.md`.
- Service Worker **v175**.

### V148 · Fase 6 (blocos B e C) — cortes e mesclas (17/12/2026)

- **B1:** a média por dia da semana ficou só no Tempo (saiu de Leitura e Estudo).
- **B2:** saiu "Próximos 7 dias por dia da semana" (Tarefas).
- **B3:** saíram o mapa de calor de 20 semanas (Tempo, com o "Copiar link do dia"; links `#dia=` antigos continuam abrindo) e "Páginas por mês neste ano" (Leitura). Fica o Mapa do ano no Foco, com seletor de área.
- **B4:** "Marcos pessoais" só no Foco, agora com os do Pedal; a lista mostra todos.
- **C1:** "Recorrência e cadência" virou "Tarefas fora do ciclo" (só aparece se houver atraso).
- **C2:** "Tempo por tipo de sessão" só com 3 ou mais tipos.
- Nenhum dado salvo foi apagado. Service Worker **v174**.

### V147 · Fase 6 (bloco A) — cortes de blocos redundantes (17/12/2026)

- **Foco:** saiu o "Resumo do dia e da semana" em texto (repetia o Pulso) e o cartão "Cada área, em números" (repetia Pulso e Metas). O bloco recolhível "Números e sequências" passou a se chamar "Sequências".
- **Leitura (Análises):** saiu "Tempo de leitura por livro" (misturava minutos informados com minutos estimados pelas páginas). O tempo estimado por livro continua na lista "Desempenho e prazos por livro".
- **Nada foi apagado dos dados:** o diagnóstico exportado do Foco continua trazendo o resumo e os números por área.
- **Não feito:** A3 (tirar o "Diagnóstico para IA" do Foco). A página Dados exporta as tabelas brutas, não este resumo; os dois não são duplicados. Fica para decisão.
- Arquivos alterados: `public/js/foco/main.js`, `public/foco.css`, `public/js/leitura/abas/analises.js`, `public/leitura.css`, `public/sw.js`, `CHANGELOG.md`.
- Service Worker **v173**.

### V146 · Fase 4 (2b e 3) e Fase 5 (13) — metas, sequência de tarefas e próximos passos (17/12/2026)

- **2b · Trava gentil nas sugestões de meta:** quando, nas últimas 4 semanas, o realizado ficou entre 100% e 110% da meta atual, a sugestão deixa de propor aumento e diz "Você está cumprindo no limite… manter esta meta é uma boa escolha". Acima de 110% (folga) a sugestão volta; abaixo de 100% a trava não age. Vale para Tempo (categorias de acúmulo; o limite de Tela não muda), Leitura (meta diária) e Pedal (meta exclusiva em km). Em Tempo, o botão de aplicar sugestão também fica bloqueado nesse caso.
- **3 · Sequência de tarefas** em "Sequências em jogo hoje" (Foco): usa a meta que já vale na página Tarefas (dia garantido com 70% do que vence hoje + atrasadas; dia sem nada vencendo não conta nem quebra). Aparece quando há sequência e hoje ainda falta bater os 70%, com quantas tarefas faltam. Somente leitura: o Foco não grava nem sobrescreve o placar. Depende do placar anotado neste aparelho (a página Tarefas precisa ter sido aberta ao menos uma vez).
- **13 · Próximos passos em abas** Hoje · Semana · Mês · Ano, com contador por aba e cartões compactos: ícone e cor da área, barra de progresso (metas) e botão de ação direta (Registrar, Estudar, Ver tarefas…). Abre na primeira aba que tem itens.
- Refatoração sem mudança de comportamento: `anotarDia` passou a usar `calcularDias` (cálculo puro).
- Arquivos alterados: `public/js/lib/trava-meta.js` (novo), `public/js/lib/impulso.js`, `public/js/tempo/ajustes.js`, `public/js/leitura/abas/metas.js`, `public/js/pedal/abas/analises.js`, `public/js/foco/main.js`, `public/js/foco/passos.js`, `public/foco.css`, `public/sw.js`, `test/fase4-metas-sequencia.test.mjs` (novo), `CHANGELOG.md`.
- Service Worker **v172**.

### V145 · Fase 5 (parte) — deslizar para trocar de página (17/12/2026)

- **Deslizar para o lado** troca de página na ordem do menu (Foco, Tarefas, Casa, Tempo, Leitura, Estudo, Pedal). Dedo para a esquerda vai para a próxima; para a direita, a anterior. Nas pontas não dá a volta.
- **Aba ativa visível:** no celular, a barra rola sozinha até a página atual ao abrir.
- **Não dispara** em rolagem vertical, gesto curto ou lento, bordas da tela (gesto "voltar" do sistema), gráficos, áreas com rolagem horizontal, campos de texto, alça de arrastar tarefas, janelas abertas, texto selecionado ou toque com mais de um dedo. A página Dados (fora do menu) não troca.
- **Pendentes de decisão:** 2b (travas das metas), 3 (sequência de tarefas) e 13 (Próximos passos visual).
- Arquivos alterados: `public/js/lib/deslizar.js` (novo), `public/comum.js`, `public/sw.js`, `test/fase5-deslizar.test.mjs` (novo), `CHANGELOG.md`.
- Service Worker **v171**.

### V144 · Fase 4 das sugestões — histórico de eventos (17/12/2026)

- **Histórico das tarefas** (inclui Casa): criação, conclusão, reabertura, edição (com os campos alterados) e exclusão, com data e hora. “Pular” entra como edição.
- **Onde ver:** Tarefas › Análises › “Histórico de eventos” (os 300 mais recentes).
- **Sincronização:** gravado pelo Worker no Notion, uma página por mês (`__hist__AAAA-MM`) na base de tarefas. Cada evento é acrescentado, sem reescrever os anteriores.
- **Sem passado inventado:** o registro começa nesta versão. Alterações feitas direto no Notion não entram. Uma ação feita sem conexão leva a hora em que chegou ao servidor.
- **Pendentes de aprovação:** travas nas sugestões de meta (2b) e sequência de tarefas (3).
- Arquivos alterados: `src/historico.js` (novo), `src/rotas/tarefas.js`, `src/worker.js`, `public/js/tarefas/historico.js` (novo), `public/js/tarefas/abas/analises.js`, `public/sw.js`, `test/fase4-historico.test.mjs` (novo), `CHANGELOG.md`.
- Service Worker **v170**.

### V143 · Fase 3 das sugestões — dados e sincronização (17/12/2026)

- **Pedal conta como Atividade física:** o tempo da saída entra no Tempo e no Foco sem criar cópia. Editar ou apagar o pedal atualiza os dois. No Tempo aparece como “do Pedal”.
- **Sem contagem dupla no histórico:** até 17/12/2026, cada dia vale o maior entre o lançado à mão e o pedal; a partir de 18/12/2026, os dois somam. Nenhum lançamento antigo é alterado. A data está em `SOMAR_A_PARTIR` (`src/rotas/pedal.js`).
- **Exportação e importação:** os minutos do pedal saem com origem `pedal` e são ignorados na importação.
- **Registro por hora sincronizado:** a Faixa do Dia passa a ser guardada também no Notion (linha `__uso__` da base de tarefas, mesmo esquema do `__placar__`). Os aparelhos são fundidos, sem sobrescrever.
- Arquivos alterados: `src/uso.js` (novo), `src/rotas/tarefas.js`, `src/rotas/tempo.js`, `src/rotas/pedal.js`, `public/js/lib/uso-merge.js` (novo), `public/js/lib/uso-sync.js` (novo), `public/js/lib/uso.js`, `public/js/lib/api.js`, `public/js/foco/main.js`, `public/js/foco/faixa.js`, `public/js/tempo/abas/hoje.js`, `public/js/dados/montar.js`, `public/js/dados/importar.js`, `public/sw.js`, `test/fase3-dados.test.mjs` (novo), `CHANGELOG.md`.
- Service Worker **v169**.

### V142 · Fase 2 das sugestões — ajustes (17/12/2026)

- **Prioridade** removida de Tarefas, Casa, análises, busca e Sugestões. A coluna no Notion, a exportação e a importação continuam como estavam.
- **Estudo:** sessões e revisões podem ser editadas (data, minutos, nota); a lista tem “Ver todas”. Editar ou apagar uma revisão recalcula a próxima data do assunto.
- **Tempo:** botões +15, +30 e +60 em uma linha, abaixo do texto.
- **Mapa do Ano** recolhido por padrão.
- **Memória de 12 meses:** tocar no mês mostra todos os números.
- Service Worker **v168**.

### V141 · Fase 1 das sugestões — correções (17/12/2026)

- **“Não dá mais / não cabe mais” (semana livre):** o cálculo comparava minutos com dias. Agora só avisa quando os minutos que faltam passam dos minutos restantes até domingo.
- **“min min” repetido** nos textos do Tempo.
- **Revisão duplicada:** o painel de notas fecha no primeiro toque e o botão mostra “Salvando…” até terminar.
- **Gráfico semanal da Leitura:** datas semana sim, semana não; semana sem leitura aparece como um traço.
- **Selo “Acima da faixa”:** tinha texto escuro em fundo escuro; agora é verde com borda.
- Service Worker **v167**.

### V140 · Próximos passos guiados pelas metas (14/12/2026)

- **Pedido do dono:** o Foco deve ser uma central que reflita metas e objetivos, sempre atualizada.
- **Novo motor** `public/js/foco/passos.js`: itens de hoje, semana, mês e **ano** calculados das metas de Tempo, Leitura (inclusive por livro), Estudo por matéria, roteiro do mestrado, Pedal e das pendências de tarefas e revisões. Item cumprido some; os lembretes genéricos foram removidos.
- Cada meta mostra quanto falta, quanto fazer por dia e o atraso em relação ao ritmo.
- O roteiro do mestrado foi movido para `public/js/lib/roteiro.js`, usado pelo Estudo e pelo Foco.
- Arquivos alterados: `public/js/foco/passos.js` (novo), `public/js/lib/roteiro.js` (novo), `public/js/foco/analise.js`, `public/js/foco/main.js`, `public/js/estudo/mestrado.js`, `public/foco.css`, `public/sw.js` (cache **v166**), `CHANGELOG.md`.

### V139 · Revisão dos “próximos passos” (14/12/2026)

- **Pedal (hoje):** o lembrete dos km que faltam some quando já há saída registrada no dia.
- **Leitura (semana):** some quando os últimos 7 dias fechados já alcançaram a meta.
- **Leitura (mês):** passa a usar a meta mensal e as páginas lidas no mês (antes, só diária × 30); some quando a meta é batida.
- **Tempo (mês):** o item de constância some com 5 ou mais dias com registro nos últimos 7.
- Arquivos alterados: `public/js/foco/analise.js`, `public/sw.js` (cache **v165**), `CHANGELOG.md`.

### V138 · Correção — item de leitura continuava em “hoje” depois de ler (14/12/2026)

- **Causa:** “Avançar os livros em leitura” aparecia sempre que havia livro em leitura, sem olhar se já existiam páginas registradas no dia.
- **Correção:** com qualquer página registrada hoje, os lembretes diários de leitura deixam de aparecer.
- Arquivos alterados: `public/js/foco/analise.js`, `public/sw.js` (cache **v164**), `CHANGELOG.md`.

### V137 · Correção — check-in preso em “Salvando…” (14/12/2026)

- **Causa:** o card era redesenhado antes de o salvamento ser marcado como terminado; o aviso e os botões travados ficavam na tela mesmo com o dado já salvo. A conclusão da revisão semanal tinha o mesmo padrão.
- **Resposta imediata:** a nota tocada aparece na hora e os botões continuam ativos; vale sempre a última escolha.
- **Falha visível:** se não salvar, o card avisa.
- Arquivos alterados: `public/js/foco/checkin.js`, `public/js/foco/revisao.js`, `public/js/foco/main.js`, `public/sw.js` (cache **v163**), `CHANGELOG.md`.

### V136 · Correção — erro 500 ao salvar a configuração (14/12/2026)

- **Causa:** `src/rotas/tempo.js` usava `limpaCheckins` e `limpaRevisoesSemanais` sem importar. Todo `PUT /api/config` sem esses blocos (como o das sugestões) falhava quando já havia configuração salva.
- **Correção:** as duas funções passaram a ser importadas.
- Arquivos alterados: `src/rotas/tempo.js`, `CHANGELOG.md`.

### V135 · Diagnóstico — motivo da falha na faixa de status (14/12/2026)

- **Problema relatado:** o aviso “alteração aguardando o servidor” continuava, sem dizer o motivo.
- A faixa agora mostra entre parênteses o código e a mensagem da última falha. A causa no servidor ainda não foi corrigida.
- Arquivos alterados: `public/js/lib/fila-sync.js`, `public/comum.js`, `public/sw.js` (cache **v162**), `CHANGELOG.md`.

### V134 · Correção — alterações presas na fila mesmo com internet (14/12/2026)

- **Problema relatado:** ao adicionar uma sugestão aparecia “2 alterações prontas para enviar quando houver conexão”, apesar de haver internet.
- **Espera longa:** depois de uma falha do servidor, a fila podia esperar até 4 horas, mesmo com a conexão normal. Agora tenta de novo ao abrir a página, quando a internet volta e quando qualquer requisição dá certo (no máximo uma vez por minuto). Um item novo também não fica mais esperando o intervalo de um item antigo.
- **Risco de perda de dados:** uma gravação antiga da configuração (`PUT /api/config`) podia ser reenviada por cima de uma mais nova. Agora só a mais nova fica na fila, e ela é descartada se uma gravação posterior já tiver dado certo.
- **Contador:** passa a refletir o que realmente está na fila.
- **Mensagem:** com internet, o aviso agora diz que a alteração está aguardando o servidor.
- **Prevenção:** a divisão do texto enviado ao Notion não corta mais um emoji ao meio.
- Arquivos alterados: `public/js/lib/fila-sync.js`, `public/js/lib/api.js`, `public/comum.js`, `src/configuracao.js`, `public/sw.js` (cache **v161**), `CHANGELOG.md`.

### V133 · Polimento — Mapa do Ano recolhível e compacto (14/12/2026)

- **Feedback do dono:** o Mapa do Ano ocupava muita tela vertical (cada semana era uma linha alta, do tamanho da largura da coluna) e tornava o deslize maçante.
- **Correção A (compactação):** as células deixaram de ser quadradas (`aspect-ratio:1`) e passaram a ter **altura fixa pequena** — 20px no desktop, 17px no celular; mesma leitura de cor/números, muito menos espaço vertical.
- **Correção B (recolhível):** todo o mosaico agora fica dentro de um `<details>` — ao fechar, sobra apenas uma linha de resumo ("N dia(s) com registro · maior dia: …"). A preferência é salva no aparelho (`foco_mapa_aberto_v1`, aberto por padrão) e vale para as próximas visitas.
- Arquivos alterados: `public/js/foco/main.js`, `public/foco.css`, `public/sw.js` (cache **v160**), `PROGRESSO.md`, `CHANGELOG.md`, `MAPA.md`, `README.md`.
- Service Worker **v160** (mesmos 185 assets pré-cacheados; cache invalidado pelo bump).

### V132 · Projeto Foco — Marco D: Rituais e memória (14/12/2026)

- **Fase 12 · Check-in noturno:** bloco opcional com dois controles (Energia e Clareza, 1..5) + nota curta; pode ser pulado ou apagado sem cobrança nenhuma. Motor puro `public/js/foco/checkin.js` com store de rede injetável. Persistência aprovada pelo dono (**opção B**): gravado na configuração geral via `/api/config` — sincroniza entre aparelhos e entra nos exportes/backup. Servidor: novo validador `limpaCheckins` em `src/configuracao.js`; rota PUT preserva os check-ins quando ausentes.
- **Fase 13 · Revisão semanal:** checklist de três etapas (Revisar → Ajustar → Registrar semana), pausável a qualquer momento — cada texto é salvo em rascunho local imediato (`foco_revisao_rascunho_v1`) e o ponteiro de etapa persiste; fechar o app no meio não perde progresso. Conclusão grava na config geral (sync/backup) e aposenta o rascunho; histórico em `<details>`. Bloqueio honesto para conclusão vazia. Servidor: `limpaRevisoesSemanais`.
- **Fase 14 · Arquivo e exportação:** bloco "Memória dos últimos 12 meses" — mosaico mensal com os mesmos totais das áreas, mês mais ativo destacado, marcos pessoais reunidos (recordes anuais, primeiros registros, totais do ano) e botão "Baixar memória (.md)" que exporta exatamente as tabelas/marcos da tela. Exportação completa segue na página Dados (link explícito). Sem dados: nada inventado.
- Testes novos: `test/foco-checkin.test.mjs`, `test/foco-revisao.test.mjs`, `test/foco-arquivo.test.mjs` — verdes; suíte geral verde exceto as 2 falhas conhecidas causadas pelo Node antigo do ambiente (`ordem-core`, `v123`). Sintaxe OK em 200 arquivos.
- Arquivos alterados: `src/configuracao.js`, `src/rotas/tempo.js`, `public/js/foco/checkin.js` (novo), `public/js/foco/revisao.js` (novo), `public/js/foco/arquivo.js` (novo), `public/js/foco/main.js`, `public/foco.css`, `public/sw.js` (cache **v159**, 185 assets pré-cacheados), `test/foco-checkin.test.mjs` (novo), `test/foco-revisao.test.mjs` (novo), `test/foco-arquivo.test.mjs` (novo), `PROGRESSO.md`, `CHANGELOG.md`, `README.md`, `MAPA.md`.
- Service Worker **v159** (185 assets pré-cacheados).

### V131 · Projeto Foco — Marco C: Ritmo (14/12/2026)

- **Fase 9 · Sequências com folga:** regra aprovada pelo dono (**opção A**) — até 1 dia livre a cada 7 dias não quebra a corrente (mesma proporção nas semanas do Pedal). Novo motor puro `public/js/foco/cadencia.js` integrado ao `analise.js`: vale para a sequência ATUAL e para os RECORDES (varridos em um ano). Gentilezas documentadas: faltas antes da primeira atividade nunca penalizam; após uma quebra, a retomada recomeça limpa. Rodapé unificado como "recorde do ano".
- **Fase 10 · Mapa do Ano:** mosaico diário do ano civil com filtro por área (Tempo/Leitura/Estudo/Tarefas/Pedal) — novo módulo puro `public/js/foco/mapa.js`; faixas de intensidade relativas ao próprio ano (quartis), números dentro das células, navegação completa por teclado (setas/Home/End/Enter/Esc) e leitura em texto. Cabe no celular, trata bissexto e **nunca depende só de cor**.
- **Fase 11 · Faixa típica:** banda de referência por sinal (média ± desvio-padrão amostral das últimas 8 semanas fechadas, usando os mapas do Pulso) contra a semana corrente parcial; posição "na faixa/acima/abaixo" com % vs média. Regra anti-invenção: sem ≥4 semanas com registro, declara "ainda não há base" em vez de desenhar. Export novo `somaSinal` em `pulso.js`.
- Testes novos: `test/foco-cadencia.test.mjs`, `test/foco-mapa.test.mjs`, `test/foco-tipica.test.mjs` — todos verdes; suíte geral verde exceto as 2 falhas conhecidas causadas pelo Node antigo do ambiente de teste (`ordem-core`, `v123`).
- Arquivos alterados: `public/js/foco/cadencia.js` (novo), `public/js/foco/mapa.js` (novo), `public/js/foco/tipica.js` (novo), `public/js/foco/analise.js`, `public/js/foco/pulso.js`, `public/js/foco/main.js`, `public/foco.css`, `public/sw.js` (assets + cache **v158**), `test/foco-cadencia.test.mjs` (novo), `test/foco-mapa.test.mjs` (novo), `test/foco-tipica.test.mjs` (novo), `PROGRESSO.md`, `CHANGELOG.md`, `README.md`, `MAPA.md`.
- Service Worker **v158** (182 assets pré-cacheados).

### V130 · Projeto Foco — Marco B: Console do dia (14/12/2026)

- **Fase 5 · Faixa do Dia:** a página abre com uma faixa de presença hora a hora (**07h às 22h**, 15 horas-alvo), calculada pela medição local do aparelho (`lib/uso.js`, que agora também conta ações por hora) — saudação temporal, data e porcentagem. “100%” = **presença no dia** (decisão do dono), sem telemetria externa. Testes em `test/foco-faixa.test.mjs` e novo caso em `test/uso-local.test.mjs`.
- **Fase 6 · Trilha de Hoje (fila única):** novo `public/js/foco/trilha.js` monta a fila Tarefas → Rotinas → Revisões → Leitura, ordenada pela urgência do calendário, com deduplicação entre itens comuns e recorrentes. O painel antigo foi removido **sem perder informação**: os livros parados passaram a integrar a própria fila; título único "Para resolver agora".
- **Fase 7 · Ações na trilha:** concluir/adiar (tarefas e rotinas) e revisar/adiar (revisões) direto na fila, pelas rotas reais das áreas, com guarda contra duplo toque, desfazer via aviso e animação curta respeitando `prefers-reduced-motion`; confirmação dos dados roda em segundo plano. Escopo aprovado pelo dono: adiar vale para tarefas + revisões de estudo (+1 dia no prazo). Novo módulo `public/js/foco/acoes.js` + testes `test/foco-acoes.test.mjs`.
- **Fase 8 · Carregamento e offline:** esqueleto de carregamento na primeira abertura, **"último retrato válido"** salvo a cada atualização bem-sucedida e restaurado instantaneamente sem conexão (com banner discreto e aviso acessível); sessão expirada avisada durante ações da trilha.
- Testes novos: `foco-faixa`, `foco-trilha`, `foco-acoes` (todos verdes) + caso horário em `uso-local`. Suíte completa neste ambiente: verde exceto as 2 falhas pré-existentes causadas pelo Node 18 da sessão (`ordem-core`, `v123`).
- Arquivos alterados: `public/js/lib/uso.js`, `public/js/foco/faixa.js` (novo), `public/js/foco/trilha.js` (novo), `public/js/foco/acoes.js` (novo), `public/js/foco/analise.js`, `public/js/foco/main.js`, `public/foco.css`, `public/sw.js` (assets + cache **v157**), `test/foco-faixa.test.mjs` (novo), `test/foco-trilha.test.mjs` (novo), `test/foco-acoes.test.mjs` (novo), `test/uso-local.test.mjs`, `PROGRESSO.md`, `CHANGELOG.md`, `README.md`.
- Service Worker **v157** (179 assets pré-cacheados).

### V129 · Projeto Foco — Marco A: base do Pulso (14/12/2026)

- **Fase 0 — Mapa do código:** criados `MAPA.md` (de onde vem cada dado, como se conclui/adiar um item e o que reusar) e `PROGRESSO.md` (registro fase a fase), conforme o plano dos marcos.
- **Fase 1 — Medição local de uso:** novo `public/js/lib/uso.js` grava no aparelho (localStorage, sem telemetria externa) a primeira/última ação e a contagem por dia; calcula dias ativos (**primeira ação até as 22h**) e minutos até a primeira ação. Hooks instalados em `lib/api.js` e `lib/fila-sync.js`, contando toda gravação bem-sucedida — inclusive as que completam pela fila offline. Testes em `test/uso-local.test.mjs` (fronteira das 22h, virada de ano, persistência, poda automática).
- **Fase 2 — Títulos e hierarquia:** painéis do Foco reordenados por utilidade (pulso → resumo → próximos passos → pendências → metas → tendência → detalhes) e títulos humanizados ("Para resolver agora", "Cada área, em números"). Nenhuma informação foi removida.
- **Fases 3–4 — Pulso:** novo motor `public/js/foco/pulso.js` (funções puras: série de 14 dias fechados, total semanal, variação % contra a semana anterior e metas derivadas do sistema existente); 4 cartões exibidos na página (Foco, Páginas, Tarefas, Pedal) com valor grande, sparkline de 14 dias, delta e meta. Cada gráfico ganha `role="img"` + `<title>`/`<desc>` acessíveis (`graficos-mini.js` estendido de forma retrocompatível). Testes em `test/foco-pulso.test.mjs` (dia sem registro, semana anterior zerada, virada de mês/ano, metas derivadas, dados corrompidos).
- **Decisões documentadas** (revisáveis pelo usuário): janelas semanais móveis [hoje-7 .. hoje-1] para o Pulso (sem depender do dia da semana); metas derivadas — páginas = meta diária ×7, tarefas = regra dos 70% do Impulso, pedal = meta semanal própria, foco = sem alvo absoluto (o painel nunca teve).
- Testes novos: `test/uso-local.test.mjs` e `test/foco-pulso.test.mjs`; suíte completa verde em 14/16 neste ambiente — as 2 falhas remanescentes (`ordem-core`, `v123`) são limitações do Node 18 usado nesta sessão (exigem Node 20+/22+), já reconhecidas no README para o `ordem-core`.
- Arquivos alterados: `public/js/lib/uso.js` (novo), `public/js/lib/api.js`, `public/js/lib/fila-sync.js`, `public/js/lib/graficos-mini.js`, `public/js/foco/pulso.js` (novo), `public/js/foco/main.js`, `public/foco.css`, `test/uso-local.test.mjs` (novo), `test/foco-pulso.test.mjs` (novo), `MAPA.md` (novo), `PROGRESSO.md` (novo), `README.md`, `CHANGELOG.md`, `public/sw.js`.
- Service Worker **v156**.

### V128 · Placar diário sincronizado pelo Notion (14/12/2026)

- **Placar na nuvem:** o placar diário (`impulso_dias`, base da meta dos 70%) agora é salvo numa linha especial **"__placar__"** na própria base de Tarefas do Notion — sem criar base nova nem variável de ambiente nova. Ao carregar, o aparelho busca o placar da nuvem e **funde** com o local (máximos de feitas/totais, união das tarefas "extra", início mais antigo); toda mudança local volta a ser enviada (com *debounce*). A linha fica fora das listas de tarefas.
- Novas rotas no Worker: `GET` e `POST /api/tarefas/placar` (novo `src/placar.js`). Usa o `DB_TAREFAS` já configurado; para quem usa `DS_TAREFAS`, idem.
- **Sequência corrigida:** esquecer de abrir o app num dia (ou concluir tudo em outro aparelho) não derruba mais a corrente — dias passados **sem nenhum registro** contam como “dia livre” (não somam, não quebram). Dias registrados abaixo da meta seguem quebrando normalmente.
- **Painel Foco (correção):** tarefas do Meu dia já executadas hoje deixaram de contar como “itens pendentes” — era isso que fazia a mensagem continuar dizendo *“N itens ainda pendentes no Meu dia”* mesmo depois de várias conclusões. Agora vale a mesma definição da aba Hoje das Tarefas: `status ≠ Feito` **e** não executada hoje.
- Testes novos: `test/impulso.test.mjs` (fusão nuvem × aparelho, lacunas de dias sem registro) e `test/foco-analise.test.mjs` (pendências do Meu dia descontam o que foi feito no mesmo dia).
- Arquivos alterados: `public/js/lib/impulso.js`, `public/js/tarefas/abas/impulso.js`, `public/js/tarefas/placar-sync.js` (novo), `public/js/tarefas/sync.js`, `public/js/foco/analise.js`, `src/placar.js` (novo), `src/configuracao.js`, `src/rotas/tarefas.js`, `test/impulso.test.mjs`, `test/foco-analise.test.mjs`, `public/sw.js`.
- Service Worker **v155**.

### V127 · Sequência de tarefas com meta de 70% (14/12/2026)

- **Tarefas › sequência:** o dia só conta como concluído com **70% ou mais** das tarefas que **vencem hoje + atrasadas** (antes bastava 1). O arredondamento é para cima (23 tarefas → 17).
- Tarefas **adiantadas** ou **sem data** concluídas neste aparelho não entram na conta.
- **Painel:** em **Meu dia** e **Todas** mostra o mesmo placar (vencem hoje + atrasadas), a porcentagem e quantas faltam para a meta. As mensagens e a comemoração seguem a nova regra.
- **Dia sem nada vencendo nem atrasado:** não soma nem quebra a sequência.
- **Histórico preservado:** os dias anteriores a esta versão continuam valendo pela regra antiga; o recorde é mantido.
- O placar de cada dia fica **guardado neste aparelho** (`impulso_dias`). Um dia em que o app não for aberto neste aparelho não conta.
- A **sequência doméstica** da página Casa não mudou.
- Arquivos alterados: `public/js/lib/impulso.js`, `public/js/tarefas/abas/impulso.js`, `public/js/tarefas/acoes.js`, `public/js/tarefas/main.js`, `public/sw.js`, `test/impulso.test.mjs`, `CHANGELOG.md`.
- Service Worker **v154**.

### V126 · 3 sugestões do usuário e progressão de metas (14/12/2026)

Aplicadas as sugestões exportadas do app (**Tarefas › Sugestões**, pacote de 14/12) e ajustes pedidos em seguida:

- **Pedal:** ao abrir, aparecia “Mostrando dados salvos neste aparelho. (cardPeriodos is not defined)” e a tela ficava “conectando” sem fim. A aba **Hoje** usava `cardPeriodos()` sem importá-la (`public/js/pedal/abas/hoje.js`).
- **Tempo › Ajustes › Metas:** na **semana livre** o indicador do topo do cartão não acompanhava o que era digitado. O ouvinte de digitação em `main.js` extraía o índice da categoria com `slice(1)`, o que dava `NaN` para os campos `sl0…` (só `m0…` funcionava); agora o índice vem de `id.replace(/^\D+/, "")`, também no ouvinte de `change`. O modo **semana livre** passa a depender do bloco aberto (não do valor digitado, que fica vazio ao editar) e o valor digitado é espelhado no estado. O botão **“Usar como alvo”** também grava no estado e atualiza o indicador e a prévia na hora. Corrigido o **“min” duplicado** nos textos (“4h00 min”, “2 min min”).
- **Tempo › Ajustes › Metas:** as categorias (inclusive Estudo) agora **começam fechadas**; as que o usuário abriu continuam abertas quando a tela é redesenhada (`data-i` nos `<details>`).
- **Tempo › Ajustes › Metas › Progressão:** o plano antes terminava na média e começava abaixo dela (ex.: média de 4h → fase 1 de 2h25), e “Usar como alvo” aplicava o valor mais alto de uma vez. Agora a **base é a média das últimas 4 semanas** e o plano tem **4 etapas**: a primeira já é **base +10%** (não manutenção) e cada semana soma mais ~10%. Na **Tela** é o inverso: a primeira etapa é **base −10%** e o teto desce ~10% por semana. O botão aplica **uma etapa por toque** (“Começar a progressão…”, “Avançar para a etapa N de 4…”, “Manter etapa final”), com a etapa da vez sublinhada e a próxima citada na mensagem. A Tela continua salvando direto na configuração; Estudo, Leitura e Atividade física aplicam nos campos do formato escolhido (semana livre, N× por semana ou todo dia), e a etapa semanal é dividida pelas vezes ou por 7.
- **Tempo › Ajustes › Metas › Recalcular:** novo botão **“Recalcular com a média atual”** (aparece depois da primeira etapa aplicada) que descarta o plano guardado e o refaz pela média de hoje, informando a nova base e a etapa 1; a meta em vigor só muda ao aplicar a etapa. O plano fica **guardado neste aparelho** (`tempo_plano`, com versão; planos de versões anteriores são descartados).
- **Tarefas › Meu dia:** novo botão **“＋ Adicionar as que vencem hoje (N)”**, que coloca no Meu dia, uma a uma, todas as tarefas em aberto com vencimento hoje que ainda não estão lá (não inclui atrasadas nem as já feitas hoje). Some quando não há nenhuma.
- Arquivos alterados: `public/js/pedal/abas/hoje.js`, `public/js/tempo/ajustes.js`, `public/js/tempo/main.js`, `public/js/tarefas/abas/dia.js`, `public/sw.js`.
- Service Worker **v153**.

### V125 · 2 sugestões do usuário (13/12/2026)

- **Tempo › Histórico:** na comparação (semana × semana, mês × mês) cada linha agora diz **Atual** ou **Antes**. No celular o valor (ex.: “100% 1/1 vezes”) ficava solto acima da barra e dava para ler o valor de um período como se fosse do outro; agora o rótulo e o valor ficam na mesma linha e a barra logo abaixo. Categoria sem meta no período mostra **“sem meta”** em vez de um traço solto.
- **Tempo › Ajustes › Metas:** os cartões Estudo, Leitura, Atividade física e Tela passam a ocupar **uma coluna só** (antes ficavam em duas colunas desencontradas, com um cartão aberto ao lado de outros fechados).
- **Tempo › Histórico › Metas batidas (semana livre):** categoria em **semana livre** aparecia como “—” na semana em andamento e como “0/1 vezes” nas fechadas, sem reconhecer o que foi feito. Agora mostra **minutos feitos/alvo** (ex.: 120/180 min) com barra, o progresso **da semana em andamento** (“em andamento”) e “meta batida” quando o total fecha o alvo. Em períodos longos mostra “N/M semanas”. (`taxaLivre` devolve `feito`/`alvo`; nova `progressoLivre` em `metas.js`.)
- **Tempo › Histórico › Metas batidas:** na semana livre, a % (inclusive a de “Antes”) passa a ser **minutos feitos ÷ alvo** (antes era 0% ou 100% conforme fechasse o alvo, e a semana com progresso aparecia 0%). A variação em **p.p.** agora aparece também com a semana **em andamento** (progresso até agora × período anterior), com a marca “em andamento” ao lado.
- **Tempo › Análises › Consistência e Lacunas (semana livre):** categoria em semana livre era tratada como “folga” nessas duas seções (a meta diária dela é 0) e saía vazia. Agora **Consistência** mostra minutos da semana × alvo, semanas com o alvo, média/mediana/desvio/CV semanais e o progresso da semana em andamento; **Lacunas** mostra uma tira por semana (cheia = alvo batido) e as **pausas na sequência** em semanas. O bloco **Recordes** também passa a rotular a consistência e a maior sequência em semanas.
- **Tempo › Análises › Recordes:** o bloco **📖 Páginas** (Leitura) ganhou **Melhor dia**, **Melhor semana** (em páginas) e **Maior sequência** (dias seguidos com a meta de páginas batida; hoje ainda não bateu não quebra), iguais às demais categorias.
- **Foco › Estudo em minutos:** o card inicial passa a mostrar os **minutos estudados hoje** (antes, o nº de sessões) e a **Meta da semana** usa os minutos da **semana corrente (seg → hoje)**. Antes só contava dias fechados (até ontem), então quem estudou hoje via 0, e só olhava as sessões da página Estudo. Agora, por dia, vale o **maior** entre as sessões do Estudo e o que foi lançado como “Estudo” no Tempo (evita contar em dobro a integração e não perde o que foi registrado só no Tempo). Os resumos do dia/semana também falam em minutos.
- **Tempo › Histórico › cartões do topo:** os dois cartões usavam a mesma conta (% da média por dia + diferença dos totais), o que dava, por exemplo, “▲ +27%” ao lado de “−15h56”. Agora **Total produtivo** compara os **totais** (% e diferença do total, com a nota “13 × 30 dias” quando os períodos têm tamanhos diferentes) e **Média/dia** compara as **médias** (% e diferença por dia). Nas barras por categoria, quando os períodos têm tamanhos diferentes, a diferença também passa a ser por dia (“+19 min/dia”).
- Service Worker **v145**.

### V124 · Ver as tarefas sem tipo (13/12/2026)

- **Tarefas › Todas:** o painel de tarefas sem tipo ganhou **“Ver quais são”**, que filtra a aba só para elas (com ou sem data), permitindo editar uma a uma. O tipo escolhido para o lote é mantido ao filtrar.
- Removido o texto “null” que aparecia em Todas e Manutenção quando um bloco não tinha o que mostrar.
- Service Worker **v144**.

### V123 · Correções da revisão da V122 (13/12/2026)

- **Tempo / Ajustes:** “Salvar metas” não zera mais as metas **“N× por semana”** (a opção escolhida não era lida por um erro no HTML; o problema é anterior à V122).
- **Estudo → Tempo:** o checkbox da integração mostra o estado correto; as sessões **somam no registro “Estudo” do dia**; apagar (ou desfazer) a sessão ajusta o Tempo; falhas geram aviso. Sessões gravadas com a V122 não são descontadas automaticamente.
- **Estudo:** duas sessões iguais no mesmo dia são gravadas as duas (antes a segunda era descartada como reenvio).
- **Leitura:** a prévia do término considera tudo o que já foi lido, como o cartão do livro.
- **Pedal / Metas:** o percentual do ritmo é calculado sobre o esperado até hoje, acima ou abaixo.
- **Tela:** o limite aplicado também fica guardado no aparelho.
- Service Worker **v143**.

### V122 · As 6 sugestões do usuário (13/12/2026)

- **Tarefas:** a classificação em lote das tarefas sem tipo agora aparece **direto na aba Todas** (mesmo painel da Manutenção — aplica o tipo escolhido em todas de uma vez).
- **Estudo → Tempo:** integração ativada — cada sessão de estudo gravada passa a criar também um registro **“Estudo”** na página Tempo (aparece no Foco e nos totais). Pode ser desligada em Estudo › Metas › “Integração com o Tempo”.
- **Tempo / Tela:** o botão **“Usar como limite”** agora **salva o limite sugerido direto na configuração** (não depende mais de clicar em “Salvar metas”) e já reflete no resumo da categoria.
- **Leitura:** o formulário de meta do livro mostra a **prévia ao vivo do término previsto** conforme você digita as páginas/dia.
- **Pedal / Metas:** mês e ano ganharam o veredito de ritmo (**% acima ou abaixo do ideal até aqui**); a própria aba Metas agora traz o **resumo da meta semanal exclusiva** (coerência entre as páginas).
- Service Worker **v142**.

### V121 · Correções da revisão da V120 (13/12/2026)

- **Tempo:** a aba inicial agora é definida antes de a página ser montada (antes a barra podia marcar uma aba e o conteúdo ser de outra); links `#dia=` abrem em Hoje.
- **Leitura:** incluídos o campo de páginas/dia e a data prevista, que faltavam na tela; dá para apagar o ritmo.
- **Pedal:** remover a meta semanal não apaga mais as de mês e ano; sugestão pelas 4 semanas fechadas; ritmo necessário × seu ritmo; dias restantes do ano corrigidos; meta anual até 60.000 km.
- **Estudo:** as Análises inteiras (e o CSV) respeitam a área, com chips também nessa aba.
- **Tarefas:** contagem, filtro e lote de “Sem tipo” usam o mesmo conjunto.
- **Tela:** média só dos dias registrados; o teto sugerido nunca sobe.
- **Foco:** minutos da semana voltam a somar 7 dias fechados.
- Service Worker **v141**.

### V120 · As 11 sugestões do usuário: áreas no Estudo, novas metas e correções (13/12/2026)

Aplicadas em lote as sugestões exportadas do app (**Tarefas › Sugestões**, pacote de 13/12):

- **(r2) Correções do pacote:** import com caminho errado que **derrubava a página Estudo** (`public/js/estudo/abas/metas.js`, `../lib/formato.js` → `../../lib/formato.js`) e o bloco **“Sugestão das últimas 4 semanas” da Tela**, que só era montado para as categorias produtivas e por isso não aparecia em Ajustes (`public/js/tempo/ajustes.js`). Também foi blindada a montagem da aba **Metas do Pedal** (erro isolado deixa mensagem amigável em vez de travar a tela).

- **Estudo por área (inglês e mestrado separados do estudo geral):** chips **Todas · Geral · Inglês · Mestrado** no topo da página. Cada assunto ganhou área derivada da matéria (ex.: Idioma → Inglês; Anteprojeto/Cursos/Editais/Provas → Mestrado; o resto → Geral). A aba **Estudar** ganhou o painel “Por área” (hoje × últimos 7 dias) e as **Análises** respeitam o filtro escolhido (persistido em `estudo_area` e na URL via `?area=`). Novo campo de estado `S.areaSel` + helpers `areaDoAssunto`/`filtraPorArea` em `public/js/estudo/dados.js`.
- **Tempo › aba Metas é a principal:** a barra começa em **Metas** e entrar direto na página (`/tempo`, sem hash) já abre nela — antes caía em “Hoje”. Ordem das abas ajustada (`config.js`) e padrão de estado vira `"metas"` (`estado.js`, ainda memorizando a última aba usada).
- **Tarefas sem tipo:** a aba **Manutenção** agora avisa quantas estão sem tipo (no resumo e no chip **“Sem tipo (N)”**), filtra só elas, e oferece o painel **“Classificar N tarefa(s)”**: escolha um tipo e aplique a todas de uma vez (envios em lotes de 3, atualizando na hora).
- **Prints das sugestões visualizáveis:** clicar numa miniatura de print no cartão de sugestão abre o **visualizador leve** (`<dialog>`): imagem grande, navegação ‹ › quando há vários prints, fecha com ✕, Esc ou clique fora. Antes era só link cru para o arquivo.
- **Layout da meta semanal (Pedal):** checkbox “Meta exclusiva em km” alinhado verticalmente com o rótulo (nova regra global `.chk-linha`) e o botão **“Usar sugestão”** ganhou caixa destacada com fundo e espaçamento maior — não fica mais colado no “Salvar meta exclusiva”.
- **Metas estilo leitura no Pedal:** nova aba **Metas** (entre Análises e o resto) com os cartões **Meta do mês** e **Meta do ano** iguais aos da Leitura (realizado × meta, ritmo necessário × seu ritmo, projeção e “faltam X”), além do editor com sugestão pelas últimas 4 semanas fechadas. Suporte em `limpaPedal`/`POST /api/pedal/meta` para **`mesKm` e `anoKm`**.
- **Foco corrigido (0 sessões de estudo):** dois problemas — a contagem das “últimas 7 sessões” excluía o dia corrente (quem estudou só hoje mostrava 0) e a página carregava dados potencialmente velhos: agora inclui hoje e pede **`?fresco=1`** na primeira carga e no botão Atualizar.
- **Saldo da semana sem corte:** no Tempo › Hoje, as etiquetas (“Abaixo da meta · faltam 1h44 · recupera ≈ …”) quebram linha dentro do cartão em telas estreitas em vez de estourarem para fora da tela.
- **Tela com sugestão de limite:** Ajustes › Tela ganhou o bloco **“Sugestão das últimas 4 semanas”**, que propõe um teto **decrescente** (média registrada −10%, degraus de 5 min) com o botão **“Usar como limite”** (função `aplicarLimiteTela`, ação `telaLimit`).
- **Livro com páginas/dia:** a meta por livro agora tem o campo **“Ritmo desejado (páginas/dia)”**; com ele, o cartão do livro passa a mostrar a **data prevista de término** (≈ X dias) recalculada sozinha conforme você registra leitura. Guardado em `livros[id].paginasDia` (validado até 1000).
- **Concluir todas as sugestões:** botão **“✔ Concluir todas”** na barra de ferramentas das Sugestões (com confirmação), marcando todas as ativas como concluídas de uma vez.
- Docs: README atualizado (novas abas de Estudo/Pedal). Service Worker atualizado para **v140** (lista de pré-cache regenerada, inclui `/js/pedal/abas/metas.js` e `/js/estudo/abas/metas.js`). Testes seguem passando (12/13 no Node 18 deste ambiente; `ordem-core.test.mjs` exige Node ≥ 20).

### V119 · Ritmo, dívidas e projeções: motivação em todas as áreas (13/12/2026)

- **Tempo › Saldo da semana:** cada categoria mostra quanto precisa recuperar por dia para fechar a meta semanal — as diárias ganham "faltam X · recupera ≈ Y/dia" e as semanas livres ("distribuição livre") passam a dizer "recupera ≈ Y/dia até domingo". É o mesmo estilo de conta que a Leitura já usava.
- **Estudo › Plano:** cada prazo com meta de tempo agora tem a linha "no ritmo atual (~N min/dia): chega a ~X% até o prazo", projetando pela média registrada desde a primeira sessão daquele assunto.
- **Pedal:** novo bloco "No mês e no ano" (aba Hoje e Análises) — km acumulados do mês com meta mensal proporcional e barra, km do ano, e projeções: fechamento do mês pelo ritmo atual e fechamento do ano pela média dos últimos 30 dias.
- **Tarefas e Casa › aba Hoje:** nova faixa "💳 Dívida a zerar" — as pendências vencidas viram uma pilha visível, com incentivo a derrubar a primeira mais rápido e versão verde "dívida zerada" quando nada está vencido. A Casa ganhou também a "🧹 Sequência doméstica", com aviso de risco até a meia-noite.
- **Foco:** faixa única no topo "⚡ Pior do dia" mostrando o maior aperto entre todas as áreas (substitui o antigo "Comece por aqui", que ficava no meio da página).
- Service Worker atualizado para **v139** (inclui o novo módulo `lib/faixa-divida.js`).

### V118 · Prints nas sugestões, sugestão de meta de leitura e correções (13/12/2026)

- **Sugestões com imagens:** cada sugestão aceita até 4 prints (botão "📷 Anexar imagem" ao criar e "📷 Imagem" em cada sugestão). O app reduz a foto no aparelho (JPEG, lado maior de 1600 px) e o Worker a grava como bloco de imagem na página de configuração do Notion (`/api/sugestao/imagem`: GET, PUT, DELETE). Não precisa de nenhuma variável nova; a integração precisa poder editar a página `__config__` (já pode, pois grava a configuração).
- **Exportação com imagens:** novo botão "⬇ Exportar com imagens (.zip)": gera `sugestoes.md` + pasta `imagens/`, e o `.md` já aponta para cada print. O `.md` simples e "Copiar texto" continuam só texto e avisam quantas imagens ficaram de fora.
- **Prioridade das sugestões** agora é guardada no servidor (antes o Worker descartava o campo ao gravar).
- **Leitura › Metas:** novo bloco "Sugestão de meta" com base nas últimas 4 semanas (média diária +10%, mês e ano pela mesma conta), com botão que só preenche os campos — você confere e salva.
- **Foco:** a faixa de sincronização ficava em "Conectando…" para sempre porque a página não informava o resultado das cargas; agora informa (Tudo salvo, Sem conexão, etc.).
- **Tempo › Análises:** o mapa de calor de 20 semanas marcava tudo como "Folga" para categorias em **semana livre**; agora pinta pelos minutos do dia (e o Total faz o mesmo quando todas as categorias são semanais).
- **Tempo › Análises:** o gráfico de 14 dias também entende a semana livre: o estado do dia vem do total de minutos da semana contra a meta (em dia / em andamento / atrasada), em vez de "Folga".
- Alterado: `src/configuracao.js`, `src/rotas/tempo.js`, `public/js/tarefas/abas/sugestoes.js`, `public/tarefas.css`, `public/js/leitura/abas/metas.js`, `public/js/foco/main.js`, `public/js/tempo/abas/analises.js`, `public/js/tempo/metas.js`, `test/sugestoes-imagens.test.mjs` (novo); Service Worker **v138**.

### V117 · Reversão: versão web volta à coluna compacta centralizada (13/12/2026)

O breakpoint `@media (min-width:900px)` aplicava `main{max-width:none}`, liberando a expansão lateral nas telas grandes — comportamento que você pediu para desfazer. O layout agora mantém a coluna compacta centralizada (máx. ~672 px) em QUALQUER tamanho de tela, como antigamente; nas telas grandes sobra apenas um respiro lateral levemente maior.
- Alterado: `public/comum.css` (remoção de 1 declaração); Service Worker **v137**.

### V116 · Mesma correção em Tarefas e Pedal (13/12/2026)

Varredura completa da classe `.numeros` (grade fixa de 4 colunas) revelou mais dois pontos onde ela era usada
como wrapper comum de cartão — comprimindo blocos complexos e deixando coluna vazia:

- `tarefas/abas/impulso.js`: painel de impulso de Todas/Meu dia deixa de usar `.numeros` (era o print enviado — conteúdo
  espremido em 3 colunas estreitas com sobra à direita; péssimo no celular).
- `pedal/semana-progresso.js`: card de progresso semanal idem (mesmo padrão latente — corrigido preventivamente).
- Usos legítimos preservados (grades de 4 KPIs em Manutenção e Leitura/Metas permanecem como estão).
- Service Worker atualizado para **v136**.

### V115 · Correção: cartões “espremidos” na aba Hoje / Tempo (13/12/2026)

Causa raiz encontrada (com base no print enviado): o bloco **Impulso** da aba Hoje usava a classe `.numeros`
— uma grade fixa de 4 colunas criada para painéis de KPIs. Com apenas 1–2 blocos internos, todo o conteúdo
ficava comprimido em ~1/4 da largura (e os números viravam blocos empilhados por causa de `.numeros b`).

- `impulso.js`: bloco deixa de usar `.numeros`, passando a ocupar a largura inteira do cartão.
- Resultado: textos fluem normalmente; números ficam inline na frase; sem área vazia gigante à direita.
- Uso único no projeto: nenhum outro componente dependia dessa combinação.
- Service Worker atualizado para **v135**.

### V114 · Sugestões dos usuários: formatos aplicados na hora + Pomodoro no celular (13/12/2026)

Correções vindas das sugestões enviadas no site:

- **Formato aplicado na hora (Tempo › Ajustes)**: ao escolher o ritmo (diário, N× por semana ou semana livre), o estado passa a refletir a escolha imediatamente — antes só valia depois de salvar. Agora **“Usar como meta” aplica sempre no formato visível**, sem precisar salvar antes. O botão diz o destino (“Usar como meta diária”, “Usar como meta (3× por semana)…”, “Usar como alvo da semana (livre)”) e a mensagem de confirmação também.
- **Pomodoro no celular**: o rótulo do Modo Pomodoro agora quebra linha internamente e respeita a largura da tela — ao ativar, o texto de estado (fase/min/blocos) não vaza mais para fora.
- **Clareza das sequências (aba Hoje)**: unidades por extenso conforme o caso (“1 dia”, “5 dias”) e título explicando a regra (dias seguidos batendo a meta).
- Service Worker atualizado para **v134**.

### V113 · Horas nos Ajustes + sugestão explicada (12/12/2026)

Dois pedidos para a aba Ajustes (Tempo):

- **Horas nos campos de tempo**: “Quantos minutos por vez” e o alvo da semana livre aceitam agora formatos como `1h20`, `1h`, `3h` ou `1:20` (normalizados para minutos ao sair do campo; prévia mostra a conversão, ex.: “1h20” = 80 min). O valor salvo continua sendo minutos — nenhuma estrutura muda. Hints novos sob cada campo.
- **Sugestão transparente**: além do resumo das últimas 4 semanas (total registrado, dias ativos, faixa de datas), o bloco passa a dizer o que aconteceria (“No ritmo atual: ≈ X min/semana”) e traz um **plano de progressão opcional** quando a meta sugerida ≥ 60 min/semana — 4 degraus semanais começando ~40% abaixo até a meta cheia. Para metas leves, a nota orienta começar direto pelo valor cheio.
- Nota técnica: um teste de lógica capturou um erro sutil meu na expressão de parsing (`min?` sem grupo virava exigência literal de “mi”) — corrigido para `(?:min)?`. Suíte geral intacta.
- Service Worker atualizado para **v133**.

### V112 · Pomodoro corrigido + Foco mais acionável (12/12/2026)

Dois pedidos recebidos depois da V111.

- **Interruptor do Pomodoro (Tempo)**: a regra global `.pg-tempo input { width: 100% }` estava vencendo as medidas próprias do switch — por isso ele aparecia "esticado/desconfigurado". Correção específica (`#pomo-box .pomo-sw`, sem `!important`); os campos “Foco/Pausa” também retomam largura compacta.
- **Foco diz mais o que fazer**: os *Próximos passos* (cartão e diagnóstico baixável) agora trazem ações concretas com rota — citam o livro real em leitura ("Retome …: X páginas hoje já recolocam você na média"), o primeiro item vencido das tarefas, a rotina fora do trilho, os km restantes para a meta de pedal e números próprios de cada área — cada linha com link “Abrir ›” direto à página certa. Formato aceito retrocompatível (strings simples continuam funcionando).
- **Teste novo** cobre o formato das ações (texto + rota) na suíte da Foco. Suíte geral intacta; sintaxe/imports OK.

### V111 · Hotfix Tempo: cartão sumido e “Conectando…” infinito (12/12/2026)

Regressão trazida pela entrega das sugestões (V109/V110): faltavam os imports de `porDia`, `soma`, `addDias` e `hojeStr` no `ajustes.js`. Ao montar as metas da aba Ajustes, o cálculo da sugestão das últimas 4 semanas lançava `ReferenceError` e abortava a inicialização da página — o cartão das metas não montava e a tela ficava presa em “Conectando…”.

- **Corrigido**: restores os dois imports (`./dados.js` e `./datas.js`).
- **Prevenção**: novo *smoke test* de execução (roda o `montarAjustes()` real num Node com DOM mínimo) — as checagens anteriores validavam sintaxe e pares import/export, mas não executavam o código de UI. Esse caso escapou exatamente por aí.
- Service Worker atualizado para **v131**.

### V110 · Redução contínua (lote E) (12/12/2026)

Sequência pedida após a V109: cortar mais código sem perder nenhuma função. Comportamento de tela idêntico.

- **Privatizações (~50)**: símbolos que só serviam ao próprio arquivo perderam a palavra-chave `export` (menos superfície pública, menos acoplamento). Verificação independente: nenhum tinha referência externa. Único recuo registrado: `COOKIE` (`src/auth.js`) continua exportado porque divide a mesma declaração com `SESSAO_SEG`, `JANELA_MS` e `MAX_FALHAS`, usados pelo worker.
- **Navegação por teclado unificada (Estudo/Pedal/Leitura)**: o bloco repetido “← → Home End” das abas agora mora em um helper único, `lib/abas-teclado.js` (roving tabindex compartilhado). Fim de três cópias quase iguais.
- Removido o re-export sem uso `frasesAnalise` (Pedal).
- Varredura de duplicações: **zero** blocos ≥7 linhas duplicados entre quaisquer arquivos da pasta pública.
- Service Worker atualizado para **v130**; suíte de testes intacta (a única falha segue sendo a limitação conhecida do Node 18 no `ordem-core`).

### V109 · Sugestões recebidas (12/12/2026)

Atende às sugestões **#1 e #2** exportadas nesta data, mais o lote interno de simplificação iniciado na rodada anterior. Tudo ainda compatível com Node 18 nos testes.

- **Metas sugeridas pelas últimas 4 semanas (aba Ajustes)**: cada categoria produtiva mostra a média real do período — “≈ X min/semana (~Y min/dia) em N de 28 dias” — com o botão **Usar como meta**, que preenche o valor certo para o ritmo atual (por dia, N× por semana ou semana livre), arredondado a múltiplos de 5 min. Sem histórico suficiente, aparece apenas o aviso para registrar alguns dias. Vale ao tocar em Salvar (e sincroniza na nuvem).
- **Layout do Tempo no celular**: os formulários da aba Hoje (cronômetro/registrar) abandonam as duas colunas fixas e empilham em telas pequenas — igual ao restante do site. Fim dos campos apertados no cronômetro.
- **Código morto removido**: saem `public/js/estudo/desfazer.js` (cópia do `lib/desfazer.js`, sem nenhum importador) e `public/js/tempo/ls.js` (substituído pelo `lib/ls.js`); lista de pré-cache regenerada (Service Worker **v129**).
- **Deduplicação interna**: prévia do primeiro vencimento (`previsaoPrimeiroVenc()`), salvar edição (`salvarEdicaoTarefa()`) e chips de cômodo (`chipsMarca()` + `listaPorVirgula()`) agora moram em um único lugar — Casa e Tarefas usam os mesmos helpers, com comportamento de tela idêntico.

### V108 · Simplificação de código (12/12/2026)

Item **8** das sugestões recebidas (Lote D): reduzir duplicações sem perder nenhuma função. Mudanças puramente internas — comportamento de tela idêntico.

- **Download unificado**: os sete blocos duplicados de “gerar CSV/arquivo e baixar” (Estudo, Leitura, Tempo, Pedal, Dados, Lembretes, Tarefas/Sugestões) passaram a usar o helper único `baixarArquivo()` do `lib/exportar.js`, com os mesmos nomes de arquivo, BOM UTF-8 e limpeza de URL. O escape de célula CSV também ganhou uma versão compartilhada (`csvEsc`), substituindo três cópias quase iguais.
- **Área de anúncios (leitores de tela)**: as quatro versões parecidas de live-region (Dados, Estudo, Foco, Pedal) viraram um módulo único, `lib/aviso.js` (`anunciar`/`anunciarAcao`), eliminando ~60 linhas de boilerplate repetido.
- Service Worker atualizado para **v123**; suítes de teste intactas (9/10 — segue apenas a limitação conhecida do Node 18 no `ordem-core`).

### V107 · Semana livre nas metas do Tempo + Modo Calmo (12/12/2026)

Itens **5** e **3** das sugestões recebidas (Lote C). Tudo opt-in — quem não tocar, não sente mudança.

- **Semana livre (nova meta semanal flexível)**: no editor de metas do Tempo, cada categoria produtiva ganha um terceiro ritmo — **“Semana livre”** — com um total de minutos na semana distribuído como quiser, sem exigência por dia e sem risco de quebrar sequência diária. Reflete em toda parte: prévia “= X min/semana — distribuição livre”, aba Hoje (linha própria com alvo/faltando), abas Metas e Comparação (selo “semana livre”), taxas/recordes semanais e página Foco (meta de Atividade física espelhada corretamente). Salva e sincroniza via `configuracao.json` (campo `semanas`).
- **Modo Calmo**: opção única em “Ajuda e aparência” que reduz estímulos — paleta neutralizada, cartões sem sombra chamativa, zero animações/transições e celebração discreta (sem vibração, texto literal) quando a meta de estudo é batida. Combina com os recursos já existentes (modo Essencial e Ocultar contagens seguem independentes).
- **Testes novos**: suíte `test/tempo-flex.test.mjs` cobre helpers (`ehLivre`, `minLivre`), saldo proporcional da semana, série semanal livre, taxa e o payload enviado ao servidor.
- Service Worker atualizado para **v122**; validações e salvaguardas dos fluxos anteriores preservadas.

### V106 · Sugestões recebidas — lote A (correções) + lote B (documentação) (12/12/2026)

Esta entrega cobre os itens **1, 2, 4, 6 e 7** do lote enviado em 12/12/2026 (itens 3 e 5 ficam para a próxima rodada; o item 8 é contínuo).

- **1 · Compartilhamento sem erro cru**: qualquer recusa do navegador (“permissão negada”, sem suporte real, cancelamentos externos) cai na rota garantida — **Dados** baixa o `.md` sozinho; **Foco** copia/baixa o diagnóstico; **gráficos do Tempo** baixam o `.zip`. A mensagem técnica bruta nunca aparece.
- **2 · JSON completo acessível**: novo botão **“⬇ JSON completo”** no resultado da exportação (mesmo conteúdo do `dados-completos.json` interno ao pacote) e texto do card de restauração atualizado explicando o caminho.
- **4 · Meta diária de estudo (−15/+15) corrigida**: o ajuste é aplicado na hora, redesenha a tela imediatamente e ignora cliques empilhados durante a gravação — fim do travamento em 45 min.
- **7 · Modo Pomodoro**: interruptor próprio (switch) com estado ligado bem marcado; foco/pausa alinhados no mesmo bloco.
- **6 · Documentação reorganizada**: este histórico ganha o `CHANGELOG.md` (registro completo, mais recente primeiro); o `README.md` fica enxuto (visão geral, páginas, arquitetura, qualidade, comandos e novidades curtas). Os blocos antigos (v73–v79) foram movidos intactos para o “Bloco legado”.
- Service Worker atualizado para **v121**. Sem mudanças no servidor (`src/`).

### V105 · Página Foco mais útil (12/12/2026)

Melhorias na página principal de análise (**itens 1 a 12**), cliente apenas — sem rotas novas no Worker:

- **Central de pendências unificada**: lista os itens reais que esperam ação (tarefas vencidas/vencendo hoje, revisões atrasadas, rotinas fora do prazo e livros parados há 14+ dias), cada um com link direto para a página certa.
- **Comparação semana × semana anterior em todas as áreas**: deltas (+X%) também para Leitura, Estudo e Tarefas, antes exclusivos de Tempo e Pedal.
- **Card “Metas desta semana”**: uma linha por meta vigente (Leitura em pág/dia, Estudo em min/semana espelhado do Tempo, Pedal em km ou referência, Rotinas em dia), com alvo explícito e barra de progresso.
- **“Comece por aqui”**: recomendação nº 1 do dia escolhida por peso (revisões > tarefas vencidas > rotinas > pedal abaixo de meia meta > leitura < 50% da meta > tempo baixo).
- **Tendência das últimas 8 semanas fechadas**: mini gráficos semanais de Tempo, Leitura, Estudo e Pedal (não conta a semana corrente).
- **Sequências enriquecidas**: recorde recente (~90 dias / 26 semanas) e quando foi a última ocorrência de cada hábito.
- **Diagnóstico para IA**: “Copiar”, “Baixar (.md)” e “Compartilhar” geram um texto enxuto com resumo, prioridades, números, pendências e série semanal.
- **Retentativa seletiva**: botão “Retentar só o que falhou” refaz apenas as fontes que falharam; carga parcial não apaga o que já veio; sessão expirada interrompe educadamente.
- **Feedback vivo**: região `aria-live` anuncia atualizações/falhas e o rodapé mostra o carimbo “atualizado às HH:MM · dados até DD/MM”.
- **Memória do painel**: a seção “Números e sequências” lembra aberta/fechada entre visitas.
- **Item 12 — remoção definitiva** do módulo órfão `public/js/foco/conselho.js` (o Conselho havia saído da interface na rodada V100; o arquivo ainda ficava no repositório).
- Service Worker atualizado para **v120** (pré-cache da nova versão).

### V104 · Página Dados mais útil (12/12/2026)

Melhorias na exportação/restauração de dados (**itens 1 a 11**; tudo cliente, sem rotas novas no Worker):

- **Pedal entra na restauração**: saídas de bike voltam pelo `dados-completos.json` ou pelo CSV `pedal_saidas`, com dedupe por data+km+duração. O texto de topo da página passa a citar o Pedal.
- **BOM UTF-8 nos CSVs** do pacote `.zip`: abrem certinho no Excel/Sheets/LibreOffice (com acentos preservados). O próprio importador tolera o BOM ao ler.
- **Escopo desta exportação** no LEIAME: contagens e intervalos de datas por área ("Tempo: N lançamentos de … até …"), inclusive recorte pedido.
- **Progresso por etapa** no Preparar: "Buscando Tempo/Leitura… → Estudo… → Montando…" e conclusão anunciada na área ao vivo.
- **Áreas e período persistentes** (`localStorage` + hash na URL): recarregar mantém tudo e dá para compartilhar o recorte exato (`#areas=tempo-pedal&periodo=90`).
- **Parada antecipada em cascata**: sessão expirada ou 5 erros seguidos interrompem a importação educadamente (mantém o que já criou e avisa onde parou).
- **Relatório copiável** da importação (parte consolidada + detalhes).
- **Arrastar-e-soltar** o arquivo no card de importação.
- **Pedal marcado por padrão** nas opções de exportação (antes ficava desmarcado).
- **Testes ampliados**: +2 casos em `dados-montar` (escopo e BOM) e suíte nova `test/dados-importar.test.mjs` (análise, dedupe interna, BOM, linhas inválidas).
- Service Worker atualizado para **v119**.

### V103 · Pedal: meta exclusiva melhorada (12/12/2026)

Complemento da rodada do Pedal (item 11 das sugestões):

- **Sugestão de alvo exclusivo**: média das últimas 4 semanas fechadas, arredondada para múltiplos de 5 km (mínimo 5), com botão “Usar sugestão”.
- **Ajuste rápido ±5 km** no campo da meta exclusiva, sem perder o foco nem salvar sozinho.
- **Explicação mais clara dos dois modos**: seguir a referência do Tempo (minutos ou frequência semanal) x meta fixa em km só para o pedal — texto reescrito no card.
- Service Worker atualizado para **v118**. Sem mudanças de servidor nesta rodada.

### V102 · Página Pedal mais útil (12/12/2026)

Melhorias na página Pedal (**itens 1 a 9 e 12**; o item 10 ficou fora por escolha — o item 11 virou o **V103**):

- **Área ao vivo + anúncios**: saídas salvas/editadas/apagadas, recordes, metas e erros de formulário agora são anunciados para leitores de tela (`anunciar`/`anunciarAcao` no `estado.js`).
- **Desfazer exclusão**: apagar uma saída mostra aviso com “Desfazer” por ~20 s e reconstrói o registro via API.
- **URL compartilhável + janela persistente**: `#hoje` / `#analises?janela=90`; filtro de janela lembrado neste aparelho (nas outras páginas o mesmo padrão já existe).
- **Teclado nas abas**: ← → Home End navegam entre Hoje e Análises.
- **Celebração da semana**: faixa comemorativa quando a meta semanal é batida (uma vez por semana ISO) + vibração única.
- **CSV do recorte das Análises**: exporta data, km, min, velocidade média, FC, cadência, elevação, bicicleta, esforço e notas, com linha de totais.
- **Busca/filtro nas últimas saídas** (aba Hoje): filtra bicicleta/notas/data/percepção, com contagem de resultados e lista ampliada para até 50 registros.
- **Mapa de calor de constância**: últimos 13 semanas × dias da semana, cor por quilômetros (dias futuros marcados como “ainda não chegou”).
- **Marcos pessoais**: maior saída, melhor velocidade média (mínimo de 10 km), sequência atual de semanas acima da meta e primeira saída registrada. Ao registrar uma nova saída que supera um recorde, o anúncio avisa na hora.
- **Infra (item 12)**: o componente desfazer/toast virou biblioteca compartilhada em `/js/lib/desfazer.js`, usada também pelo Estudo; Service Worker atualizado para **v117**.

Códigos-fonte: `public/js/pedal/*.js|*abss*.js`, `public/pedal.css`, `public/sw.js`. Sem mudanças de servidor nesta rodada.

### V101 · Página Estudo mais útil (12/12/2026)

Melhorias aplicadas na página Estudo (itens 1 a 14 das sugestões), seguindo os padrões já usados em Casa/Tarefas/Tempo/Leitura:

- **Acessibilidade**: área ao vivo (`aria-live`) com anúncios de sessão registrada, próxima revisão agendada, item ±1, assuntos salvos, exclusões desfeitas etc.
- **Desfazer** nas ações destrutivas: apagar sessão de estudo, descartar cronômetro, apagar assunto e apagar autoavaliação do barema (toast com botão por ~20 s).
- **Continuidade**: filtros de status (Assuntos), janela das Análises e tipo do cronômetro persistem no aparelho e aparecem na URL compartilhável (`#assuntos?filtro=…`, `#analises?janela=…`).
- **Teclado**: navegar entre as abas com ← → Home End.
- **Busca nos Assuntos** por título/matéria.
- **Análises**: botões “Abrir” (destaca o cartão na aba Assuntos) e exportação CSV do recorte (com linha de totais).
- **Feedback pós-registro**: pill “próxima revisão em…” e banner comemorativo quando cruza a meta diária (+ vibração única no dia); ajuste rápido da meta ±15 min (config sincronizada).
- **Plano**: calendário com revisões em vermelho e prazos em azul + aviso de vencidas.
- **Simulado**: modo tela cheia com contador grande que registra como tipo “Simulado”.
- **Roteiro do mestrado configurável**: datas das fases editáveis pela interface (salvas na configuração sincronizada).
- **Duplicar assunto** para manter histórico separado por fase/versão.

### V100 · Hotfix: páginas mortas e painel vivo (12/12/2026)
- **Tarefas** corrigida: havia um parêntese a mais no cartão de Gargalos das Análises (`].filter(Boolean))));`) — erro de sintaxe derrubava o módulo inteiro e a página não carregava. Revisão completa com balanceamento automático.
- **Leitura**: bloco da Retrospectiva do mês reescrito (declarações duplicadas `iniAnt`/`fimAnt` removidas e fechamento normalizado); aba Análises voltou a compilar.
- **Foco** ficou resistente: timeout de 9 s por fonte (`AbortController`), botão Atualizar mostrando "Atualizando…" durante a carga, revalidação ao voltar para a aba/a cada 60 s enquanto aberto e proteção contra cargas sobrepostas. O "carregando preso" vinha de requisição lenta sem limite + tela que só atualizava uma vez.

### V99 · Página Leitura mais útil (12/12/2026)

- **Desfazer exclusão** de registro de leitura (fica neste aparelho por alguns segundos e sobrevive à recarga).
- **Ações anunciadas para leitores de tela**: registrar leitura, mudar status, salvar metas e nota avisam o resultado sem depender da visão.
- **Página lembra onde parou** (filtro de status na aba Livros e janela das Análises ficam salvos) e agora tem **links compartilháveis** (`#livros?status=Lendo`, `#analises?janela=90`).
- **Teclado nas abas** com ← → Home End.
- **Prévia do registro** funciona em todas as abas, não só em Metas.
- **Exportação CSV** do recorte atual nas Análises.
- **Ações rápidas nos cards**: *Retomar* e *Ver na estante* direto das listas das Análises.
- **Nota do livro editável** (0–10) na aba Livros.
- **Lista de registros paginada** ("Mostrar mais").
- **Retrospectiva do mês** nas Análises (páginas, dias ativos, média, tempo estimado, comparação com o mês anterior).
- **Celebração leve ao bater a meta diária** (uma vez por dia, com vibração curta quando disponível).

### V98 · Tarefas — itens restantes + fechamento da Casa (12/12/2026)

**Tarefas:**
- **Listas longas sob controle**: "Sem data", "Próximas (> 7 dias)" e "Concluídas antes" agora mostram os 8 primeiros itens com botão *Ver todos (n)* / *Mostrar menos* — nada de rolagem gigante no celular.
- **Ações rápidas nos gargalos**: cada item das duas listas de maiores dores nas Análises ganhou o botão *Concluir* direto ali (com anúncio e desfazer disponíveis depois).
- **Aviso de sugestão parecida**: ao adicionar uma sugestão semelhante a outra ativa, a página avisa ("parece-se com…") sem bloquear o cadastro.

**Casa (refino):**
- **Ordenação por cômodo** na aba Todas — nova opção no seletor existente ("Cômodo"), junto de urgência/vence/prioridade/nome/última conclusão.

### V97 · Página Tempo mais útil (12/12/2026)

- **Desfazer exclusão**: apagou um registro por engano? o botão *Desfazer exclusão* aparece logo após o aviso (~25 s, neste aparelho).
- **Página lembra onde você parou**: filtro de categoria dos últimos registros e seleção do mapa de calor ficam salvos no aparelho.
- **CSV do período**: botão "Baixar período (CSV)" no Histórico exporta os registros da semana/mês abertos (Excel pt-BR, separador ";").
- **Previsão de fechamento das metas**: além da projeção, os painéis de mês/ano dizem por volta de que dia a meta fecha no ritmo atual.
- **Lacunas acionáveis**: cada lacuna agora oferece "Abrir este dia no formulário" (leva para Hoje com a data preenchida).
- **Nota do dia** em "Hoje": diário rápido salvo apenas neste aparelho (não sobe para o Notion).
- **Cronômetro**: vibra ao terminar a contagem regressiva e ganhou **Modo Pomodoro** (foco/pausa ajustáveis, alterna sozinho, salva cada bloco concluído e avisa na troca).
- **Teclado nas abas**: ← → Home End entre Hoje/Histórico/Metas/Análises/Ajustes.
- **Link compartilhável do dia**: cada quadrado do mapa de calor tem "Copiar link do dia" (`#dia=AAAA-MM-DD`) e abrir esse link prepara o formulário naquele dia.

### V96 · Página Tarefas mais útil (12/12/2026)

- **Ações anunciadas para leitores de tela**: concluir, desfazer, pular, adicionar ao Meu dia, editar, excluir e criar agora são comunicadas com discrição ("Concluída: Trocar a lâmpada — volta segunda").
- **Desfazer à prova de recarga**: o desfazer de uma conclusão dura além de atualizar a página (guarda os últimos 20 itens neste aparelho).
- **"Volta dd/mm" nas recorrentes**: ao concluir uma tarefa que se repete, o próprio cartão mostra quando ela volta a vencer. O botão *Pular* ganhou aviso explicativo no título.
- **Página lembra onde você parou**: filtros das abas Manutenção e Análises e a busca continuam como deixados neste aparelho; a URL passa a carregar a visão (`#manut?tipo=X&sit=Y`, `#analises?escopo=E`) para compartilhar.
- **Contadores nas abas**: Todas, Manutenção e Meu dia exibem quantas pendências cada um guarda.
- **Nova tarefa com prévia**: enquanto monta a regra, aparece abaixo do formulário quando cai o primeiro vencimento ("Começa qui, 18/12 · repete semanalmente").
- **Análises com planejamento da semana**: novo painel "Próximos 7 dias por dia da semana", contando inclusive as execuções futuras das tarefas repetidas.
- **Sugestões**: botão "Limpar concluídas" (com confirmação), mantendo as ativas intactas.
- **Teclado nas abas**: ← → Home End navegam entre elas pelo padrão roving tabindex.

### V95.1 · Correção urgente — página Casa travando no carregamento (12/12/2026)

- **Boot blindado**: os contadores das abas e a prévia do formulário de nova tarefa agora rodam protegidos — se qualquer peça nova falhar em algum aparelho, a página desenha mesmo assim (sem travar em "carregando").
- Contagem tolerante: tarefas sem cômodo ou com dados fora do formato esperado deixam de derrubar o desenho da tela.
- `sw.js` para **v110**, que força os aparelhos a baixarem os arquivos atualizados na próxima abertura.

### V95 · Página Casa mais útil (12/12/2026)

- **Agenda da semana em colunas de dia**: a lista "Próximos 7 dias" agora agrupa as tarefas sob o dia da semana ("ter, 16/12"), que é justamente o que faltava para bater o olho com as novas regras "toda quinta", "segunda e quinta" etc. As "Concluídas hoje" passam a recolher quando passam de seis.
- **"Volta dd/mm" nas recorrentes**: ao concluir uma tarefa que repete, o próprio cartão mostra quando ela volta — antes ficava mudo até a próxima data chegar. O botão *Pular* também ganhou um aviso de que pula o vencimento sem registrar como feita.
- **Nova tarefa doméstica com prévia**: enquanto você monta a regra (dias da semana ou ciclo), aparece abaixo do formulário quando a primeira cobrança vai cair ("Começa qui, 18/12 · repetição conforme os dias marcados").
- **As abas mostram contadores** (pendentes do dia, cômodos ativos, pendências gerais) e a página passa a lembrar onde você parou: filtros, busca e ordenação ficam salvos neste aparelho, e a URL vira um link compartilhável (`#todas?comodo=Cozinha&sit=Pendentes`). Na aba "Todas" há ainda um seletor de ordenação (urgência, vence antes, prioridade, nome, última conclusão) e um botão de limpar filtros.
- **Desfazer à prova de recarga**: o desfazer de uma conclusão dura além de atualizar a página (guarda os últimos 20 itens neste aparelho).
- **Acessibilidade**: conclusões, desfazer, pular e edições agora são anunciadas a leitores de tela ("Concluída: Lavar o banheiro — volta segunda"), inclusive os avisos de erro.
- **Cômodos com retrospecto**: o cabeçalho de cada cômodo soma quantas foram concluídas nos últimos 7 dias, além das pendências atuais.

### V94 · Sugestões aplicadas (12/12/2026)

- **Toques rápidos de +tempo voltam a somar**: cada toque em +15/+30/+60 passou a levar um identificador próprio. Antes, dois toques iguais seguidos recebiam a mesma chave de idempotência e o segundo era descartado como repetição — o total parava de subir mesmo com o aviso de "+60 min" na tela. Reenvios automáticos de uma MESMA operação continuam deduplicados (nada duplica quando a rede falha).
- **Unificação de repetidos de verdade**: enquanto houvesse mais de um grupo para juntar, a rotina reenviava o mesmo pedido vazio e só a primeira rodada executava de fato; agora cada rodada tem identificação própria e processa seu lote.
- **"Ocultar contagens" completo**: passa a esconder também o bloco "Maior sequência" do Tempo (que deixava o título sozinho) e as sequências atuais do Foco.
- **"Produtivo médio por dia" no celular**: as duas barras da seção Tela adotaram o desenho das médias por dia da semana, que se comportam bem em telas pequenas. No Histórico, a variação semanal agora compara médias por dia (uma semana atual parcial não aparece mais como queda).

### V93 · Sugestões aplicadas (11/12/2026)

- **Foco só com dias fechados**: as métricas da aba Foco (Tempo, Leitura, Estudo e Pedal) passaram a usar janelas que vão até **ontem**. Abrir a página pela manhã — com o dia de hoje ainda vazio — deixava de contar nas sequências, nas médias e nos “dias ativos”; agora o vazio de hoje não distorce nada disso. O que já foi feito hoje continua visível à parte nos resumos do dia/semana.
- **Livros lidos na lista suspensa** (Leitura → + Registrar leitura): o seletor passa a trazer todos os livros da estante, com os já lidos no fim. Ao tentar registrar em um livro marcado como “Lido”, o app indica como retomá-lo (mudar o status para “Lendo” na aba Livros) em vez de recusar silenciosamente.
- **Tempo e Leitura sincronizados**: o campo “Livro” do cronômetro nunca recebia opções (ficava sempre “Sem vincular”) — agora ele é preenchido com a mesma lista do formulário e preserva a escolha entre redesenhos. E quando um registro de Leitura sai do Tempo com um livro identificado, cria-se também a **sessão de leitura** na base da Leitura (com o status do livro ajustado automaticamente), mantendo páginas e progresso coerentes entre as duas páginas; qualquer falha no vínculo aparece como aviso claro na tela.

### V92 · Correção da contagem de tarefas concluídas (Foco)

- O cartão **Tarefas e Casa** continuava subnotificando: completou **13** tarefas mas mostrava **3**.
  Motivo: há **duas formas de recorrência** — por intervalo de dias (`Ciclo`) e por dias da semana
  (`Repetição`), e a contagem diária considerava apenas a segunda. Rotinas e manutenções por ciclo
  voltam ao status “A fazer” ao serem concluídas, então não entravam. Corrigido: qualquer tarefa
  recorrente com execução registrada hoje conta como concluída (mesma definição da aba Hoje de Tarefas).
### V91 · Correção nas métricas de Tarefas (Foco)

- O cartão **Tarefas e Casa** mostrava zeros mesmo com tarefas concluídas: as contagens de
  vencidas/rotinas usavam um campo (`pend`) que a base nunca devolveu desde sempre, e rotinas
  executadas não eram somadas às “concluídas do dia”. Corrigido: pendência passa a ser derivada
  do status (`!= Feito`) e uma rotina cumprida hoje conta como concluída.
- Sem rotinas cadastradas, o texto deixa de exibir “0/0” e mostra apenas as vencidas.
### V90 · Sugestões aplicadas (08/12/2026)

- **Foco ficou mais visual**: painel de métricas no topo (“termômetro” das cinco páginas, cada uma com sua cor e barra de progresso quando há meta), mini gráfico de barras dos **últimos 7 dias de tempo produtivo**, sequências atuais agora em cartões destacáveis com número grande. Os números vêm do motor de análise (`visuais` no retorno de `analisar()`).

### V89 · Sugestões aplicadas (08/12/2026)

- **Atenção de estudo especificada**: “Sem sessões nos últimos 7 dias” virou “Sem sessões **de estudo** …”, deixando claro de qual página se trata.

### V88 · Sugestões aplicadas (08/12/2026)

- **Pedal**: o **tipo de pedal saiu do app** (formulário, lista e análises; o campo continua aceito só como legado na API) e o gráfico “Distribuição por tipo” foi removido. A meta semanal continua espelhada de Tempo › Atividade física — **corrigida a leitura** que mostrava “nenhuma meta ativa” (o endpoint devolve `{ config: … }`).
- **Manutenção**: tarefa que vence **hoje** conta como **pendente** (não mais “em dia”); criar recorrente **sem data** deixa a tarefa **sem vencimento** até a primeira conclusão (se houver última conclusão, o vencimento segue o ciclo).
- **Aparência**: o **tema claro/escuro** voltou a ser aplicado pelos botões do painel “Ajuda e aparência” (bug de persistência) — o alto contraste já funcionava e segue igual.
- **Tarefas › Sugestões**: agora dá para **editar** o texto de cada sugestão (salva direto na configuração).
- **Foco**: novos cards **“Resumo do dia”**, **“Resumo da semana”** e **“Sequências atuais”** (tempo produtivo, leitura, estudo e pedal). _(O Conselho foi removido depois.)_
- **Dados para IA**: períodos **“Última semana”** e **“Último dia”**; o **Pedal passou a entrar na exportação** (tabela `pedal_saidas` + meta em `configuracao.json`).
- **Notificações**: fluxo mais honesto e testável — “Ativar notificações” manda um aviso de teste na hora, “Testar notificação” tenta pelos dois caminhos (imediato e agendado) e o plano de horários é retomado ao voltar para o app.

### V87 · Corte lateral do seletor de livro (formulário “Registrar leitura”)

- **Seletor de livro** deixa de criar largura própria pelo título mais longo: pode encolher até caber na tela e, em celulares, ocupa a linha inteira — sem cortar o nome na borda direita.

### V86 · Reforço de largura (auditoria da Leitura)

- **Mídias**: imagem, SVG, vídeo e canvas não podem mais empurrar a página além da largura da tela (regra global de segurança).
- **Linhas de título da Leitura**: cabeçalhos internos passam a aceitar quebra de linha em telas muito estreitas, evitando colisão entre título e valores.

### V85 · Largura no celular (sem mais “zoom out”)

- **Abas das páginas**: a lista de botões (que agora inclui “Sugestões” na Tarefas) passa a rolar suavemente para o lado em telas estreitas, sem estourar a página.
- **Tabelas das análises (Tempo)**: ganharam contenção com rolagem interna (“Ver dados em tabela” continua acessível, mas não empurra mais a página além da tela).

### V84 · Correções pontuais (Pedal e topo no celular)

- **Pedal – aba Análises**: corrigido o bloco “Distribuição por tipo” (exibia o HTML puro como texto).
- **Pedal – aba Hoje**: removida a palavra “false” que aparecia no card “Esta semana” quando não há referência semanal definida.
- **Celular**: a barra superior de páginas (agora com 7 entradas) não derruba mais a largura da tela — passa a rolar suavemente por dentro em telas pequenas.

### V80–V83 · Pedal refinado + Sugestões

- **Pedal (v80)**: formulário reorganizado (grade responsiva com rótulos), duração aceita formatos como **1h30min** e a meta semanal passou a ser **espelhada da página Tempo** (categoria Atividade física, incluindo o modo “N vezes por semana”).
- **Pedal (v81)**: esforço percebido virou escala de **1 a 10**.
- **Pedal (v82)**: corrigida a aba Análises (ficava vazia por erro silencioso) e falhas de montagem agora aparecem em mensagem visível.
- **v83**: resumo do Pedal com unidade (“71,2 km nos últimos 7 dias”); nova **aba Sugestões** na página Tarefas (anote melhorias do site e exporte as ativas em Markdown para a IA); preserva os campos próprios (Pedal/Sugestões) também ao salvar metas em outras páginas.

## Bloco legado (v73–v79)

Blocos preservados exatamente como estavam no corpo antigo do README, apenas reposicionados aqui por ordem histórica.

## Novidades desta versão (v73)

- **Fila de reenvio automática**: gravações perdidas por rede ou servidor ficam guardadas no aparelho (IndexedDB em `public/js/lib/fila-sync.js`) e são tentadas sozinhas quando a conexão volta. Cada operação carrega uma chave de idempotência (`X-Idempotencia-Key`); o Worker memoriza a primeira resposta em `src/idempotencia.js` e nunca executa duas vezes a mesma alteração.
- **Lembretes e alarmes com o app fechado**: os horários passam a viver no Service Worker (timers persistentes, `showNotification` com `tag`, badge com nº de pendências e abertura no link certo). A ponte está em `public/js/lib/agenda.js`; o painel ganhou o botão "Testar notificação". No cronômetro, há WakeLock opcional (“manter a tela acesa”) enquanto a contagem corre. Limitação honesta: Android suspende o navegador; iOS impõe regras próprias — mantenha o `.ics` como rota alternativa para a agenda do celular.
- **Atualização visível de PWA**: o aviso “Nova versão disponível” aparece sozinho (evento `controllerchange` + checagens periódicas) e oferece recarregar. A lista de assets do SW passa a ser gerada no build (abaixo).
- **Abas acessíveis por teclado**: navegação com setas, Home e End (roving tabindex), `aria-controls` ligando aba ↔ painel e link “Pular para o conteúdo”.
- **CI mínimo** (GitHub Actions): roda `npm test`, `npm run check:js` e `npm run sw:check` nos pushes e PRs.
- **Ícones maskable dedicados** (`icon-maskable-192.png` / `icon-maskable-512.png`) no manifesto, para o fluxo de instalação no Android.

## Novidades desta versão (v74)

- **Importação/restauração dos próprios backups** (página Dados): aceita o `dados-completos.json` ou um CSV de uma tabela só; mostra a prévia do que será criado e pula tudo o que já existe — nada é alterado nem apagado. Tarefas concluídas voltam como concluídas (`status` opcional na API de criação). Módulo novo: `public/js/dados/importar.js`.
- **Build opcional** (esbuild): `npm run build` gera `dist/public` com um JavaScript minificado por página (+ sourcemaps), copia CSS/HTML/imagens e regenera a lista do Service Worker já na pasta de saída. Sem esbuild instalado, o aviso orienta. Para quem prefere “zero build”, tudo continua funcionando como antes.
- **Segurança reforçada**: cabeçalhos aplicados também nas respostas de API (nosniff, referrer, frame-ancestors/base-uri/form-action); `Permissions-Policy` bloqueando câmera/microfone/localização; HSTS quando a origem é https; rotação de `TOKEN_SECRET` documentada.
- **Observabilidade privacy-first**: `POST /api/eventos` (Workers Analytics Engine, quando configurado) e `GET /api/status`; contador de exceções do app sem IP e com limite por sessão. Sem binding, responde 204 e não persiste nada.
- **Aparência**: tema manual (Automático/Claro/Escuro) e Alto Contraste no painel “Ajuda e aparência” — escolhas ficam neste aparelho.

### V75 · UX fino (resumo semanal, primeiros passos, compartilhar)

- **Resumo semanal opcional**: notificação/badge uma vez por semana (domingo, ~20h30)
  aproveitando a agenda persistente do Service Worker; liga/desliga no painel 🔔 Lembretes,
  com botão de teste. O conteúdo é montado a partir dos dados já sincronizados na página Tempo
  (`public/js/lib/resumo-semanal.js`) — nenhuma consulta extra ao Notion.
- **Onboarding “Seu dia começa aqui”**: card discreto em todas as páginas com os primeiros
  passos das quatro áreas (`public/js/onboarding/checklist.js`); a primeira conclusão de cada
  área é registrada automaticamente e celebrada de forma discreta (toast suave). Fecha em
  “Não agora” quando quiser.
- **Compartilhar gráficos** (página Tempo → Análises): botão *Compartilhar* usa
  `navigator.share` com os PNGs; sem suporte, cai no download do `.zip` (mesma rota de sempre).
### V76–V78 · Ajustes finos

- **Filtros nos últimos registros** (Tempo → Hoje): chips por categoria agora funcionam de verdade (o container já existia no HTML).
- **Ordenação**: “Minha rotina” virou o modo padrão do Meu dia; “Tipo” e “Nome” saíram das barras de ordenação.
- **Modo computador (≥ 900 px)**: páginas ocupam toda a largura, com cartões em colunas contínuas (sem lacunas).

### V79 · Pedal e Foco

- **Nova página Pedal**: registro de saídas (distância, duração, FC, cadência, elevação, bicicleta, percepção e notas) com análise
  de desempenho (evolução semanal, tipos, percepção, recordes, consistência). Base própria no Notion (`DB_PEDAL`) e metas na configuração geral.
- **Nova página Foco**: diagnóstico unificado das cinco áreas — forças, atenções e foco para dia/semana/mês, usando apenas os dados sincronizados.
- Navegação superior atualizada com as duas entradas; Service Worker renovado (**v79**) com as novas páginas pré-cacheadas.
