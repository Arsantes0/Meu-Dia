# PROGRESSO — Projeto Foco (Plano de fases)

Formato por fase, conforme o plano do Marco A. Estado atual: **Marco D concluído (Fases 12–14 · Rituais e memória)**.

---

## Fase 0 · Mapa do código · concluída
- Feito: leitura completa da página Foco (`foco.html`, `js/foco/main.js`, `js/foco/analise.js`), bibliotecas compartilhadas relevantes (`graficos-mini.js`, `impulso.js`, `api.js`, `ls.js`, `datas.js`, `formato.js`, `estat.js`, `resumo.js`, `sessaoApp.js`, `indicadores.js`), `comum.css` (design system), `foco.css`, `manifest.json`, `sw.js` + gerador de assets, testes existentes e regras das rotas. Criado o arquivo `MAPA.md`.
- Arquivos alterados: `MAPA.md` (novo), `PROGRESSO.md` (novo). Nenhum código alterado (conforme a fase).
- Testes (comando e resultado): `node --test test/*.mjs` no Node 18.4 disponível nesta sessão → **12 de 14 passam**; falhas: `ordem-core.test.mjs` (usa `describe`/`it` do `node:test` — exige Node 22+, limitação já documentada no README) e `v123.test.mjs` (usa `globalThis.crypto` — exige Node 19+; com polyfill manual de webcrypto, 3 dos 4 subtestes passam e o último aponta mock incompleto de `document` — registrado abaixo como pendência de conferência).
- Não verificado: suíte completa em Node 22+ (runtime recomendado do projeto); comportamento visual no navegador.
- Falta: nada nesta fase.
- Decisões tomadas: o mapa usa os nomes reais de arquivos/funções do estado atual (v155); janelas "até ontem" do motor são mantidas como referência factual.
- Ideias para depois: converter a checagem do v123/testes num CI com Node moderno quando possível.

## Fase 1 · Medição local de uso · concluída
- Feito: novo módulo `public/js/lib/uso.js` (cálculos puros + armazenamento fail-safe): registra por dia a primeira/última ação e a contagem; calcula dias ativos (primeira ação até as 22h), minutos desde a meia-noite até a primeira ação, sequência atual e resumo de janela (mediana dos dias ativos). Hooks instalados: `lib/api.js` (toda gravação bem-sucedida) e `lib/fila-sync.js` (ação concluída pela fila offline). Sem telemetria externa e sem tela nova — os dados ficam só no aparelho (chave `uso_dias`, retenção ~120 dias). Novo teste `test/uso-local.test.mjs` cobre: dia sem registro, manhã, fronteira das 22h (inclusive), virada de mês/ano, persistência após recarga, chave por dia/poda automática, sequência com dia em aberto e resumo com mediana.
- Arquivos alterados: `public/js/lib/uso.js` (novo), `public/js/lib/api.js`, `public/js/lib/fila-sync.js`, `test/uso-local.test.mjs` (novo), `MAPA.md` e `PROGRESSO.md`.
- Testes (comando e resultado): `node --test test/uso-local.test.mjs` → 9/9 (igualmente verde sob TZ=UTC); suíte completa `node --test test/*.mjs` → 13 de 15 (2 falhas pré-existentes causadas pelo Node 18 do ambiente de teste — ordem-core precisa de Node 22+, v123 precisa de Node 19+); `node --experimental-vm-modules scripts/checar-sintaxe.mjs` → 180 arquivos OK.
- Não verificado: execução real no navegador (não há interface visível nesta fase; a instrumentação só se confirma por inspeção do localStorage no browser — não testado em dispositivo).
- Falta: nada.
- Decisões tomadas: "ação" = gravação bem-sucedida feita pelo app (mesma unidade usada pelas áreas); dia ativo = primeira ação até as 22h (fronteira inclusiva); tempo até primeira ação = minutos desde a meia-noite civil de São Paulo; instantes armazenados em ISO UTC; fuso fixo SP (sem horário de verão); retenção de 120 dias podada a cada escrita.
- Ideias para depois: alimentar o Pulso/Faixa do Dia (fases 3+) com esses números; ponderar abertura de página como evento se surgir necessidade.

## Fase 2 · Títulos e hierarquia · concluída
- Feito: reordenados os painéis da página Foco sem remover informação nem criar dados/gráficos: após o pulso (KPIs) entram o resumo em linguagem simples e as sequências em risco; depois vêm próximos passos, itens em aberto, metas, tendência semanal, pontos fortes/atenção, detalhes colapsáveis e o diagnóstico (no fim). Títulos ajustados: "Pendências unificadas" → "**Para resolver agora**"; "Números por área" → "**Cada área, em números**". Nenhum dado ou gráfico novo; todas as informações anteriores seguem presentes.
- Arquivos alterados: `public/js/foco/main.js` (reorder de `renderPainel()` + 2 títulos), além dos registros deste arquivo.
- Testes (comando e resultado): `node --test test/*.mjs` → 13 de 15 (as mesmas 2 falhas pré-existentes de runtime Node antigo); `node --experimental-vm-modules scripts/checar-sintaxe.mjs` → 180 arquivos OK.
- Não verificado: aparência real no navegador (sem captura visual nesta sessão); leitura em leitor de tela.
- Falta: nada.
- Decisões tomadas: mantidos no topo os avisos contextuais (falhas de fonte) e a faixa "pior do dia" antes dos KPIs; diagnóstico interno manteve o rótulo técnico próprio ("Números por área") por ser texto para IA; escolhas de redação alinhadas ao tom protetor do app.
- Ideias para depois: se surgirem widgets/faixa do dia (marcos B/C), revisar compactação do hero.

## Fase 3 · Cálculos do Pulso · concluída
- Feito: novo motor puro `public/js/foco/pulso.js` — `serieSinal()` (série de n dias fechados [hoje-n .. hoje-1]), `resumoSinal()` (totais das janelas [hoje-7..hoje-1] e [hoje-14..hoje-8] + variação %, null sem base), `metaSinal()` (metas derivadas documentadas) e `pulsoSinais()` (montagem dos 4 cartões na ordem canônica SINAIS). Sem interface nesta fase, conforme o plano.
- Arquivos alterados: `public/js/foco/pulso.js` (novo), `test/foco-pulso.test.mjs` (novo), além deste registro.
- Testes (comando e resultado): `node --test test/foco-pulso.test.mjs` → 6/6 subtestes; cobre dia sem registro, semana anterior zerada (delta null), virada de mês E ano (datas contínuas em jan/2026), metas derivadas e dados corrompidos. Suíte completa: 14/16 (2 falhas por Node antigo).
- Não verificado: uso real da série na tela (entregue na fase 4); visualização no navegador.
- Falta: nada.
- Decisões tomadas: janela semanal MÓVEL [hoje-7 .. hoje-1] em vez de seg–dom fechado — mantém coerência interna do pulso com "últimos 7 dias"; série sempre termina em ONTEM para não misturar o dia corrente parcial; foco definido como Tempo sem categoria "Tela" (mesma definição da engine atual).
- Ideias para depois: expor também os pontos dia-a-dia via API quando a Faixa do Dia for implementada.

## Fase 4 · Cartões do Pulso · concluída
- Feito: bloco "Pulso — semana contra semana" na página Foco (`pulsoBloco()` em main.js), inserido logo abaixo dos KPIs do hero; 4 cartões (Foco, Páginas, Tarefas, Pedal) usando o `kpiLinha` existente com valor grande em dígitos tabulares, sparkline de 14 dias, delta vs semana anterior ("+23% vs semana anterior" / "sem comparação ainda") e meta derivada (barra fina + rótulo). Sparklines agora aceitam título/descrição acessíveis (`graficos-mini.js` estendido retrocompatívelmente; cada gráfico tem `role="img"` + `<title>` + `<desc>`). CSS dedicado `.pulso-secao/.pulso-grid` seguindo o design system (claro/escuro automático via tokens, grid responsivo).
- Arquivos alterados: `public/js/foco/main.js`, `public/js/lib/graficos-mini.js`, `public/foco.css`, `public/sw.js` (assets + v156), `README.md`, `CHANGELOG.md`, `PROGRESSO.md`.
- Testes (comando e resultado): cálculos cobertos por `node --test test/foco-pulso.test.mjs` → verde; sintaxe geral `checar-sintaxe.mjs` → 182 arquivos OK; `gerar-sw-assets.mjs --check` → OK (176 assets).
- Não verificado: renderização visual real (não há navegador nesta sessão; validação feita por código/sintaxe e pelas funções puras). Conferir no site: aparência dos cartões, leitura do leitor de tela e comportamento em telas pequenas.
- Falta: nada.
- Decisões tomadas (revisáveis pelo usuário): metas derivadas do sistema existente — páginas = meta diária de leitura × 7 (config.leitura.dia, fallback config.pag); tarefas = regra dos 70% do Impulso (placarDoDia); pedal = meta semanal própria (km) — a espelhada segue no bloco "Metas desta semana"; foco = SEM alvo absoluto (mantém apenas o delta). Se preferir outros alvos/nomes, é ajuste pontual em `metaSinal()`.
- Ideias para depois: faixa típica (Fase 11) consumindo o mesmo `serieSinal`; comparar valores do pulso com a medição local da Fase 1.

## Fase 5 · Faixa do Dia · concluída
- Feito: novo módulo puro `public/js/foco/faixa.js` calcula a **presença no dia** — a linha enche hora a hora, na janela fixa de 07:00 às 22:00 (15 horas-alvo), a partir dos buckets horários locais de `lib/uso.js`. A fonte foi estendida para isso: cada ação agora também incrementa um contador por hora (`hr`) no registro diário, sem qualquer telemetria externa. Render em `faixaBloco()` (main.js): saudação temporal conforme a hora de SP, data amigável, porcentagem e a linha de segmentos; mensagem calibrada por nível (vazio/conhecendo/meio/quase/cheio). CSS próprio respeitando `prefers-reduced-motion`.
- Arquivos alterados: `public/js/lib/uso.js`, `test/uso-local.test.mjs` (caso novo), `public/js/foco/faixa.js` (novo), `public/js/foco/main.js`, `public/foco.css`, `test/foco-faixa.test.mjs` (novo), além deste registro.
- Testes: `node --test test/foco-faixa.test.mjs` → verde (dia vazio, parcial, cheio, níveis intermediários, entradas inválidas, saudação por hora, janela exposta); `test/uso-local.test.mjs` cobre os buckets horários e a leitura retrocompatível (entradas antigas, sem `hr`, devolvem vetor zerado sem quebrar); suíte completa verde exceto as 2 falhas pré-existentes do Node 18.
- Não verificado: aparência real no navegador (validação por código/sintaxe e funções puras).
- Falta: nada.
- Decisões tomadas (aprovadas pelo dono): “100%” = presença no dia (opção A) — a linha conta horas com registro dentro da janela, não tarefas nem tempo produtivo; uma hora é ativa quando há ao menos UMA ação nela; fora da janela as ações existem mas não contam para a faixa.
- Ideias para depois: ponderar marcar a hora corrente como “em curso” (diferenciação visual) numa próxima revisão da faixa.

## Fase 6 · Trilha de Hoje (somente leitura) · concluída
- Feito: novo módulo puro `public/js/foco/trilha.js` monta a **fila única** da página a partir das mesmas fontes do painel: Tarefas vencidas/de hoje (excluindo recorrentes), Rotinas atrasadas, Revisões aguardando e Livros parados. Regra de ordem documentada: grupos fixos [Tarefa → Rotina → Revisão → Leitura]; dentro deles pela urgência do calendário. Deduplicação garantida: recorrentes aparecem só em Rotinas; nenhum item duplicado entre grupos. As duas pendências que a Fase 3 deixava visíveis foram removidas sem perder informação — os livros parados migraram para a própria fila. Bloco renderizado substitui o antigo "Para resolver agora" e mantém o título humanizado ("Para resolver agora" agora é a trilha inteira, vazia ou cheia).
- Arquivos alterados: `public/js/foco/trilha.js` (novo), `public/js/foco/analise.js` (export `rotinaAtrasada`), `public/js/foco/main.js` (bloco + remoção do `pendenciasCard`), `test/foco-trilha.test.mjs` (novo), além deste registro.
- Testes: `node --test test/foco-trilha.test.mjs` → verde (ordem entre grupos, ordem interna, dedupe recorrentes × comuns, rotinas nunca executadas, revisões com vários formatos de nome, contagens e estado vazio, caso dos livros parados).
- Não verificado: aparência/leitura em telas pequenas no navegador.
- Falta: nada.
- Decisões tomadas: o grupo de leitura entra como último da fila exatamente para reproduzir o conteúdo do painel anterior (zero perda); itens herdam cor/href das áreas correspondentes.
- Ideias para depois: permitir reordenar manualmente a fila quando houver mais de um grupo aberto.

## Fase 7 · Ações Concluir/Adiar na trilha · concluída
- Feito: novo módulo `public/js/foco/acoes.js` (fábrica com dependências injetáveis) leva as ações para a fila: **Concluir** e **Adiar +1 dia** em tarefas/rotinas, **Revisar ✓** e **Adiar +1 dia** em revisões; itens de leitura seguem com link "Abrir ›". Toda gravação usa as rotas reais já existentes (`/api/tarefas/concluir|restaurar|editar`, `/api/estudo/assunto`) e passa pelos ganchos de sincronização do app. Dupla execução bloqueada por chave (`ocupado`); desfazer disponível via toast (conclusão restaura o estado anterior via `/restaurar`); animação curta de saída respeita reduced-motion. A página atualiza os dados em segundo plano logo após cada ação.
- Arquivos alterados: `public/js/foco/acoes.js` (novo), `public/js/foco/main.js` (ligação com API/toasts/retrato), `test/foco-acoes.test.mjs` (novo), `public/sw.js` (assets + v157), além deste registro.
- Testes: `node --test test/foco-acoes.test.mjs` → verde (7 cenários: conclusão otimista + confirmação + desfazer, erro de rede com rollback, adiar tarefa, rotina pular-amanhã com regra semanal, revisar nota boa, adiar revisão, guarda anti-duplo-toque); sintaxe geral OK; `sw:check` OK.
- Não verificado: toques reais no navegador/toque duplo físico; leitores de tela.
- Falta: nada.
- Decisões tomadas (aprovadas pelo dono): escopo do adiar = tarefas pontuais + revisões (o que muda são apenas os prazos: +1 dia), mantendo a unidade "tarefa concluída"/"revisão feita"; o "adiar" toca exclusivamente datas — nunca status; a confirmação final vem de reload suave (não bloqueante) para não travar a interface.
- Ideias para depois: celebrar quando a trilha esvaziar de vez (marco simbólico).

## Fase 8 · Carregamento e offline · concluída
- Feito: esqueleto de carregamento (puro CSS — na primeira abertura mostra um esboço do painel enquanto os dados chegam); **"último retrato válido"** gravado em localStorage a cada carga bem-sucedida (`foco_retrato_v1`: payload completo das 4 fontes); abertura off-line e queda de conexão restauram imediatamente o retrato com banner discreto ("Mostrando o último retrato") e aviso por leitor de tela; atualização continua rodando em segundo plano assim que a rede responde. Corrigido o cenário de sessão sem login/expirada durante ação da trilha (aviso apropriado).
- Arquivos alterados: `public/js/foco/main.js`, `public/foco.css`, `public/sw.js` (cache v157), além deste registro.
- Testes: suíte completa sem novas falhas; `checar-sintaxe` OK; `sw:check` OK (179 assets).
- Não verificado: comportamento real de cache/offline no dispositivo (requer navegador).
- Falta: nada.
- Decisões tomadas: retrato guardado apenas das fontes principais (tempo/estudo/tarefas/pedal), sobrescrito a cada sucesso; sem limite artificial além de uma chave; banner não fecha sozinho durante toda a sessão com retrato.
- Ideias para depois: mostrar "atualizado às HH:MM" também no modo online, se o dono quiser.

## Fase 9 · Sequências com folga · concluída
- Feito: regra aprovada pelo dono (**opção A** — até 1 dia livre a cada 7 dias; mesma proporção 1:7 nas semanas do Pedal) implementada como motor puro `public/js/foco/cadencia.js` (`corridaComFolga`, `corridaSemanalComFolga`) e integrada ao `analise.js`: **sequências atuais e recordes** passaram a usar corridas com folga. Duas garantias gentis: faltas anteriores à PRIMEIRA atividade não penalizam; depois de uma quebra a contagem recomeça limpa na próxima atividade (recuperação amigável). O card "Sequências atuais" ganhou texto explicando a folga e rótulos unificados ("recorde do ano").
- Arquivos alterados: `public/js/foco/cadencia.js` (novo), `public/js/foco/analise.js` (import + sequências via folga + rodapé dos recordes "do ano"), `public/js/foco/main.js` (texto do card), `test/foco-cadencia.test.mjs` (novo), além deste registro.
- Testes: `node --test test/foco-cadencia.test.mjs` → verde em 9 subtestes (dia cheio sem faltas; 1 falta tolerada mantendo corrente; 2ª falta na mesma janela encerra; faltas antes da 1ª corrida ignoradas; retomada pós-quebra; janelas deslizantes; pedal semanal com 1 semana livre a cada 7; horizonte de um ano; dados corrompidos). Suíte geral segue verde exceto as 2 falhas de Node antigo do ambiente.
- Não verificado: visual do card atualizado no navegador.
- Falta: nada.
- Decisões tomadas: janela ESCORREGANTE de 7 dias contada a partir de cada falta (não blocos fixos de calendário); folgas válidas apenas DENTRO de uma corrida viva; recorte dos recordes = varredura de um ano com a mesma regra.
- Ideias para depois: selos comemorativos só quando existirem regras consolidadas de celebração (evitar badge precoce).

## Fase 10 · Mapa do Ano · concluída
- Feito: mosaico diário do ANO CIVIL corrente com filtro por área (Tempo/Leitura/Estudo/Tarefas/Pedal) — novo módulo puro `public/js/foco/mapa.js`. Intensidade em 5 níveis (sem registro + 4 faixas relativas aos quartis DOS DIAS POSITIVOS do próprio ano); números legíveis dentro das células quando cabem; navegação por teclado completa (setas/Home/End/Enter/Espaço/Esc) com roving tabindex; leitura em texto do dia selecionado; legenda honesta. Trata ano bissexto (366 células validadas), cabe no celular (grid 7 colunas, gap menor <430px) e nunca depende só de cor: cada célula carrega data+valor+unidade em `title`/`aria-label` e há sempre o valor numérico e o readout textual.
- Arquivos alterados: `public/js/foco/mapa.js` (novo), `public/js/foco/main.js` (bloco + estado de área/dia selecionado + teclado), `public/foco.css` (bloco md-*), `test/foco-mapa.test.mjs` (novo), além deste registro.
- Testes: `node --test test/foco-mapa.test.mjs` → verde em 5 subtestes (diasDoAno 365/366 incl. 29/02; limiares por quartil; soma diária corretamente filtrando Tela; formatação pt-BR incluindo valores "k"; mosaico vazio honesto).
- Não verificado: renderização real, gestos de toque e desempenho no celular.
- Falta: nada.
- Decisões tomadas: paleta usando color-mix sobre `--area-cor` com fallback simples; seleção de área e dia duram a sessão (nada gravado em armazenamento); resumo mostra "maior dia" do ano como referência.
- Ideias para depois: comparar anos ou exportar imagem do mosaico, se o dono pedir.

## Fase 11 · Faixa típica · concluída
- Feito: bandas de referência POR SINAL — média ± 1 desvio-padrão amostral das últimas 8 SEMANAS FECHADAS (seg–dom), calculadas sobre os mesmos mapas diários do Pulso (export novo `somaSinal` em `pulso.js`). A semana CORRENTE (parcial, segunda→hoje) é comparada contra a faixa: posição "na faixa / acima / abaixo" + % vs média; bloqueio anti-invenção exige ≥4 semanas com ATIVIDADE, senão diz "ainda não há base suficiente" e NÃO desenha faixa. Bloco visual com trilhas (banda + ponto) e linhas em texto com valores absolutos; sinais bloqueados aparecem em versão reduzida.
- Arquivos alterados: `public/js/foco/tipica.js` (novo), `public/js/foco/pulso.js` (+export `somaSinal`), `public/js/foco/main.js` (bloco + formatações), `public/foco.css` (bloco ft-*), `test/foco-tipica.test.mjs` (novo), além deste registro.
- Testes: `node --test test/foco-tipica.test.mjs` → verde em 5 subtestes (uniforme + acima; queda forte = abaixo; igual à média = dentro; histórico curto declara ausência de base; sinais sem atividade todos bloqueados).
- Não verificado: aparência final no dispositivo; comportamento com dados reais grandes.
- Falta: nada.
- Decisões tomadas: média sobre TODAS as 8 semanas (inclui zeros = ritmo real); dispersão = desvio-padrão AMOSTRAL; mínimo de 4 semanas COM REGISTRO para desenhar; subtexto sinaliza "(parcial)" porque a semana corrente ainda está em curso.
- Ideias para depois: trocar para mediana ± IQR se o dono achar a banda sensível demais a picos isolados.

## Fase 12 · Check-in noturno · concluída
- Feito: bloco "Check-in da noite" logo após a Trilha de Hoje — **dois controles opcionais** (Energia e Clareza, escalas 1..5), nota curta editável (até 500 caracteres) e botões Guardar/Limpar. Pode ser pulado sem nenhuma cobrança; o registro do dia pode ser apagado a qualquer momento ("ausência também é uma resposta válida"). Sem correlações — nada cruza energia/clareza com produtividade ou sono. Motor puro `public/js/foco/checkin.js` (normalização, rótulos acessíveis, fábrica de store com rede injetada). Persistência decidida pelo dono (opção B): gravado na configuração geral via `/api/config` — sincroniza entre aparelhos e entra nos exportes/backup existentes. Servidor ganhou o validador `limpaCheckins` (dias vazios não são salvos; teto de 400 dias).
- Arquivos alterados: `src/configuracao.js`, `src/rotas/tempo.js`, `public/js/foco/checkin.js` (novo), `public/js/foco/main.js`, `public/foco.css`.
- Testes: `node --test test/foco-checkin.test.mjs` → verde em 6 subtestes (normalização/rótulos/resumos; blindagem contra dados corrompidos; carregar/salvar/remover com deps injetadas; config preservada; falha de rede silenciosa).

## Fase 13 · Revisão semanal · concluída
- Feito: checklist guiado em TRÊS ETAPAS (Revisar → Ajustar → Registrar semana) com pausas seguras: cada texto é salvo num rascunho local imediatamente (`foco_revisao_rascunho_v1`) e o ponteiro de etapa persiste — fechar o app no meio NÃO perde progresso. Conclusão grava o registro da semana na config geral (sync/backup) e aposenta o rascunho; histórico das últimas semanas em `<details>`. Bloqueio honesto: concluir sem nenhum texto avisa e não grava. Servidor ganha `limpaRevisoesSemanais` (teto de 104 semanas).
- Arquivos alterados: `src/configuracao.js`, `src/rotas/tempo.js`, `public/js/foco/revisao.js` (novo), `public/js/foco/main.js`, `public/foco.css`.
- Testes: `node --test test/foco-revisao.test.mjs` → verde em 5 subtestes (segunda-feira da semana; pausa/retomada; conclusão preserva config e zera rascunho; vazio bloqueado; virada de semana aposenta o rascunho sem tocar registros passados).

## Fase 14 · Arquivo e exportação · concluída
- Feito: bloco "Memória dos últimos 12 meses" — mosaico mensal com os MESMOS totais das áreas (Tempo/Leitura/Estudo/Pedal/Tarefas), mês mais ativo destacado como referência pessoal; marcos pessoais reunidos (recordes anuais das sequências, primeiros registros, totais do ano); botão "Baixar memória (.md)" gera Markdown com exatamente as tabelas e marcos vistos na tela. Exportação completa (ZIP/CSV/JSON) segue na página Dados — link explícito. Nada inventado: meses sem dado declaram isso.
- Arquivos alterados: `public/js/foco/arquivo.js` (novo), `public/js/foco/main.js`, `public/foco.css`, `public/sw.js` (cache **v159**), docs.
- Testes: `node --test test/foco-arquivo.test.mjs` → verde em 6 subtestes (janela exata de 12 meses, inclusive virada de ano; agregação confere; marcos corretos quando há zero ausência total; bissexto 29/02; Markdown contém os números-chave).
- Não verificado: aparência final no dispositivo; download real no navegador.
- Falta: nada.
- Decisões tomadas (aprovadas pelo dono): check-in e revisão vão para a **configuração geral** (opção B) — sincronizam e entram no backup natural; nunca cobram; nunca fazem correlações.
- Ideias para depois: incluir mini-sparkline em cada mês do arquivo quando houver dados suficientes; considerar lembrete agendado do check-in noturno, se o dono quiser.

## Polimento · Usabilidade pós-Marco D · concluída
- Feito (feedback direto do dono): **Mapa do Ano recolhível e compacto** — preferência salva no aparelho (`foco_mapa_aberto_v1`, aberto por padrão); fechado, sobra só um resumo de linha única ("N dia(s) com registro · maior dia: …"). As células deixaram de ter proporção quadrada (que esticava o bloco em telas largas) e passaram a altura fixa: 20px desktop / 17px celular. Sem mudanças em regras de dado — apenas apresentação (`mapaAnoBloco()` + CSS).
- Arquivos alterados: `public/js/foco/main.js`, `public/foco.css`, `public/sw.js` (cache **v160**), `CHANGELOG.md`, `MAPA.md`, `README.md`, este arquivo.
- Testes: sintaxe OK (200 arquivos); testes dos módulos focos verdes (mapa/cadência/típica/arquivo/check-in/revisão).
- Não verificado: aparência final no dispositivo — conferir abrir/fechar o mapa no celular e confirmar que o deslize melhorou.
- Falta: nada. Observação: as "horas" da Faixa do Dia seguem display-only (acendem automaticamente conforme os registros do dia; sem clique manual) — qualquer mudança nesse comportamento fica para conversa com o dono.
- Decisões tomadas: nenhuma regra nova de dado; só apresentação e preferência local.
- Ideias para depois: se o dono quiser marcar/editar horas manualmente, tratar como funcionalidade separada (nova rodada, com regra própria).
