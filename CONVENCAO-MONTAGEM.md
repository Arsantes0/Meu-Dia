# Convenção de Montagem — Conteúdo Dinâmico (Meu Dia)

> Objetivo: toda peça que monta ou atualiza conteúdo na tela deve seguir estas regras. Elas evitam as regressões acidentais mais comuns (elementos duplicados, listeners acumulados, textos técnicos escapando para a interface, foco perdido). Vale para novas funções e para edições nas existentes.

## 1. Um ponto, uma montagem
- Cada peça dinâmica tem **uma única função responsável pela montagem** (ex.: `marcadorZerar()` no banco de horas, `montarResumo()`, o carimbo do cabeçalho). Quem usa chama essa função; ninguém recomposição HTML por conta própria.
- Constantes de apresentação (classes, cores internas) ficam junto ao componente, não espalhadas.

## 2. Montagem idempotente (trocar sem acumular)
- Antes de inserir conteúdo novo num container, limpe-o (`replaceChildren()` ou esvaziar antes do append). Renderizar duas vezes não pode gerar dois cards.
- Listeners: prefira **delegação** (um ouvinte no pai estável) ou registre uma única vez. Ao destruir/substituir um componente, garanta que os seus listeners saem junto.

## 3. Escape sempre (dados do usuário nunca são HTML)
- Texto livre digitado pelo usuário (notas, títulos, nomes) entra via `textContent` ou helper de criação (`h(...)`); jamais por concatenação crua em `innerHTML`.
- Atributos derivados (`data-bg`, `aria-label`) recebem **valores controlados** (paletas internas, rótulos fixos), nunca trechos de entrada crus.

## 4. Estado primeiro, DOM depois
- Fonte da verdade é o objeto de estado (`S`, `D`); o DOM é apenas reflexo. Não leia estado de volta do DOM para decidir lógica.
- Atualizações passam por um caminho conhecido: mudam o estado → remontam o trecho afetado.

## 5. Acessibilidade faz parte da montagem
- Blocos novos ganham landmark/label (`role`, `aria-label`) quando forem regiões ou grupos.
- Listas usam `<ul>/<li>`; ícones decorativos levam `aria-hidden="true"`; avisos de estado usam `aria-live` discreto. O skip-link (`Pular para o conteúdo`) continua funcionando em todas as páginas.

## 6. Tempo e atualização centralizados
- Rótulos de hora/“atualizado às” saem **sempre** do ponto único (`window.marcarAtualizacao()`), chamado após leituras bem-sucedidas. Não crie relógios paralelos dentro de componentes.

## 7. Conviver com o cache condicional
- Leituras podem responder **304 (Not Modified)**: reaproveite a última resposta guardada em vez de exigir recarga total; nunca assuma que todo GET traz JSON novo.

## 8. Checagem antes de publicar
- `npm test`, `npm run check:js` e `npm run sw:check` verdes (é o mesmo trio que roda na CI).
- Conferir diff do que mudou; ao aplicar pacotes em sequência, manter a ordem indicada e nunca misturar versões intermediárias.
