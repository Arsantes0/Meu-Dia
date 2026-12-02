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

Revisões espaçadas: a primeira sessão de um assunto agenda a revisão para o dia seguinte; cada revisão feita aumenta o intervalo
(1, 3, 7, 14, 30, 60, 120 dias). Marcar o assunto como Dominado encerra as revisões. A meta diária de estudo vem da meta de "Estudo" do Tempo
(ou do valor definido na própria aba, guardado no aparelho).
