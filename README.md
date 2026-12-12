# Gerente-de-tempo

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

## Casa (/casa)
Página das **tarefas domésticas**, com três abas: **Hoje** (atrasadas, vence hoje, concluídas hoje e, recolhidos, próximos 7 dias, mais adiante e sem data),
**Cômodos** (um bloco por cômodo, com a barra do ciclo, o que está atrasado e o % em dia) e **Todas** (lista única com filtros por cômodo e por situação:
atrasadas, nunca feitas, repetem, pontuais). Dá para criar, concluir (com desfazer), pular, editar e excluir.

Não usa base nova: lê a mesma base "Tarefas unificadas" (`DB_TAREFAS`) e as mesmas rotas `/api/tarefas/*`, e mostra só as linhas com **Tipo = "Doméstica"**
(sem diferenciar maiúsculas e acentos). Tarefas criadas por aqui já saem com esse tipo e com os **Cômodos** informados (os de sempre ficam como sugestão: Cozinha, Sala, Quarto,
Banheiro, Lavanderia, Quintal, Garagem, Varanda, mais os que já existem na base). As tarefas "Doméstica" **não aparecem** na página de Tarefas (nem em Manutenção, Análises e Meu dia): ficam só em Casa. O formulário de manutenção das Tarefas usa o tipo "Manutenção" por padrão.
Para trocar o nome do tipo, mude `TIPO` em `public/js/casa/main.js`.

## Estudo (/estudo)
Página com quatro abas: **Estudar** (cronômetro, registro manual, últimos 7 dias, tempo por matéria), **Assuntos** (progresso por matéria e por status),
**Plano** (revisões pendentes, calendário de 14 dias e prazos com o ritmo necessário) e **Análises** (janela de 14/30/90 dias ou tudo: tempo total, média, dias ativos,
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
(`DELETE /api/pedal`). A meta semanal (km) e a meta de minutos ficam na configuração geral (linha `__config__`, campos
`pedal.semanaKm` e `pedal.semanaMin`), configuráveis pela rota `POST /api/pedal/meta`. As Análises mostram evolução semanal,
ritmo por tipo de pedal, percepção, recordes e consistência — sempre ignorando dias sem registro nas médias.

## Foco (/foco)

Página **somente leitura** que reúne Tarefas, Tempo, Leitura, Estudo e Pedal num diagnóstico único: pontos fortes, pontos de atenção
e ações sugeridas para hoje, esta semana e este mês. Cada área mostra seus números reais (sem opinião) e o motor de regras
(`public/js/foco/analise.js`) é conservador: só afirma o que os dados suportam e avisa quando faltam dados. Consome apenas os GETs
existentes (`/api/tudo`, `/api/estudo`, `/api/tarefas/dados`, `/api/pedal`); nada é gravado daqui e nenhuma base nova é necessária.

## Sugestões (Tarefas → aba Sugestões)

Uma aba para anotar **melhorias que você quer fazer no site** ("corrigir X", "adicionar Y"). Cada sugestão fica salva na sua conta, dentro da configuração geral (`__config__` no Notion), com status (ativa/concluída) e data. As **ativas** podem ser exportadas de uma vez em Markdown ou copiadas para colar direto na conversa com a IA. Limites confortáveis: ~2 mil caracteres por sugestão e até 300 itens — quando a lista crescer demais, exporte e apague as que já foram implementadas.

## Dados para IA (/dados)
Página para **exportar tudo o que o site guarda** (Tempo, Leitura, Estudo, Tarefas e Casa) em arquivos prontos para uma IA analisar (Gemini, ChatGPT, Claude etc.).
Acesso pelo botão **Exportar dados** no rodapé de Tarefas, Casa, Leitura e Estudo, e por **Exportar dados para IA** nas Análises do Tempo.
Escolha as áreas e o período (todo o histórico, último ano, 6 meses, 90 ou 30 dias), toque em **Preparar dados** e use uma das saídas:

| Saída | Conteúdo |
|---|---|
| **Arquivo único (.md)** / **Copiar texto** / **Compartilhar…** | LEIAME para a IA + todas as tabelas em CSV + metas, num só texto. É o caminho mais simples: anexe o arquivo (ou cole o texto) na conversa. |
| **Planilhas (.zip)** | Um CSV por tabela, `configuracao.json`, `dados-completos.json` e o `LEIAME-para-IA.md`. Melhor para IAs com análise de dados/código (gráficos e contas). |

Tabelas geradas: `tempo_registros` (um lançamento por linha), `tempo_diario` (todos os dias do período, com zeros, metas efetivas de cada dia e limite de Tela; é a base do gráfico de 14 dias, do mapa de calor e da média por dia da semana),
`tempo_semanal` e `tempo_mensal` (soma por categoria, dias ativos e "vezes" que a meta foi batida), `leitura_livros`, `leitura_sessoes`, `estudo_assuntos`, `estudo_sessoes` e `tarefas` (com a área Casa/Tarefas, situação e dias de atraso calculados).
O LEIAME explica cada coluna, o fuso (Brasília), a semana de domingo a sábado, o papel da Tela (limite, fora do total), as leituras com minutos estimados e as limitações (Tarefas e Casa guardam só a última conclusão; as sessões de Estudo vêm dos últimos ~400 dias).

A página só **lê** (GET nas rotas que o site já usa: `/api/tudo`, `/api/estudo`, `/api/tarefas/dados`; não há rota nova no Worker) e monta os arquivos no próprio aparelho: nada é enviado a nenhuma IA a partir do site.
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
    tarefas.js       // /api/tarefas/* (usado por /tarefas e /casa)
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

  casa/
    main.js            // página Casa (tarefas domésticas por cômodo), módulo único
```

Cada página acrescenta o que é só dela: `estudo/revisao.js` (regra das revisões espaçadas, sem DOM), `leitura/plano.js`
(plano de leitura), `tarefas/ordem.js` (ordem do Meu dia e trilha "Minha rotina"; colunas Número "Ordem do dia" e "Ordem da rotina" no Notion), `tempo/metas.js` (regras das metas e sequências),
`tempo/comparacao.js` (semana × semana, mês × mês) e `tempo/cronometro.js`; `pedal/dados.js` (totais, semanas e sequências do Pedal); `foco/analise.js` (motor de sinais e sugestões do Foco).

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
  `node --test` (na raiz do projeto; ele acha a pasta `test/` sozinho. `node --test test/` não funciona no Node 22) — requer Node 22+ (em versões anteriores: `node --experimental-require-module test/*.test.mjs`)
- **Consistência das colunas** do Notion × `src/colunas.js`: compara as bases reais de produção e de preview, acusa coluna faltante ou de tipo errado (usa a API do Notion com o mesmo token do Worker):
  `NOTION_TOKEN=<token> node scripts/checar-colunas.mjs`
## Novidades desta versão (v73)

- **Fila de reenvio automática**: gravações perdidas por rede ou servidor ficam guardadas no aparelho (IndexedDB em `public/js/lib/fila-sync.js`) e são tentadas sozinhas quando a conexão volta. Cada operação carrega uma chave de idempotência (`X-Idempotencia-Key`); o Worker memoriza a primeira resposta em `src/idempotencia.js` e nunca executa duas vezes a mesma alteração.
- **Lembretes e alarmes com o app fechado**: os horários passam a viver no Service Worker (timers persistentes, `showNotification` com `tag`, badge com nº de pendências e abertura no link certo). A ponte está em `public/js/lib/agenda.js`; o painel ganhou o botão "Testar notificação". No cronômetro, há WakeLock opcional (“manter a tela acesa”) enquanto a contagem corre. Limitação honesta: Android suspende o navegador; iOS impõe regras próprias — mantenha o `.ics` como rota alternativa para a agenda do celular.
- **Atualização visível de PWA**: o aviso “Nova versão disponível” aparece sozinho (evento `controllerchange` + checagens periódicas) e oferece recarregar. A lista de assets do SW passa a ser gerada no build (abaixo).
- **Abas acessíveis por teclado**: navegação com setas, Home e End (roving tabindex), `aria-controls` ligando aba ↔ painel e link “Pular para o conteúdo”.
- **CI mínimo** (GitHub Actions): roda `npm test`, `npm run check:js` e `npm run sw:check` nos pushes e PRs.
- **Ícones maskable dedicados** (`icon-maskable-192.png` / `icon-maskable-512.png`) no manifesto, para o fluxo de instalação no Android.

### Comandos úteis (Node 22+)

```bash
npm test              # testes das regras puras (repetição, ordenação, semanas…)
npm run check:js      # faz o parse de todos os .js entregues aos navegadores
npm run sw:assets     # regenera a lista de assets pré-cacheados no public/sw.js
npm run sw:check      # confere se a lista do SW está atualizada (usado no CI)
npm run build         # (opcional) gera dist/ com bundle por página via esbuild
```

> Observação: `test/ordem-core.test.mjs` usa `describe`/`it` do `node:test` (Node 22+). Em Node 18 acusa ausência desses exports — é limitação do ambiente, não do projeto.

**Layout:** no celular/tablete há uma coluna; no computador (≥ 900 px) a página ocupa toda a largura e os cartões fluem em colunas contínuas.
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

