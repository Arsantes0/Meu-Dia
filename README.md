# Gerente-de-tempo

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

## Sugestões com imagens (Opções › Sugestões)
Cada sugestão aceita até 4 prints. O app reduz a imagem no aparelho e `PUT /api/sugestao/imagem` a grava como **bloco de imagem na página `__config__`**
do Notion (a mesma que guarda as metas); `GET /api/sugestao/imagem?id=...` entrega o arquivo (exige login) e `DELETE` remove.
A sugestão guarda só os ids dos blocos. **Exportar com imagens (.zip)** gera `sugestoes.md` + `imagens/`; o `.md` simples só avisa quantas imagens existem.

## Capas dos livros (Leitura)
Toque na capa de um livro (ou use "Capa (opcional)" ao adicionar) para enviar uma imagem. O app reduz a foto no aparelho
(JPEG, lado maior de 480 px), envia para `PUT /api/livro/capa` e o Worker grava como **capa (cover) da página do livro no Notion**
usando a API de envio de arquivos (`/v1/file_uploads`). A imagem é servida por `GET /api/capa?id=...` (exige login e fica em cache no aparelho).
Nenhum binding novo é necessário. A integração do Notion precisa ter permissão de editar conteúdo nas páginas dos livros.

## Repetição por dia da semana (Tarefas e Casa)
Além de "a cada N dias", uma tarefa pode repetir em **dias da semana**: toda quinta, segunda e quinta, segunda a sexta, todo dia, ou
**a cada 2, 3 ou 4 semanas** em certos dias (ex.: a cada 15 dias na segunda = "A cada 2 semanas" + seg). Nos formulários, escolha
**Dias da semana…** (Nova tarefa) ou **Em dias da semana** (Editar), marque os dias e a frequência.

Ao concluir (ou pular), o novo vencimento é o próximo dia da regra depois de hoje (ou do vencimento, se foi concluída antes da hora).
A semana em que você concluiu conta como semana ativa: em "a cada 2 semanas", concluir na segunda leva à segunda 14 dias depois;
em "seg e qui", concluir na segunda leva à quinta da mesma semana.

**Coluna nova no Notion (uma vez):** na base de tarefas crie **Repetição**, do tipo **Texto**. Sem ela o app avisa ao salvar uma regra por dia da semana.
A regra fica guardada como texto: `S<semanas>:<dias>` com dias 0 = domingo … 6 = sábado (`S1:4` toda quinta, `S1:1,4` segunda e quinta,
`S2:1` a cada 2 semanas na segunda). O campo **Ciclo (dias)** continua preenchido com o intervalo médio, para o resto do app tratar a tarefa como repetida.
Lógica pura em `public/js/lib/repeticao.js` (usada também pelo Worker), seletor em `public/js/lib/repeticao-ui.js`, testes em `test/repeticao.test.mjs`.

## Casa (filtro em Tarefas)
A página `/casa` foi removida. As tarefas domésticas agora ficam em **Tarefas › Todas › filtro “🏠 Casa”**, agrupadas por cômodo (cada grupo com a contagem de pendentes e o anel de % em dia).
Dá para criar, concluir (com desfazer), pular, editar e excluir usando as mesmas ações de Tarefas; o formulário de nova tarefa mostra o campo **Cômodos** quando o tipo é **Doméstica**.

Não usa base nova: lê a mesma base "Tarefas unificadas" (`DB_TAREFAS`) e as mesmas rotas `/api/tarefas/*`, e filtra as linhas com **Tipo = "Doméstica"**
(sem diferenciar maiúsculas e acentos). Tarefas criadas por aí já saem com esse tipo e com os **Cômodos** informados (os de sempre ficam como sugestão: Cozinha, Sala, Quarto,
Banheiro, Lavanderia, Quintal, Garagem, Varanda, mais os que já existem na base). O formulário de manutenção das Tarefas usa o tipo "Manutenção" por padrão.
Para trocar o nome do tipo, ajuste `ehCasa` em `public/js/tarefas/abas/hoje.js` e as opções do formulário de criação.

## Estudo (/estudo)
Página com cinco abas: **Estudar** (cronômetro, registro manual, últimos 7 dias, tempo por matéria — com filtro por **área**: Geral, Inglês e Mestrado), **Assuntos** (progresso por matéria e por status),
**Plano** (revisões pendentes, calendário de 14 dias e prazos com o ritmo necessário), **Metas** (meta do dia, metas semanais por matéria e acompanhamento do mestrado) e **Análises** (janela de 14/30/90 dias ou tudo: tempo total, média, dias ativos,
sequências, evolução das últimas 8 semanas, tempo por matéria, média por dia da semana, assuntos mais estudados e parados, revisões e metas de tempo). Usa **duas bases novas** no Notion, ligadas à mesma integração.

**Base "Estudo — Assuntos"** (guarde o ID em `DB_ESTUDO_ASSUNTOS`):

| Propriedade | Tipo |
|---|---|
| Título | Título |
| Matéria | Seleção |
| Status | Seleção (A estudar, Estudando, Revisando, Dominado) |
| Meta (min) | Número |
| Prazo | Data |
| Próxima revisão | Data |
| Revisões | Número |

**Base "Estudo — Sessões"** (guarde o ID em `DB_ESTUDO_SESSOES`):

| Propriedade | Tipo |
|---|---|
| Nome | Título |
| Data | Data |
| Minutos | Número |
| Assunto | Relação → base "Estudo — Assuntos" |
| Tipo | Seleção (Estudo, Revisão) |

Passos: crie as duas bases, conecte a integração do Notion nas duas (menu "..." → Conexões) e adicione `DB_ESTUDO_ASSUNTOS` e
`DB_ESTUDO_SESSOES` nas variáveis do Worker (Settings → Variables), ou em `wrangler.jsonc` → `vars`. Sem elas, `/api/estudo` responde com um aviso.

## Pedal (/pedal)

Registra saídas de bicicleta e analisa desempenho. Como Estudo e Leitura, usa base própria: **Base "Pedal"**
(`DB_PEDAL`), opcionalmente com o data source dela (`DS_PEDAL`, evita uma consulta extra). Crie a base, conecte a integração
do Notion e adicione `DB_PEDAL` nas variáveis do Worker (`wrangler.jsonc` → `vars`). Sem ela, `/api/pedal` responde com um aviso
e a página fica indisponível — as outras continuam funcionando normalmente.

Colunas da base **Pedal** (`PD_*`): `Nome` (título), `Data` (date), `Tipo` (select: Estrada, Mountain bike, Trilha, Indoor,
Deslocamento, Competição), `Distância (km)` (número), `Duração (min)` (número), além das opcionais `FC média (bpm)`,
`Cadência média (rpm)`, `Elevação (m)`, `Bicicleta` (texto), `Percepção` (select: escala de 1 a 10) e `Notas` (texto).

O formulário fica na aba "Hoje" da própria página: cria via `POST /api/pedal`, edita com `PATCH /api/pedal` e apaga arquivando
(`DELETE /api/pedal`). A página tem três abas: **Hoje**, **Análises** e **Metas**. As metas ficam na configuração geral (linha
`__config__`) e são configuráveis pela rota `POST /api/pedal/meta`: semanais (`pedal.semanaKm` em km e `pedal.semanaMin` em minutos,
que espelha a meta de Atividade física do Tempo) e as novas metas de volume do mês e do ano (`pedal.mesKm` e `pedal.anoKm`), com
sugestão pelas últimas 4 semanas fechadas e cartões estilo Leitura na aba **Metas** (realizado × meta, ritmo necessário × seu ritmo,
projeção e quanto falta). As Análises mostram evolução semanal, ritmo por tipo de pedal, percepção, recordes e consistência — sempre
ignorando dias sem registro nas médias.

## Reino (/reino)

Página com o império (ano, mês, população, tesouro e construções), os indicadores, os portais e a crônica.

### Portais e histórias

Cada portal encerrado muda a população e o tesouro e vira uma história no **Diário do reino** (base Crônica, coluna `Portal`, do tipo texto). Completo: +10 habitantes e +50 moedas; falha: até −20; fuga: −15; elite vencida: +25 e +75; invasão: +30 e +100, ou até −60. O nome do portal é enviado ao Google.

## Crônica do reino

Aos domingos, o que você escreve vira um capítulo do Reino, gerado pelo Gemini e salvo no Notion.

1. Base **Crônica** no Notion com as colunas `Nome` (título), `Data`, `Relato` (texto), `Capítulo` (texto), `Origem` (seleção) `Estabilidade` (número) e `Portal` (texto), conectada à integração do site.
2. `DB_CRONICA` em `wrangler.jsonc` → `vars`.
3. Crie a chave no Google AI Studio e adicione-a no Worker como segredo `GEMINI_API_KEY`. Nunca a coloque no repositório.
4. Opcional: variável `GEMINI_MODELO` para trocar o modelo (padrão `gemini-3.8-flash`).

No plano gratuito, o Google pode usar o texto enviado para melhorar os produtos dele: evite nomes reais e assuntos íntimos.

## Foco (/foco)

Página **somente leitura** que reúne Tarefas, Tempo, Leitura, Estudo e Pedal num diagnóstico único: pontos fortes, pontos de atenção
e ações sugeridas para hoje, esta semana e este mês. Cada área mostra seus números reais (sem opinião) e o motor de regras
(`public/js/foco/analise.js`, com os cálculos do Pulso em `public/js/foco/pulso.js`) é conservador: só afirma o que os dados suportam e avisa quando faltam dados. Consome apenas os GETs
existentes (`/api/tudo`, `/api/estudo`, `/api/tarefas/dados`, `/api/pedal`); nada é gravado daqui e nenhuma base nova é necessária.

O topo da página é um **console do dia**: a **Faixa do Dia** mede a presença hora a hora (07h–22h, no próprio aparelho) e a **Trilha de Hoje**
reúne numa fila única as tarefas, rotinas, revisões e leituras esperando ação — já com botões de concluir/adiar/revisar na própria linha
(executados aqui mesmo, pelas mesmas rotas das páginas originais). As gravações ficam visíveis imediatamente.

Mais abaixo, o painel mostra o **ritmo**: sequências atuais com folga semanal (1 dia livre a cada 7 não quebra a corrente), o **Mapa do Ano**
(mosaico diário de intensidade por área, navegável por teclado, sem depender só de cor e **recolhível** quando quiser encurtar a página) e a **Faixa típica** — como esta semana está contra a média ± dispersão
das últimas 8 semanas de cada sinal; quando ainda não há histórico suficiente, ela diz isso em vez de desenhar uma faixa inventada.

No fim do painel fica a **Memória dos últimos 12 meses** (linha do tempo mensal, marcos pessoais e exportação em Markdown exatamente com os números da tela).

## Sugestões (Opções › Sugestões)

Um painel para anotar **melhorias que você quer fazer no site** ("corrigir X", "adicionar Y"). Cada sugestão fica salva na sua conta, dentro da configuração geral (`__config__` no Notion), com status (ativa/concluída) e data. As **ativas** podem ser exportadas de uma vez em Markdown ou copiadas para colar direto na conversa com a IA. Limites confortáveis: ~2 mil caracteres por sugestão e até 300 itens — quando a lista crescer demais, exporte e apague as que já foram implementadas.

## Dados para IA (/dados)
Página para **exportar tudo o que o site guarda** (Tempo, Leitura, Estudo, Tarefas e Casa) em arquivos prontos para uma IA analisar (Gemini, ChatGPT, Claude etc.).
Acesso pelo botão **Dados** em **Opções**, em qualquer página, e por **Exportar dados para IA** nas Análises do Tempo.
Escolha as áreas e o período (todo o histórico, último ano, 6 meses, 90 ou 30 dias), toque em **Preparar dados** e use uma das saídas:

| Saída | Conteúdo |
|---|---|
| **Arquivo único (.md)** / **Copiar texto** / **Compartilhar…** | LEIAME para a IA + todas as tabelas em CSV + metas, num só texto. É o caminho mais simples: anexe o arquivo (ou cole o texto) na conversa. |
| **Planilhas (.zip)** | Um CSV por tabela, `configuracao.json`, `dados-completos.json` e o `LEIAME-para-IA.md`. Melhor para IAs com análise de dados/código (gráficos e contas). |

Tabelas geradas: `tempo_registros` (um lançamento por linha), `tempo_diario` (todos os dias do período, com zeros, metas efetivas de cada dia e limite de Tela; é a base do gráfico de 14 dias, do mapa de calor e da média por dia da semana),
`tempo_semanal` e `tempo_mensal` (soma por categoria, dias ativos e "vezes" que a meta foi batida), `leitura_livros`, `leitura_sessoes`, `estudo_assuntos`, `estudo_sessoes`, `tarefas_historico` (um evento por linha) e `tarefas` (com a área Casa/Tarefas, situação e dias de atraso calculados).
O LEIAME explica cada coluna, o fuso (Brasília), a semana de domingo a sábado, o papel da Tela (limite, fora do total), as leituras com minutos estimados e as limitações (a tabela de tarefas mostra o estado atual, e a frequência sai do histórico, que só cobre o período em que ele existe; as sessões de Estudo vêm dos últimos ~400 dias).

A página só **lê** (GET nas rotas que o site já usa: `/api/tudo`, `/api/estudo`, `/api/tarefas/dados`, `/api/tarefas/historico?tudo=1`) e monta os arquivos no próprio aparelho: nada é enviado a nenhuma IA a partir do site.
Se uma área não estiver configurada no Worker (ex.: sem `DB_ESTUDO_*`), ela é pulada com um aviso e o resto sai normalmente. Registros com data depois de hoje ficam em `tempo_registros` e fora das séries (também geram aviso).
Código em `public/js/dados/`: `coletar.js` (busca), `montar.js` (tabelas, CSV, LEIAME; módulo puro, com testes em `test/dados-montar.test.mjs`) e `main.js` (tela).

## Meta semanal do Pedal × Tempo

A referência semanal do Pedal **não é configurada em separado**: ela é lida automaticamente da sua meta de **Atividade física**
na página Tempo — minutos por semana somados pelos dias efetivos (folgas contam zero), ou o modo “N× por semana” quando a
categoria usa frequência. Mudou a meta no Tempo, mudou no Pedal, sem duplicar configuração. As saídas registradas no Pedal
seguem alimentando as análises próprias da página (volume, tempo, velocidade, consistência).

### Estrutura do código (servidor)

O Worker foi dividido em módulos ES (o Wrangler os empacota sozinho; `main` continua `src/worker.js`).

```
src/
  worker.js          // roteador: login, cabeçalhos de segurança e despacho para as rotas
  colunas.js         // nomes das colunas do Notion e listas de valores (ajuste aqui se renomear uma coluna)
  util.js            // json(), HttpErr, validação de entrada, datas
  notion.js          // cliente do Notion (repetição segura), data sources, cache curto, paginaDe()
  auth.js            // senha → cookie de sessão (HMAC), limite de tentativas
  configuracao.js    // metas e configurações (linha "__config__")
  rotas/
    tempo.js         // /api/tudo, /api/data, /api/registro*, /api/config, /api/schema
    leitura.js       // /api/leitura*, /api/sessao, /api/livro*, /api/capa
    estudo.js        // /api/estudo*
    pedal.js         // /api/pedal (base "Pedal") e /api/pedal/meta
    tarefas.js       // /api/tarefas/* (usado por /tarefas)
public/js/estudo/revisao.js   // regra das revisões espaçadas, usada pelo Worker e pelo navegador
public/js/lib/datas.js        // datas (fuso de São Paulo), também usadas pelo Worker
```

Cada arquivo de `rotas/` exporta uma função que recebe `{ req, env, url, rota, fresco }` e devolve uma `Response`
(ou `null` se a rota não for dela). Para criar uma rota nova, escreva o handler no arquivo do assunto; para um assunto novo,
crie `rotas/novo.js` e acrescente a função à lista `ROTAS` em `worker.js`.

### Estrutura do código (front-end)

Todas as páginas são módulos ES (`<script type="module">`, sem etapa de build; a CSP `script-src 'self'` já os permite).
Cada página tem uma pasta com `main.js` como ponto de entrada e as mesmas peças básicas:

```
public/js/
  lib/                 // compartilhado entre as páginas
    dom.js             // $, h() (cria elementos), confirmar(), detalhes()
    datas.js           // hojeBR, dias, somaDias, fmt
    formato.js         // plural, hm, fmtT, n1
    erro.js            // faixa de aviso (#erro)
    api.js             // criaApi(): fetch com timeout, 401 → login, marca de gravação
    login.js           // formulário de senha, entrar e sair
  estudo/ leitura/ tarefas/ tempo/ dados/ pedal/ foco/
    main.js            // ponto de entrada: render(), eventos e inicialização
    config.js          // constantes (rotas, chaves do localStorage, status, categorias)
    estado.js          // D (dados) e S (estado da tela); no Tempo só S. Ganchos hooks.render e hooks.login
    dados.js           // consultas sobre os dados carregados
    sync.js            // carregar() e controle das gravações em andamento
    cache.js, sessao.js, ui.js
    abas/              // uma tela por aba
```

Cada página acrescenta o que é só dela: `estudo/revisao.js` (regra das revisões espaçadas, sem DOM), `leitura/plano.js`
(plano de leitura), `tarefas/ordem.js` (ordem do Meu dia e trilha "Minha rotina"; colunas Número "Ordem do dia" e "Ordem da rotina" e Texto "Ordem da rotina (dias)" no Notion; regras por dia da semana em `lib/rotina-dias.js`), `tempo/metas.js` (regras das metas e sequências),
`tempo/comparacao.js` (semana × semana, mês × mês) e `tempo/cronometro.js`; `pedal/dados.js` (totais, semanas e sequências do Pedal); `foco/analise.js` (motor de sinais e sugestões do Foco), `foco/pulso.js` (cálculos dos 4 sinais vitais do Pulso),
`foco/faixa.js` (presença hora a hora da Faixa do Dia), `foco/trilha.js` (fila única da Trilha de Hoje) e `foco/acoes.js` (ações concluir/adiar/revisar na trilha);
no Marco C vieram `foco/cadencia.js` (regra de folga das sequências), `foco/mapa.js` (mosaico anual de intensidade) e `foco/tipica.js` (faixas típicas por sinal); no Marco D, `foco/arquivo.js` (memória de 12 meses e exportação fiel à tela).

Regras que valem para todas: os módulos importam `D` e `S` e os alteram por propriedade (`S.aba = "livros"`), e quem precisa
redesenhar chama `renderizar()` (de `estado.js`), que chama o `render()` registrado pelo `main.js`; assim as ações não importam a tela.
Ao criar um arquivo novo em `public/js/`, inclua-o também na lista `ASSETS` do `public/sw.js` e aumente a versão do cache.

### Desempenho nas revisões (intervalo adaptativo)

Em cada revisão você avalia como foi: **😵 Errei · 😓 Difícil · 🙂 Bom · 😎 Fácil**. O intervalo até a próxima depende da nota
(método parecido com o SM-2/Anki, com um fator de **facilidade por assunto**, que começa em 2,5):

| Nota | Próximo intervalo | Facilidade do assunto |
|---|---|---|
| Errei | volta para 1 dia | −0,20 |
| Difícil | ≈ +20% (no mínimo +1 dia) | −0,15 |
| Bom | intervalo × facilidade | não muda |
| Fácil | intervalo × facilidade × 1,3 | +0,15 |

Limites: facilidade entre 1,3 e 3,2; intervalo entre 1 e 365 dias. Revisão feita com atraso e bem avaliada conta o tempo real (até 2× o intervalo).
A nota é pedida ao tocar em **Revisei** (Assuntos e Plano, com a previsão de cada intervalo nos botões), ao concluir o cronômetro de uma
**Revisão** e no registro manual do tipo Revisão. Cada avaliação vira uma sessão do tipo Revisão (o tempo é opcional) e alimenta o card
**Desempenho nas revisões** em Análises (taxa de acerto, distribuição das notas, evolução semanal e assuntos que mais pedem atenção).

**Propriedades novas (opcionais, tipo Número)** — sem elas o app continua funcionando, mas avisa que não consegue guardar o desempenho:

| Base | Propriedade |
|---|---|
| Estudo — Assuntos | `Intervalo (dias)` e `Facilidade` |
| Estudo — Sessões | `Desempenho` (1 = Errei, 2 = Difícil, 3 = Bom, 4 = Fácil) |

Assuntos antigos, sem esses campos, começam pela escada anterior (1, 3, 7, 14, 30, 60, 120 dias) e passam a se adaptar a partir da próxima avaliação.
Marcar o assunto como Dominado encerra as revisões.

A primeira sessão de um assunto agenda a primeira revisão para o dia seguinte. A meta diária de estudo vem da meta de "Estudo" do Tempo
(ou do valor definido na própria aba, guardado no aparelho).

## Qualidade (rodar antes do deploy)

Sem dependências nem build: tudo roda direto no Node.

- **Testes** das regras puras de ordenação (mistura na trilha, delta enviado ao Notion e comparadores) e da exportação para IA (tabelas, somas, períodos, avisos):
  `node --test` (na raiz do projeto; ele acha a pasta `test/` sozinho) — funciona do Node 18 ao atual, sem flags
- **Consistência das colunas** do Notion × `src/colunas.js`: compara as bases reais de produção e de preview, acusa coluna faltante ou de tipo errado (usa a API do Notion com o mesmo token do Worker):
  `NOTION_TOKEN=<token> node scripts/checar-colunas.mjs`

## Novidades mais recentes (v169 · 23/12/2026)

- **Tempo › Tela:** dia sem lançamento não conta mais como zero. Há o botão “Usei zero” e o aviso de dias sem lançar.
- **Dados:** a exportação inclui `tarefas_historico`.
- **v165 a v168:** comparações de tarefas removidas do Foco, Estudo somando Tempo e sessões, e limpeza de código sem uso.

Anteriores (v162 · 19/12/2026):

- **Foco › Faixa típica (v162):** agora mostra Foco, Páginas, **Estudo** e Pedal (saiu Tarefas); o Pulso não mudou.
- **Correção (v161):** o botão “Ver todos” das listas longas da aba Todas (Concluídas antes, Sem data, Próximas) voltou a funcionar.
- **Tarefas › Meu dia e Todas: “☑ Selecionar várias”** — marque várias tarefas e use **Excluir** (com confirmação) de uma vez; no Meu dia há também **Tirar do Meu dia**.
- **“Minha rotina” por dia da semana** — cada dia (segunda, terça…) guarda a sua própria sequência; dia ainda não ordenado herda a ordem geral. Para valer em todos os aparelhos, crie no Notion (base de tarefas) a coluna **Ordem da rotina (dias)**, do tipo **Texto**; sem ela, a ordem fica só neste aparelho.
- **Foco (v159):** removidos os cinco cartões de métricas do topo (Tempo, Leitura, Estudo, Tarefas e Casa, Pedal); a Faixa do Dia continua.

Anteriores (v156 · 18/12/2026):

- **Suíte 100% verde e compatível** — testes rodando do Node 18 ao atual (caiu a antiga exigência de Node 22).
- **Consolidações:** um só planejamento de conclusão (Casa × Tarefas) e um só núcleo de cronômetro (Tempo × Estudo).
- **CSV padronizado** nas exportações e **Foco modularizado** (`main.js`: 1261 → 344 linhas).
- Documentação dividida: o histórico detalhado vive no `CHANGELOG.md`.

### Comandos úteis

```bash
npm test              # testes das regras puras (repetição, ordenação, semanas…)
npm run check:js      # faz o parse de todos os .js entregues aos navegadores
npm run sw:assets     # regenera a lista de assets pré-cacheados no public/sw.js
npm run sw:check      # confere se a lista do SW está atualizada (usado no CI)
npm run build         # (opcional) gera dist/ com bundle por página via esbuild
```

> Guia da versão buildada (publicação no ar): [`DEPLOY.md`](./DEPLOY.md).
>
> Convenção de montagem do conteúdo dinâmico (evita regressões acidentais na edição): [`CONVENCAO-MONTAGEM.md`](./CONVENCAO-MONTAGEM.md).
>
> Guia operacional (rate-limit, telemetria e segredos): [`OPERACOES.md`](./OPERACOES.md).

> Os testes usam o runner embutido do Node (`node:test`) e funcionam do Node 18 em diante, sem dependências.

**Layout:** no celular/tablete há uma coluna; no computador (≥ 900 px) a página ocupa toda a largura e os cartões fluem em colunas contínuas.

---

⚖️ **Licença do conteúdo e visual:** [CC BY-NC 4.0](./LICENSE.md)

📄 **Histórico completo por versão:** [CHANGELOG.md](./CHANGELOG.md)
