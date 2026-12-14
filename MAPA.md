# MAPA — Página Foco · Meu Dia

Gerado na Fase 0 do Plano de Fases (Marco A), em 14/12/2026. Este mapa responde três perguntas: **de onde vem cada dado**, **como se conclui ou adia um item** e **o que já existe para reusar**. Ele cobre a página Foco (`/foco`), suas fontes de dados, o motor de análise e as peças reaproveitáveis para as próximas fases.

---

## 1. Arquitetura em uma linha

Sem build, sem dependências externas: páginas HTML + módulos ES (`public/js/<area>/main.js`), um Service Worker (`public/sw.js`, versão `v156`) que pré-cacheia o shell, e um Worker Cloudflare (`src/worker.js`) que lê/escreve no Notion. As rotas de API ficam em `src/rotas/*.js` (tempo, leitura, estudo, tarefas, pedal, observabilidade). Toda chamada passa por sessão validada por cookie HMAC (`src/auth.js`).

## 2. De onde vem cada dado consumido pela Foco

A página Foco **lê tudo** (`GET`s) e, desde o Marco B, também **grava pelas ações da Trilha de Hoje** (usando as rotas reais das páginas originais); preferências e diagnóstico ficam em chaves locais. Fontes carregadas em `public/js/foco/main.js` → função `carregar()`:

| Área | Rota | Formato usado pelo motor |
| --- | --- | --- |
| Tempo | `GET /api/tudo` | `{ tempo.registros[] }` (blocos de minutos por categoria, ex.: `Estudo`, `Trabalho`, `Tela`), `{ tempo.sessoes[] }` (sessões de Leitura com `paginas`), `{ tempo.livros[] }`, `{ tempo.config }` (metas e limites) |
| Estudo | `GET /api/estudo` | `{ estudo.assuntos[] }` (revisões pendentes via campo `prox`), `{ estudo.sessoes[] }` |
| Tarefas | `GET /api/tarefas/dados?fresco=1` | `{ tarefas.tarefas[] }` (campos: `status`, `ultima`, `venc`, `ciclo`, `repete`, `meuDia`) |
| Pedal | `GET /api/pedal` | `{ pedal.saidas[] }` (`data`, `distancia`, `duracao`), meta semanal própria e referência espelhada do Tempo |

Cada fonte falha isoladamente: `Promise.allSettled` + faixa de erros por área (`avisoErro`), retenta só as áreas que falharam, e a faixa global de sync via `statusSync` (comum.js).

Detalhes importantes de origem (documentados no próprio código):
- **“Dia fechado”**: as análises usam janelas até **ontem** (`fimDia = somaDias(hoje, -1)`), exceto resumos do dia corrente — evita distorção de manhã.
- **Estudo conta o MAIOR** entre sessões do Estudo e blocos “Estudo” do Tempo (evita duplicar quando a integração espelha a sessão).
- **“Tela” fica FORA** do cálculo produtivo (`categoria !== "Tela"`).
- Config/metas: `config.metas.<Categoria>` com modos `"minutos"` (livre/semana) ou `"vezes"` (N× ≥X min) — ver `metaSemana(cfg, cat)` em `analise.js` (linha ~139).

## 3. Como roda o motor de análise (`public/js/foco/analise.js`)

Funções puras, recebem os dados baixados e devolvem números/textos:

- `metricasTempo(dados, hoje)` → `prod7`, `prodPrev`, `delta` (% semana × semana anterior), `ativos7`, top categoria.
- `metricasLeitura(dados, hoje)` → `pag30`, `taxa` (pág/dia ativo), `seq` (dias seguidos), `pag7`/`pagAnt`/`deltaPag`, `metaDia` (de `config.leitura.dia`).
- `metricasEstudo(dados, hoje)` → `fez7` (sessões), `pend` (revisões), `minSemana`, `metaSemanaMin` (espelhada de `config.metas.Estudio`).
- `metricasTarefas(dados)` → `feitaSem`, `atrasadas`, `meuDiaPend`, `rotinaEmDia`/`rotinaTotal`, `deltaConcl`.
- `metricasPedal(dados, hoje)` → km/tempo da semana-calendário (seg–dom), `metaKm` e `ref` (espelho do Tempo).
- Sinais: `forcas`/`atencao` (listas de frases com evidência), `prioridadeFoco(...)` (área mais crítica), `piorAtraso(...)`.
- Sugestões: `focoDia`, `focoSemana`, `focoMes` (strings ou `{ t, href }`).
- Séries: `seriesSemanais(dados, hoje, 8)` (semanas seg–dom fechadas; exclui a corrente) e `sequenciasExtras(dados, hoje)` (recorde ≈90 dias e última ocorrência por área).
- Resíduos diários prontos para cards: `resumo.dia`/`resumo.semana` e `visuais` (tempo/leitura/estudo/tarefas/pedal com valores de hoje e semana).
- Pendências unificadas: `pendencias` (tarefas, revisões, rotinas, livros parados ≥14d, `total`).

Retorno completo de `analisar(dados, hoje)`: `{ hoje, forcas, atencao, focoDia, focoSemana, focoMes, resumo, sequencias, metricas, visuais, pendencias, serieSemanal, prioridade, pior, extras }`.

## 4. Como a página é montada (`public/js/foco/main.js`)

1. `carregar({ fresco })` busca as 4 fontes → guarda em `D` (módulo) → `aplicarDados()`.
2. `analisar(D..., hojeBR())` produz o resultado R.
3. Composição dos cards **após os Marcos B, C e D** (ordem vigente): avisos de fonte (`avisoCard`) → retrato offline (`bannerRetrato`) → **Faixa do Dia (`faixaBloco`)** → pior do dia (`piorAtrasoCard`) → KPIs do hero (`heroCard`) → **Pulso — 4 sinais vitais (`pulsoBloco`, dados de `pulsoSinais()`)** → resumo (`resumoBloco`) → **Trilha de Hoje (`trilhaBloco`, com concluir/adiar/revisar inline)** → **Check-in da noite (`checkinBloco`, Fase 12)** → **Revisão semanal (`revisaoBloco`, Fase 13)** → sequências em risco (`emRiscoCard`) → próximos passos (`proxPassosCard`) → “Metas desta semana” (`metasCard`) → tendência semanal (`tendenciaCard`) → pontos fortes/atenção → **Mapa do Ano (`mapaAnoBloco`, Fase 10; recolhível, preferência em `foco_mapa_aberto_v1`)** → **Faixa Típica (`faixaTipicaBloco`, Fase 11)** → **Memória de 12 meses (`arquivoBloco`, Fase 14)** → recolhível “Números e sequências” (`numerosCard` + `streaksCard`, com a regra de folga) → diagnóstico IA (`diagnosticoCard`). O antigo `pendenciasCard` foi removido — seus itens migraram para a fila única da trilha.
4. Atualizações: botão manual, volta da aba (`visibilitychange`), retomada de página (`pageshow`), intervalo de 60 s — sempre respeitando `_carregando` (sem sobreposição).
5. Persistência local apenas de conveniência: `foco_ult_atualizacao` (carimbo), `foco_det_*` (detalhes colapsáveis). Nada de dado sensível.

## 5. Como se conclui ou adia um item HOJE (para as fases do Marco B)

Não existe conclusão dentro da Foco hoje — ela apenas aponta. Os verbos existem nas áreas:

- **Tarefas** (`public/js/tarefas/acoes.js`): concluir → `POST /api/tarefas/concluir`; desfazer → `/restaurar`; pular → `/pular`; incluir/retirar do Meu dia → `/meudia`; editar campo (inclusive vencimento) → `/editar`; excluir → `/excluir`. Rotas idênticas usadas pela Casa (`public/js/casa/main.js`, prefixo `/api/tarefas`).
- **Rotinas/recorrentes**: concluir grava `ultima = hoje` e gera novo vencimento (ciclo/dias da semana — regra em `lib/repeticao.js`). Pular avança sem contar como feito.
- **Tempo**: registros em `/api/registro*` (ler `src/rotas/tempo.js`); cronômetro persiste em localStorage (`tempo_cron`).
- **Leitura**: sessões via `POST /api/sessao`; livros via `/api/livro*`.
- **Estudo**: sessões via `POST /api/estudo/sessao` (integração opcional espelha no Tempo).
- **Pedal**: saídas via rotas em `src/rotas/pedal.js`.

Padrão de escrita: toda mutação cliente→servidor passa por `criaApi()` (`public/js/lib/api.js`), com chave de idempotência (URL+corpo), fila offline (`fila-sync.js`) e eventos `statusSync` (“Tudo salvo…”). Um item “adiado” hoje = `/editar` com novo vencimento (confirmar formato na Fase 6/7).

## 6. O que já existe para reusar (por objetivo das próximas fases)

| Precisa… | Peça existente | Onde |
| --- | --- | --- |
| Sparkline / KPI de linha | `sparkline()` e `kpiLinha()` | `public/js/lib/graficos-mini.js` |
| Barras mini (7 dias) | `graficoBarras()` | idem |
| Barra de progresso fina | `.barra-fina>i[data-w]` (CSS + comum.js aplica largura via CSSOM, CSP-friendly) | `foco.css` / `comum.js` |
| Anel de progresso | `anel(pct, ok, rotulo)` | `public/js/lib/indicadores.js` |
| Formatar números/tempo | `hm()`, `km1()`, `n1()`, `plural()` | `public/js/lib/formato.js` |
| Datas BR + vocabulário | `hojeBR()`, `somaDias()`, `fmt()`, `MESES_ABREV`, `DIAS_CURTO/LONGO` | `public/js/lib/datas.js` |
| Mediana/estatística | `mediana()` | `public/js/lib/estat.js` |
| Persistência local segura | `ls.get/set` (nunca lança) | `public/js/lib/ls.js` |
| Padrão de log local diário | `impulso_log` / `impulso_dias` (pureza + localStorage fail-safe + retenção com corte) | `public/js/lib/impulso.js` |
| Estado “em risco” de sequência | lógica de sequência/em risco pronta para importar | `impulso.js` e `analise.js` (`sequenciasExtras`) |
| Feedback calibrado | mensagens prontas (`mensagemPainel`, `mensagemConclusao`) e caixa neutra | `impulso.js`, `lib/resumo.js` (`caixaResumo`, `pendenteHa`, `NO_DIA`) |
| Login/sessão reutilizável | `criarSessaoApp()` (mostrarLogin/sair padronizados) | `public/js/lib/sessaoApp.js` |
| Ícones/identidade | icon.svg + ícones PNGs já listados no SW | `public/` |
| Design system | Tokens completos (claro/escuro): `--card, --line, --ink, --mute, --ok/warn/bad(+bg/ink), --c-<area>, --r-card, --e1..e8, --fs-display…` | `public/comum.css` |
| Cores por área no Foco | `.area-tempo/.area-leitura/.area-estudo/.area-tarefas/.area-pedal/.area-geral` (definem `--area-cor`) | `public/foco.css` |
| Testes de exemplo (padrão casa) | `foco-analise.test.mjs` (motor), `fase2/fase3.test.mjs` (libs), stub de localStorage em `impulso.test.mjs` | `test/` |

## 7. Serviço Worker / assets

- Lista oficial em bloco gerado: `sw.js` entre marcas `[sw-assets]`; regenerar com `node scripts/gerar-sw-assets.mjs` (npm: `sw:assets`); conferir com `sw:check`.
- Ao criar arquivo novo em `public/js/`: rodar o gerador (incluí-lo-á automaticamente) e bump da versão de cache (`const V = "vNNN"` no topo do sw.js).
- Build opcional (`node scripts/build.mjs`) gera `dist/` com esbuild; o app real roda direto de `public/`.

## 8. Estado atual dos testes (baseline de 14/12/2026, pós-Marco A)

Comando: `node --test test/*.mjs` — executado neste ambiente com Node 18.4 (limitação local; o projeto recomenda Node 22+):

- **14 de 16 passam** (incluídos os dois testes novos do Marco A: `uso-local.test.mjs` e `foco-pulso.test.mjs`).
- `test/ordem-core.test.mjs` — falha por usar `describe`/`it` do `node:test` (**exige Node 22+**; documentado no README como limitação de ambiente antigo).
- `test/v123.test.mjs` — falha por usar `globalThis.crypto` (**exige Node 19+**; presente nos ambientes atuais de produção).
- Nenhuma falha indica bug no produto: ambas são específicas do runtime antigo disponível nesta sessão. Verificação adicional em runtime moderno segue pendente (registrado como “não verificado”).

## 9. Mapa de decisões abertas (do plano original)

- **Fase 4:** metas de cada sinal (minutos, páginas, tarefas, km) — este projeto usará metas derivadas do que já existe (config de Leitura/Educação/Pedal e regra de 70% das tarefas), ajustáveis num único objeto; pergunta formal pendente ao dono.
- **Fase 5:** significado de 100% na Faixa do Dia.
- **Fase 7:** “adiar 1 dia” vale para tarefas, rotinas e revisões?
- **Fase 9:** folgas por sequência/período.
- **Fase 12:** onde o check-in é guardado e se entra no backup.

## 10. Módulos novos nesta entrega (Marco A · ampliada no Marco B)

| Módulo | Papel | Onde pluga |
| --- | --- | --- |
| `public/js/lib/uso.js` | Medição LOCAL de uso (dias ativos até 22h, minutos até a 1ª ação, sequência atual, resumo de janela; desde o Marco B também **buckets por hora**). localStorage fail-safe, retenção ~120d | Hooks em `lib/api.js` (gravações bem-sucedidas) e `lib/fila-sync.js` (fila offline). Alimenta a Faixa do Dia via `foco/faixa.js` |
| `public/js/foco/pulso.js` | Motor puro dos 4 sinais vitais: `serieSinal`, `resumoSinal`, `metaSinal`, `pulsoSinais`; desde o Marco C também exporta `somaSinal` (somatórios por período) | Importado por `foco/main.js` → bloco `pulsoBloco()` (abaixo do hero); `somaSinal` usado pela Faixa Típica |
| `public/js/foco/faixa.js` (Marco B) | Motor puro da presença no dia: `faixaDoDia` (07h–22h, hora a hora), saudação e níveis | `foco/main.js` → `faixaBloco()` no topo do painel |
| `public/js/foco/trilha.js` (Marco B) | Monta a fila única Tarefas → Rotinas → Revisões → Leitura (`montarTrilha`, `contarGrupos`) com deduplicação | `foco/main.js` → `trilhaBloco()` |
| `public/js/foco/acoes.js` (Marco B) | Fábrica das ações da trilha: concluir/desfazer/adiar/revisar, com guarda anti-duplo-toque | `foco/main.js` passa API, toast e callbacks; gravam pelas rotas reais das áreas |
| `public/js/foco/cadencia.js` (Marco C) | Regra de folga das sequências: corrida atual/recorde tolerando 1 falta a cada 7 dias (mesma proporção nas semanas do Pedal); funções puras `corridaComFolga`, `corridaSemanalComFolga` | Importada por `foco/analise.js` — alimenta as sequências atuais e o card "Sequências atuais" |
| `public/js/foco/mapa.js` (Marco C) | Mosaico diário do ano civil: somas por dia/área, quartis de intensidade, formatação pt-BR; trata bissexto; valores sem depender de cor | `foco/main.js` → bloco `mapaAnoBloco()` (filtro por área, navegação por teclado e recolhimento persistido via `foco_mapa_aberto_v1`) |
| `public/js/foco/tipica.js` (Marco C) | Faixa típica por sinal: média ± desvio-padrão das últimas 8 semanas fechadas × semana corrente; bloqueia com <4 semanas-base ("não há base") | `foco/main.js` → bloco `faixaTipicaBloco()`, usa `somaSinal` do `pulso.js` |
| `public/js/foco/checkin.js` (Marco D) | Check-in noturno: normalização de níveis/nota, rótulos acessíveis e store com rede injetada (grava na config geral — sync/backup); nunca cobra | `foco/main.js` → bloco `checkinBloco()` (logo após a trilha) |
| `public/js/foco/revisao.js` (Marco D) | Revisão semanal: três etapas pausáveis com rascunho local imediato (`foco_revisao_rascunho_v1`), conclusão na config geral; `semanaInicio` | `foco/main.js` → bloco `revisaoBloco()` |
| `public/js/foco/arquivo.js` (Marco D) | Memória de 12 meses: janela mensal exata, agregação dos totais das áreas, marcos pessoais e exportação Markdown fiel à tela; bissexto tratado | `foco/main.js` → bloco `arquivoBloco()` (Fase 14) |
| `graficos-mini.js` (estendido) | Sparkline aceita `opts.label/desc` → SVG acessível (`role="img"` + `<title>`/`<desc>`); `kpiLinha` ganhou `trendOpts` | Chamada pelo `pulsoBloco`; usos antigos seguem idênticos |
