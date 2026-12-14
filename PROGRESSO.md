# PROGRESSO — Projeto Foco (Plano de fases)

Formato por fase, conforme o plano do Marco A. Estado atual: **Marco A em andamento**.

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
