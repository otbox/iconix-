# QA: ambiente local

Este guia mostra como subir o projeto inteiro com um único comando.

## Pré-requisitos

- Node 24 (versão em `.nvmrc`)
- pnpm 12 (versão em `packageManager` do `package.json`)
- Docker com `docker compose` (v2 ou superior), e seu usuário com permissão para usar o Docker sem `sudo`

## Subir tudo

Na raiz do projeto:

```bash
pnpm qa
```

O comando faz, nesta ordem:

1. Cria os arquivos `.env` (raiz e cada app) a partir dos `.env.example`. Arquivos `.env` já existentes não são alterados.
2. Instala as dependências com `pnpm install`.
3. Sobe os containers do `docker-compose.yml`: Postgres, MinIO, criação do bucket e liberação de leitura pública do bucket. Espera até eles ficarem prontos.
4. Inicia os apps com `turbo run dev`. Para parar tudo, use `Ctrl+C`.

Na primeira execução, o Docker baixa as imagens e pode levar alguns minutos. As execuções seguintes são rápidas.

## Endereços

| Serviço                | Endereço                        |
| ---------------------- | ------------------------------- |
| ERP                    | http://localhost:5174           |
| Catálogo               | http://localhost:5175           |
| PDV (no navegador)     | http://localhost:1420           |
| Backend (API)          | http://localhost:3000/api/v1    |
| PDV Local API          | http://localhost:3001           |
| MinIO (API S3)         | http://localhost:9000           |
| MinIO (console)        | http://localhost:9001           |
| Postgres               | localhost:5432                  |

O PDV sobe como aplicação web em `localhost:1420`. A versão desktop (Tauri) não inicia com `pnpm qa`.

## Login no ERP

O usuário administrador é criado no primeiro boot do backend, somente se ainda não existir nenhum usuário. Os dados padrão estão em `apps/backend/.env`:

- E-mail: `ERP_ADMIN_EMAIL` (padrão `sergio@lojaes.com.br`)
- Senha: `ERP_ADMIN_PASSWORD` (padrão `troque-esta-senha`)

Mudar esses valores depois não altera um usuário que já foi criado. Para trocar, é preciso apagar o banco (veja "Reiniciar do zero").

## Problemas comuns

**"O Docker não está acessível"**
Inicie o serviço do Docker (`sudo systemctl start docker`). Se o erro persistir, confirme que seu usuário está no grupo `docker`.

**Um serviço do compose falhou**
Veja os logs com `docker compose logs <serviço>`, por exemplo `docker compose logs db`. Para ver o estado de todos: `docker compose ps -a`.

**Porta já em uso**
Algum outro processo ocupa a porta (5432, 9000, 3000, 3001, 5174, 5175 ou 1420). Encerre esse processo e rode `pnpm qa` de novo.

**Aviso `JWT_SECRET não definido`**
É esperado em desenvolvimento. O backend sorteia um segredo a cada boot, então as sessões de login são perdidas ao reiniciá-lo.

## Parar e reiniciar

- Parar os apps: `Ctrl+C` no terminal onde o `pnpm qa` está rodando.
- Parar os containers, mantendo os dados: `docker compose stop`.
- Subir de novo: `pnpm qa`.

### Banco criado antes das migrations

O backend não sincroniza mais o schema: as tabelas vêm das migrations (`apps/backend/src/database/migrations`), aplicadas ao subir em desenvolvimento. Um banco local criado antes disso já tem as tabelas, e a primeira migration falha com `relation "users" already exists`. Recomece o banco com o comando abaixo ("Reiniciar do zero").

### Reiniciar do zero

Este comando apaga os dados do Postgres e do MinIO. Use somente quando quiser recomeçar:

```bash
docker compose down -v
```

Depois, rode `pnpm qa`. Para recriar os `.env` com os valores padrão, apague os arquivos `.env` antes (raiz e `apps/*/.env`).
