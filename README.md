# Gerente-de-tempo

## Capas dos livros (Leitura)
Toque na capa de um livro (ou use "Capa (opcional)" ao adicionar) para enviar uma imagem. O app reduz a foto no aparelho
(JPEG, lado maior de 480 px), envia para `PUT /api/livro/capa` e o Worker grava como **capa (cover) da página do livro no Notion**
usando a API de envio de arquivos (`/v1/file_uploads`). A imagem é servida por `GET /api/capa?id=...` (exige login e fica em cache no aparelho).
Nenhum binding novo é necessário. A integração do Notion precisa ter permissão de editar conteúdo nas páginas dos livros.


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
