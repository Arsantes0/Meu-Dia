# Publicação em produção — Meu Dia (versão buildada)

Este guia cobre a publicação da **versão buildada** do site (JavaScript empacotado por página):
menos requisições, arquivos menores e CSS minificado. O modo sem build (servir `public/` direto)
continua suportado para desenvolvimento — nada nele muda.

## Requisitos

- Node.js 20 ou superior.
- Uma única instalação local para o gerador de pacotes: `npm install --save-dev esbuild`
  (o esbuild é só ferramenta de compilação; **não** entra como dependência de runtime).
- Nenhuma outra dependência: testes e checagens rodam apenas com o Node.

## Antes de publicar

```bash
npm test              # suíte completa (node:test)
npm run check:js      # parse de sintaxe de todos os JS entregues aos navegadores
npm run sw:check      # confere se todo arquivo referenciado está na lista pré-cached do Service Worker
```

## Gerar o pacote

```bash
npm run build         # gera dist/public
```

O que acontece dentro (definido em `scripts/build.mjs`):

1. Cópia de todos os assets (HTML/CSS/imagens/manifest/fontes) para `dist/public`;
2. Minificação do CSS;
3. Um bundle IIFE por página (sem hash nos nomes — saída determinística, cache do Service Worker estável);
4. Regeneração da lista de pré-cache do Service Worker **já dentro** de `dist/`, apontando para os arquivos gerados.

Observações:

- `public/` continua intocado (é a sua fonte de desenvolvimento);
- `dist/` não vai para o Git (está no `.gitignore`);
- se você mudar qualquer arquivo público, lembre-se de subir também a versão do Service Worker
  (`public/sw.js`, constante `V`) seguindo a convenção do projeto.

## Publicar

Aponte o serviço estático para **`dist/public`**:

- Cloudflare Pages/Workers: diretório de ativos = `dist/public`;
- Netlify, Vercel ou outro host: publique exatamente essa pasta como raiz do site.

O Worker em si (`src/`) segue sendo implantado normalmente pelo wrangler — o build muda
apenas a entrega dos assets estáticos.

## Depois de publicar

- Abra o painel e confira no console (Application → Service Workers) que a versão subiu;
- Navegue pelas páginas (Foco, Tarefas, Casa, Tempo, Leitura, Estudo, Pedal, Dados) para forçar a busca de versões novas;
- Faça uma gravação rápida para confirmar sincronização;
- Em aparelhos já instalados, a atualização chega pela própria faixa “Nova versão disponível”.
