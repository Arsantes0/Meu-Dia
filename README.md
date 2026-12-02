# Gerente-de-tempo

## Capas dos livros (Leitura)
Toque na capa de um livro (ou use "Capa (opcional)" ao adicionar) para enviar uma imagem. O app reduz a foto no aparelho
(JPEG, lado maior de 480 px), envia para `PUT /api/livro/capa` e o Worker grava como **capa (cover) da página do livro no Notion**
usando a API de envio de arquivos (`/v1/file_uploads`). A imagem é servida por `GET /api/capa?id=...` (exige login e fica em cache no aparelho).
Nenhum binding novo é necessário. A integração do Notion precisa ter permissão de editar conteúdo nas páginas dos livros.
