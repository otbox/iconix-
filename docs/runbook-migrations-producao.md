# Runbook: migrations em produção

Como o schema do Postgres de produção muda e o que fazer quando algo dá errado. A regra geral está em [ADR-0006](adr/0006-migrations-typeorm.md). Aqui ficam os procedimentos.

Os comandos rodam **no servidor**, na pasta `DEPLOY_PATH`. Todo `docker compose` manual precisa destas duas variáveis, as mesmas que o deploy exporta, senão o compose não acha a imagem:

```bash
export REGISTRY_IMAGE=iconix
export IMAGE_TAG=<sha curto do commit, o mesmo do job de deploy>
```

## 1. Deploy normal

Nada manual. O job `deploy` (só na `main`) roda `scripts/deploy-remote.sh`:

1. carrega as imagens;
2. faz `pg_dump` em `backups/pre-deploy-<sha>-<data>.dump` (mantém os 7 últimos);
3. aplica as migrations pendentes com a imagem **nova**, antes de trocar os containers;
4. recria os serviços;
5. confere se o backend responde (`GET /`).

Se o passo 3 falhar, o job falha e o backend atual continua no ar: cada migration roda em transação, então o banco fica como estava. Leia o erro no log do job, corrija com uma migration nova e faça o deploy de novo.

Se o passo 5 falhar, os containers novos ficaram no ar sem responder. Veja `docker compose logs backend` e, se for o caso, [volte a versão](#4-voltar-uma-versão).

## 2. Baseline (uma vez só, no primeiro deploy com migrations)

O banco de produção foi criado antes das migrations: ele já tem as tabelas, mas não a tabela `migrations`. O primeiro deploy falha de propósito no passo 3, com `relation "users" already exists`, porque a migration `Baseline` tentaria recriar as tabelas. O baseline marca a `Baseline` como aplicada **sem executá-la**.

Pré-requisito: o schema de produção estar igual ao da `main` de 2026-11-19 (conferido em 2026-11-23, sem diferenças).

1. Faça o merge na `main` e espere o job `deploy` falhar no passo 3. A imagem nova já está carregada no servidor (passo 1).
2. Anote o `<sha>` do job e faça um backup manual:

   ```bash
   mkdir -p backups && chmod 700 backups
   docker compose exec -T db sh -c \
     'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-privileges' \
     > backups/baseline-$(date +%F).dump
   ```

3. Marque a Baseline como aplicada, com a imagem nova:

   ```bash
   docker compose run --rm backend node dist/database/baseline.js
   ```

   Saída esperada: `Baseline marcada como aplicada (nada foi executado no schema).` Em banco sem a tabela `products` ele recusa e sai com erro. Rodar de novo não faz nada.

4. Rode o job `deploy` de novo no GitLab (retry). Agora o passo 3 aplica só o que falta além da Baseline.

Sem acesso SSH, o próprio deploy faz os passos 2 a 4: faça o merge na `main` com `[deploy-baseline]` na mensagem do commit de merge (ou rode o pipeline da `main` com a variável `RUN_BASELINE=1`). O script faz o backup do passo 2 de sempre, roda `baseline.js` e segue para as migrations.

Só faça o baseline em um banco com o mesmo schema da `main` daquela data. Se o schema divergiu, o baseline esconde a diferença: confira antes com um `pg_dump --schema-only` (ver o procedimento da Fase 0 na issue).

## 3. Quando o deploy falha na migration

- O backend antigo segue no ar e o banco não mudou. Não é preciso desfazer nada.
- Corrija a migration ou crie outra, faça o merge e o pipeline roda de novo.
- Nunca edite uma migration que já foi aplicada em algum banco (qa, produção): crie uma nova.

## 4. Voltar uma versão

O `down` das migrations serve para desenvolvimento e revisão. Em produção, prefira avançar com uma migration nova. Se for preciso voltar:

1. **Código:** rode de novo o job `deploy` de um commit anterior da `main`. As imagens antigas ficam no servidor até o `docker image prune` do deploy seguinte.
2. **Schema:** como as migrations são compatíveis com o código anterior (regra abaixo), o backend antigo costuma funcionar com o schema novo. Só desfaça a migration se não funcionar:

   ```bash
   docker compose run --rm backend node node_modules/typeorm/cli.js \
     migration:revert --dataSource dist/database/data-source.js
   ```

   Isso desfaz **uma** migration e pode perder dados (o `down` de colunas e tabelas novas apaga o conteúdo).
3. **Último recurso, restaurar o backup** (apaga o que aconteceu desde o dump):

   ```bash
   docker compose stop backend
   docker compose exec -T db sh -c \
     'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' \
     < backups/<arquivo>.dump
   docker compose up -d backend
   ```

## 5. Regra para escrever migrations: adicionar antes, remover depois

Durante a migration o backend antigo continua atendendo. Então ela não pode quebrar o código que está no ar:

| Mudança | Como fazer |
|---|---|
| Coluna nova | Aceite `NULL` ou dê um `DEFAULT`. Uma coluna `NOT NULL` sem default quebra os `INSERT` do código antigo |
| Renomear coluna | Em deploys separados: crie a nova e copie os dados, mude o código para a nova, só depois remova a antiga |
| Remover coluna ou tabela | Só depois de um deploy que já não a usa |
| Mudar o tipo ou restringir (`NOT NULL`, `UNIQUE`) | Confira antes se os dados existentes aceitam, e trate-os na própria migration |

Um rename feito pelo `synchronize` era um `DROP` mais `ADD`: apagava os dados da coluna. Com migrations, escreva o `RENAME` à mão ou use o padrão acima.
