# Operações — Meu Dia (receitas de produção)

Procedimentos para manter o app no ar na **Cloudflare (Workers)** que dependem de painéis externos ao repositório. Este documento existe para que essas etapas tenham um passo-a-passo único e verificável. Nenhum deles altera o código do site.

> Referência: Service Worker **v206** · aplica-se às versões anteriores desta linha.

---

## 📌 Mapa rápido

| # | Receita | Quando usar | Onde mexer |
|---|---------|-------------|------------|
| R1 | Rate-limit na Cloudflare (camada extra contra força bruta) | Uma vez; ajuste fino depois | Painel Cloudflare (Rate-Limiting Rules) |
| R2 | Analytics Engine (opcional, privacy-first) | Se quiser enxergar exceções contadas no servidor | Dataset no painel + `wrangler.jsonc` + deploy |
| R3 | Rotação de segredos | Suspeita de vazamento, troca de senha/portador ou revisão | CLI `wrangler secret` (ou painel → Secrets) |

---

## R1 · Rate-limit na Cloudflare (complemento ao anti-brute-force interno)

O app já limita **5 tentativas de login com erro por IP a cada 10 minutos** (no Worker, com Workers KV no binding `RATE_KV` — ver `src/auth.js`). Para blindagem adicional — incluindo tráfego volumétrico que nem deveria chegar à lógica da aplicação — crie a regra espelhada no painel:

### Passo a passo (painel Cloudflare)

1. Abra o dashboard do **zone** (domínio) que serve o app.
2. Procure por **“Rate-Limiting Rules”** (fica sob *Security › WAF* no layout atual do painel; o nome pode variar conforme o plano) e crie uma regra chamada `login-api-limite`.
3. Na condição, use a expressão abaixo (mede POSTs de login por IP):

   ```text
   (http.request.uri.path eq "/api/auth" and http.request.method eq "POST")
   ```

4. Teto recomendado: **8 requisições / 60 segundos por IP**; ação: **Block** (bloqueia por ~10–15 min após estourar). *Prefira “Block” a “Challenge”: o app fala JSON puro e um captcha quebra a experiência.*
5. Salve com a regra **enabled**. Opcional: crie outra parecida, mais generosa, para todos os caminhos `/api/*` (ex.: 300 req/min/IP), se quiser um teto geral.

### Verificação rápida

Dispare algumas requisições erradas seguidas de um IP de teste e confirme o bloqueio pelo retorno HTTP (o limite interno do app responde 429; a regra da Cloudflare, 403):

```bash
for i in $(seq 1 12); do curl -sS -o /dev/null -w "%{http_code}\n" \
  -X POST https://SEU-DOMINIO/api/auth -H 'Content-Type: application/json' \
  -d '{"senha":"incorreta"}'; done
```

### Observações

- As camadas são independentes: mesmo sem a regra na Cloudflare, o app mantém os próprios 5/10min. A regra apenas evita gasto de quota/CPU com abuso antes do Worker processar.
- Monitore as primeiras 24h: redes corporativas/NAT compartilham IP e podem bater no teto legítimamente — ajuste para cima se aparecer falso positivo.

---

## R2 · Analytics Engine (opcional)

Objetivo: contar ocorrências anonimizadas para descobrir um problema antes que ele vire reclamação. **Já integrado e não obrigatório**: sem o binding configurado, o endpoint responde normalmente e nada é persistido.

### Como funciona hoje

- O navegador reporta até **6 eventos por carregamento de página** para `POST /api/eventos`; os tipos atuais são `erro_script` (exceção JavaScript, com a mensagem truncada) e `fim_pendencias` (fila de sincronização ainda pendente ao fechar a aba).
- **Nunca** saem IP, conteúdo dos dados ou URLs com parâmetros; respeita `DoNotTrack`/Global Privacy Control.
- No servidor (`src/rotas/observabilidade.js`), o evento só é gravado se existir o binding `ANALYTICS_ENGINE` — via `writeDataPoint`, com `tipo` e `onde` como strings (blobs). O endpoint sempre devolve sucesso discreto; o app nunca depende dele.

### Ativar (checklist)

1. No painel Cloudflare, crie um dataset do **Analytics Engine** (fica em *Workers & Pages*), ex.: `meu-dia-analytics`.
2. Aponte o binding para ele no `wrangler.jsonc`:

   ```jsonc
   {
     // ... demais chaves ...
     "analytics_engine_bindings": [
       { "name": "ANALYTICS_ENGINE", "dataset": "meu-dia-analytics" }
     ]
   }
   ```

3. Publique pelo fluxo normal (build + deploy — ver `DEPLOY.md`). Não há mudança de código a fazer: o uso já existe no Worker.
4. Consulte no painel (aba de SQL do Analytics Engine), por exemplo os tipos contados nos últimos 7 dias:

   ```sql
   SELECT blob_0 AS tipo, count() AS total
   FROM 'meu-dia-analytics'
   WHERE timestamp >= now() - INTERVAL 7 DAY
   GROUP BY tipo ORDER BY total DESC LIMIT 20;
   ```

### Desativar (se mudar de ideia)

Remova (ou comente) o bloco `analytics_engine_bindings` do `wrangler.jsonc` e publique. O endpoint volta ao modo silencioso e nenhum outro comportamento muda. ⚠️ Confira a tabela de preços/franquias do serviço no painel antes de mantê-lo ativo.

---

## R3 · Rotação de segredos

### Inventário (o que importa girar)

| Segredo | Serve para | Observações |
|---|---|---|
| `NOTION_TOKEN` | Integração com o Notion (lê/escreve nas bases) | Coração dos dados; troca rápida e indolor |
| `SENHA` | Senha de acesso do app | Se `TOKEN_SECRET` existir, trocá-la **não** desconecta ninguém¹ |
| `TOKEN_SECRET` | Chave HMAC que assina o cookie de sessão | Girar = invalidar TODAS as sessões (útil pós-suspeita) |
| `RATE_KV` | Binding do KV do anti-brute-force | Não é segredo em si — o id do namespace fica no `wrangler.jsonc` |

¹ Desenho proposital: com `TOKEN_SECRET` definido, ele é a chave das sessões; sem ele, a `SENHA` é usada como chave (trocar passa a deslogar todos — válvula de emergência). Mantenha `TOKEN_SECRET` preenchido (valor longo, 32+ bytes aleatórios).

### Procedimento padrão (serve para qualquer um deles)

Pré-requisitos: Wrangler CLI autenticado (`wrangler login`) e um cofre/note segura para o valor novo.

1. **Gere/confirme o novo valor antes de começar.** Para o Notion: crie o token novo primeiro. Guarde o valor em local seguro (nunca em chat/print).
2. **Registre o valor atual mascarado** (ex.: `nt…4f3b`) para auditoria e planeje o rollback.
3. **Suba o novo valor** (CLI preferida — lê do stdin, não deixa rastro no histórico):

   ```bash
   printf '%s' '<valor-novo>' | wrangler secret put NOTION_TOKEN
   # alternativa interativa / outros segredos:
   wrangler secret put SENHA        # ou TOKEN_SECRET
   ```

   No painel: *Workers › seu worker › Settings › Secrets and variables → Add a secret*.
4. **Fumaça (2 min):** abrir o site, fazer login, conferir Tempo/Estudo/Tarefas carregando e salvar um registro pequeno. Acompanhe os logs nas próximas horas.
5. **Rollback se algo der errado:** restaure o valor anterior (`wrangler secret rollback NOTION_TOKEN`, ou repita o passo 3 com o valor antigo). Sessões assinadas com a chave antiga param de valer — os dados permanecem intactos.

### Notas específicas

- **Notion** — confirme que a integração continua **membro dos mesmos workspaces/fontes de dados** antes de finalizar; valide no site; só então revogue o token antigo (*My Integrations* → regenerate/revoke).
- **TOKEN_SECRET** — giro deliberado é o jeito correto de “deslogar tudo” após incidente; combine com troca de `SENHA`.
- **SENHA** — trocar quando alguém deixar de precisar de acesso ou houver suspeita; avise os demais usuários.
- **Local** — mantenha `.dev.vars` fora do Git e jamais escreva segredos reais em commits, mensagens ou prints.

---

## Anexo A — Diagnóstico em 30 segundos (CI vermelha)

Se o `npm test` falhar com “Process completed with exit code 1” (na CI ou localmente), capture apenas o essencial:

```bash
node -v                                        # qual runtime executou o teste
npm test 2>&1 | tee /tmp/meudia-test.log       # roda guardando tudo
grep -E "^not ok|^# fail" /tmp/meudia-test.log # as linhas que importam
```

Na GitHub Actions: abra o job vermelho → step **“Testes”** → copie as linhas `not ok …` e o número do Node da matriz (“Verificar (Node 18)” / “(Node 24)”). Com isso a causa é localizada sem retrabalho — mesmo caso de diagnósticos anteriores nesta linha: um deles era WebCrypto indisponível no Node 18 e foi resolvido com o bootstrap padrão do projeto.

---

*Mantido junto do projeto porque estas etapas dependem de painéis externos (Cloudflare/Notion) que não cabem num repositório.*
