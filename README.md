# iconix

Monorepo do sistema Iconix: backend de gestão de produtos/dados, uma API local de vendas e três frontends (PDV, ERP, catálogo).

## Como clonar o repositório

```sh
git clone https://gitlab.unicamp.br/si600-2026/turma-a/grupo-a/iconix.git
```

Quando pedir credenciais: use seu RA como `username` e sua senha da DAC como `password`.

## Aplicações

- **Backend** — [apps/backend](apps/backend): NestJS + TypeScript. API principal para gestão de produtos/dados. Conversa com o Postgres (banco principal) e o Google Cloud Storage (armazenamento de imagens de produtos).
- **PDV local API** — [apps/pdv-local-api](apps/pdv-local-api): NestJS + TypeORM + SQLite. Roda localmente junto com o app do PDV (empacotada como sidecar do Tauri) — registra transações de venda em um arquivo SQLite local e sincroniza com o backend principal.
- **PDV** — [apps/pdv](apps/pdv): React + TypeScript + [Tauri](https://tauri.app/), app desktop. Terminal de ponto de venda; conversa com o `pdv-local-api` via HTTP em `localhost`.
- **ERP** — [apps/erp](apps/erp): React + TypeScript (Vite), aplicação web. Painel administrativo — criar/gerenciar produtos, ver dashboards.
- **Catálogo** — [apps/catalog](apps/catalog): React + TypeScript (Vite), app web. Catálogo de produtos voltado ao cliente (navegar por produtos, preços, imagens, descrições).

## Ferramental

[pnpm workspaces](https://pnpm.io/workspaces) + [Turborepo](https://turborepo.com/) para orquestração/cache de tarefas entre todas as aplicações.

## Pré-requisitos

- **Node.js 24** — a versão exata está fixada em [.nvmrc](.nvmrc) (`nvm use` ou `fnm use` já seleciona a certa). Isso não é só preferência: `apps/pdv/scripts/prepare-sidecar.sh` copia o binário do Node da máquina que builda pra dentro do app PDV empacotado — usar versões diferentes entre devs gera builds inconsistentes do PDV.
- [pnpm](https://pnpm.io/) (ative via `corepack enable`) — a versão está fixada em `packageManager` no `package.json` raiz
- Toolchain do Rust (necessária para rodar/buildar o app desktop do PDV com Tauri) — veja [pré-requisitos do Tauri](https://tauri.app/start/prerequisites/)
- [Docker](https://docs.docker.com/get-docker/) + Docker Compose (para o banco de dados local)

## Configuração do banco de dados e armazenamento de objetos

O Postgres e o MinIO são provisionados via Docker Compose. O Postgres sobe um servidor puro — não cria o banco de dados da aplicação nem nenhuma tabela (isso é responsabilidade das migrations do backend, aplicadas quando ele sobe em desenvolvimento). O MinIO é um servidor de armazenamento de objetos compatível com S3, usado localmente como stand-in do Google Cloud Storage (usado em produção pelo backend para as imagens de produtos) — sem precisar de credenciais reais de GCP para desenvolver.

1. Copie o arquivo de env de exemplo e ajuste as credenciais se necessário:

   ```sh
   cp .env.example .env
   ```

2. Suba os serviços:

   ```sh
   docker compose up -d
   ```

3. Confira se está tudo saudável:

   ```sh
   docker compose ps
   ```

O Postgres fica acessível em `localhost:${POSTGRES_PORT}` (padrão `5432`) usando as credenciais do `.env`. Os dados persistem em um volume Docker (`postgres_data`) entre reinicializações.

O MinIO expõe a API S3-compatible em `localhost:${MINIO_PORT}` (padrão `9000`) e um console web em `localhost:${MINIO_CONSOLE_PORT}` (padrão `9001`, login com `MINIO_ROOT_USER`/`MINIO_ROOT_PASSWORD` do `.env`). Um serviço auxiliar (`minio-init`) roda uma vez na subida e cria automaticamente o bucket `MINIO_BUCKET` (padrão `iconix-product-images`) caso ele ainda não exista — não é preciso criar o bucket manualmente pelo console. Os dados persistem em um volume Docker (`minio_data`) entre reinicializações.

Para parar:

```sh
docker compose down       # mantém os dados
docker compose down -v    # também apaga os volumes de dados (Postgres e MinIO)
```

## Variáveis de ambiente

Cada app tem seu próprio `.env.example` — copie para `.env` no diretório do app antes de rodá-lo:

| App | Arquivo | Notas |
|---|---|---|
| raiz | `.env.example` | Credenciais do Postgres e do MinIO para o `docker-compose.yml` |
| `apps/backend` | `.env.example` | `PORT`, `NODE_ENV`, `DB_*` — bate com a instância Postgres da raiz por padrão |
| `apps/pdv-local-api` | `.env.example` | `PORT`, `LOCAL_DB_PATH` (o app PDV sobrescreve `LOCAL_DB_PATH` ao subir a API como sidecar), `BACKEND_URL` e `SYNC_INTERVAL_MS` (envio das vendas ao backend) |
| `apps/pdv` | `.env.example` | `VITE_API_URL` (backend principal, como no ERP) e `VITE_LOCAL_API_URL` — onde encontrar o `pdv-local-api` |
| `apps/erp`, `apps/catalog` | `.env.example` | `VITE_API_URL` — URL base da API (`apps/backend`); para o ERP, veja apps/erp/README.md |

## Banco de dados do backend

`apps/backend` conecta ao Postgres via TypeORM (`@nestjs/typeorm`), configurado através do `ConfigModule`/variáveis de ambiente (ver tabela acima). O schema muda só por migration (`apps/backend/src/database/migrations`); o `synchronize` fica desligado em todos os ambientes ([ADR-0006](docs/adr/0006-migrations-typeorm.md)).

- Em desenvolvimento (`NODE_ENV=development`) o backend aplica as migrations pendentes ao subir. Um banco local criado antes das migrations precisa ser recriado (ver [QA.md](QA.md)).
- Em produção quem aplica é o job `deploy`, com backup antes e antes de trocar os containers ([runbook](docs/runbook-migrations-producao.md)).
- Comandos, na pasta `apps/backend`: `pnpm migration:generate src/database/migrations/<Nome>`, `migration:run`, `migration:revert`, `migration:show` e `migration:verify` (o que o CI roda). Regras de MR no [guia de contribuição](docs/guia-de-contribuicao.md).

## Vendas e estoque no backend

O produto tem `stockQuantity` (unidades, padrão 0), que volta no `GET /api/v1/products` e é corrigido pelo `PATCH /api/v1/products/:id` (inteiro, 0 ou mais). Ele não vai para o catálogo público.

Cada produto também tem um `code`, o código interno que o ERP, o PDV e o catálogo mostram ("#Y5ZQC"). O backend gera esse código no cadastro e ele nunca muda: sai de uma sequência que começa em 1 (`codeNumber`, fora da API), embaralhada com [Sqids](https://sqids.org/) para não mostrar a ordem nem quantos produtos existem (`src/products/product-code.util.ts`; o alfabeto não pode mudar). No boot, o backend gera o código dos produtos que estão sem, como os que já existiam quando a coluna entrou. O `barcode` (EAN-8, UPC-A, EAN-13 ou GTIN-14, com o dígito verificador conferido) é opcional e único: um código repetido dá 409, e texto vazio no `PATCH` apaga o código. O catálogo público recebe o `code`, mas não o `barcode`.

`POST /api/v1/sales` registra uma venda do caixa: numa só transação, grava a venda e os itens e desconta o `stockQuantity` de cada produto.

```json
{
  "id": "6f1c2a3e-8a4b-4c1d-9e2f-0a1b2c3d4e5f",
  "items": [{ "productId": "uuid do produto", "quantity": 2, "unitPrice": 1990 }],
  "paymentMethod": "cash",
  "receivedAmount": 5000,
  "discount": 0,
  "soldAt": "2026-10-05T14:30:00.000Z",
  "operatorId": "uuid do operador"
}
```

- Valores em centavos. O `id` é gerado pelo terminal; `receivedAmount`, `discount` (padrão 0) e `soldAt` (padrão: o momento do envio) são opcionais
- `paymentMethod` (#234): `cash` (dinheiro), `pix` ou `card` (cartão; PROVISÓRIO: sem separar crédito e débito). Cada `unitPrice` é conferido com o preço da forma de pagamento: dinheiro e Pix = `pixPrice`, cartão = `basePrice`. PROVISÓRIO: preço diferente não recusa a venda (uma venda feita sem internet pode chegar com o preço de antes de um reajuste); ela é gravada como foi cobrada e volta com `priceMismatch: true`. `receivedAmount` só vale no dinheiro: no Pix e no cartão ele fica `null`. Forma fora da lista dá 400, sem baixar o estoque
- A venda nunca é bloqueada por falta de saldo: o estoque pode ficar negativo, e os produtos da venda que estão abaixo de zero voltam em `stockWarnings` (`productId`, `name`, `stockQuantity`)
- Resposta 201: `id`, `subtotal`, `discount`, `total`, `paymentMethod`, `receivedAmount`, `priceMismatch`, `soldAt`, `operatorId`, `operatorName`, `items` e `stockWarnings`
- Reenviar o mesmo `id` (retry da sincronização offline) devolve a venda já gravada com 200, sem descontar o estoque de novo
- 400 para quantidade que não é inteira e positiva ou desconto maior que o subtotal; 404, com o id, para produto que não existe
- `operatorId` (#169) é o operador do caixa, da lista do `GET /api/v1/operators` (só os ativos, aberta como o `GET /products`, porque o PDV não tem login). O nome dele é copiado para a venda (`operatorName`), então renomear o operador depois não muda as vendas antigas. É opcional só para as vendas pendentes de antes do operador existir; um id que não existe dá 400, sem gravar nem baixar o estoque. PROVISÓRIO: escolha numa lista, sem senha; a tabela `operators` começa com "Sergio" e "Esposa do Sergio" e, sem tela de cadastro, é mantida direto no banco (`active = false` tira da lista)

`GET /api/v1/sales/:id` devolve uma venda gravada. As duas rotas estão no Swagger (`/docs`). As tabelas `sales` e `sale_items` e a coluna `stockQuantity` vêm das migrations.

## Frontends web (ERP e Catálogo)

`apps/erp` e `apps/catalog` seguem a mesma estrutura: rotas com [React Router](https://reactrouter.com/), layout responsivo (mobile first, com header e área de conteúdo) e CSS Modules. No ERP, a página inicial faz uma chamada de teste ao health check do backend (`GET /`). No catálogo, a página inicial é a vitrine, que busca os produtos em `GET /api/v1/catalog/products`; ele também organiza o código de cada assunto em `src/features/`. Detalhes de rotas e pastas no README de cada app.

Chamadas ao backend passam pelo prefixo `/backend`, que o dev server do Vite repassa para `VITE_API_URL`, removendo o prefixo (`/backend/api/v1/products` → `http://localhost:3000/api/v1/products`). Assim o navegador fala só com a origem do próprio front e não esbarra em CORS. Em produção, o catálogo chama direto a URL de `VITE_API_URL` definida no build (o backend libera o endereço do catálogo em `CORS_ORIGINS`); se ela apontar para esta máquina, como no `.env.example`, o build continua no `/backend`, que o `vite preview` também repassa. Ver o README do catálogo.

## PDV local API

`apps/pdv-local-api` expõe uma pequena API HTTP local (porta padrão `3001`, CORS habilitado) apoiada em um arquivo SQLite local (variável de ambiente `LOCAL_DB_PATH`). O caixa do PDV grava cada venda só nela (`POST /sales`, com os mesmos campos do backend, em centavos), e é ela que manda as vendas ao `POST /api/v1/sales` do backend principal (`BACKEND_URL`): na hora, com tempo curto, e depois por uma fila a cada `SYNC_INTERVAL_MS`, da mais antiga para a mais nova. `GET /sales?synced=false` dá o "N pendente" do caixa e `POST /sales/sync` é o "Reenviar pendentes". Detalhes em [apps/pdv-local-api/README.md](apps/pdv-local-api/README.md) e [apps/pdv/README.md](apps/pdv/README.md).

**Ainda não implementado / decisões em aberto:**
- Busca de catálogo/preço pela API local (cópia do catálogo para vender sem internet). Ainda precisa ser projetada no backend.

### Como é empacotado como sidecar do Tauri

O app PDV sobe o `pdv-local-api` automaticamente como um [sidecar do Tauri](https://v2.tauri.app/develop/sidecar/) — nenhum processo separado pra iniciar manualmente ao rodar `pnpm tauri:dev` / `pnpm tauri:build`. Como o sidecar precisa ser um executável único, e o recurso de single-executable-app do Node não suporta addons nativos (`better-sqlite3` é um), o "binário" do sidecar é na verdade uma cópia renomeada do próprio runtime do Node, acompanhada do JS compilado do app + uma `node_modules` plana como recurso empacotado:

- `apps/pdv/src-tauri/binaries/pdv-local-api-<target-triple>` — uma cópia do `node`, nomeada conforme a convenção de sidecar do Tauri
- `apps/pdv/src-tauri/resources/pdv-local-api/` — `dist/` + uma `node_modules` **plana, sem symlinks** (o copiador de recursos do Tauri não segue symlinks, então a `node_modules` com links do pnpm não pode ser usada diretamente — o `npm install` gera uma árvore real e portável)

Ambos são gerados por `apps/pdv/scripts/prepare-sidecar.sh` (acionado por `pnpm tauri:dev` / `pnpm tauri:build`, ver abaixo) e estão no gitignore — regenere em qualquer máquina que precise buildar/rodar o app PDV. Em tempo de execução, o Rust (`apps/pdv/src-tauri/src/lib.rs`) sobe o sidecar passando o diretório de dados do app como `LOCAL_DB_PATH`, encaminha seu stdout/stderr, e o encerra quando o app fecha (saída normal, ou Ctrl+C/SIGTERM em um terminal de dev — um `kill -9` nunca pode ser interceptado por nenhum processo, então esse caminho ainda deixa o sidecar vazando).

Verificado de ponta a ponta nesta máquina: tanto `pnpm tauri:dev` quanto um `pnpm tauri:build` completo (gerando `iconix-pdv.app`/`.dmg`) sobem o sidecar corretamente e servem `http://localhost:3001` (na época, conferido pelo botão "Call local API" do modelo do Tauri; hoje o caixa do PDV grava as vendas pelo `POST /sales`).

## Como começar

```sh
pnpm install
```

Rodar todos os apps em modo dev:

```sh
pnpm dev
```

Rodar um único app:

```sh
pnpm dev:backend    # API Nest com hot reload
pnpm dev:pdv        # servidor de dev Vite do PDV (navegador) + pdv-local-api juntos
pnpm dev:erp        # servidor de dev Vite do ERP (navegador)
pnpm dev:catalog    # servidor de dev Vite do Catálogo (navegador)
```

`dev:pdv` sempre sobe o `pdv-local-api` junto com o app PDV (via `concurrently`), já que a UI do PDV depende dele estar acessível em `http://localhost:3001`. Para rodar só a API local sozinha: `pnpm --filter pdv-local-api dev`.

Para rodar o PDV como janela desktop nativa via Tauri (requer Rust; builda e sobe o `pdv-local-api` como sidecar automaticamente — ver "PDV local API" acima):

```sh
pnpm tauri:dev
```

Para trabalhar no ERP web com o backend de produtos, siga [o guia do ERP](apps/erp/README.md). O frontend inicia com `pnpm dev:erp`; Docker e backend são executados separadamente.

Buildar tudo:

```sh
pnpm build
```

Buildar o pacote desktop do PDV:

```sh
pnpm tauri:build
```

Buildar o ERP web: `pnpm build:erp`.

Lint / formatação / testes:

```sh
pnpm lint           # oxlint, por app (cada app tem seu próprio .oxlintrc.json)
pnpm format:check   # Prettier, repo inteiro (só checa)
pnpm format         # Prettier, repo inteiro (corrige)
pnpm test
```

## Qualidade de código e contribuição

O fluxo de branches, commits, Issues/MRs e as convenções de código (nomes, tratamento de erros, tamanho de MR, etc.) estão documentados em [docs/guia-de-contribuicao.md](docs/guia-de-contribuicao.md) — leia antes de abrir sua primeira MR.

Lint (**oxlint**) e formatação (**Prettier**) são padronizados em todos os apps e rodam no CI (`pnpm lint` / `pnpm format:check`, ver [.gitlab-ci.yml](.gitlab-ci.yml)). Cada app mantém seu próprio `.oxlintrc.json` (regras diferem entre apps Node e apps React/Vite); a configuração do Prettier é única na raiz ([.prettierrc](.prettierrc)), já que formatação não varia por app.

### Hook de pre-commit

`pnpm install` configura automaticamente (via `prepare`, sem husky) um hook nativo do git que roda antes de cada commit — só nos arquivos staged, então é rápido. Ele bloqueia o commit se encontrar:

- **Segredos**: nomes de arquivo típicos de credencial (`.env`, `.pem`, `.key`, `id_rsa`, `credentials.json`) ou padrões conhecidos no conteúdo (chave AWS, token do GitHub/Slack, cabeçalho de chave privada, atribuições tipo `password = "..."`)
- **Lint/formatação**: os mesmos `oxlint`/Prettier do CI, mas só nos arquivos que você alterou

Implementação: [.githooks/pre-commit](.githooks/pre-commit) + [scripts/precommit.mjs](scripts/precommit.mjs) — puro Node, sem dependência extra. O hook **checa, não corrige automaticamente**: se bloquear por formatação/lint, rode `pnpm format` / `pnpm lint` e adicione de novo. `git commit --no-verify` pula o hook — evite, é exatamente a checagem que o guia (§12, §13) pede.

### Análise de qualidade com SonarQube (local)

A análise de cobertura e qualidade roda na sua máquina, contra um SonarQube local (sem job no CI). Requer **Docker** em execução.

#### 1. Subir o SonarQube

```bash
docker run -d --name sonarqube -p 9100:9000 sonarqube:community
```

Acesse **http://localhost:9100** e entre com `admin` / `admin`. Na primeira vez, o SonarQube pede para trocar a senha. Se o container já existir e estiver parado, use `docker start sonarqube`.

#### 2. Criar o projeto e gerar o token

1. Em **Projects → Create project → Manually**, use a chave `iconix` e o nome `iconix`.
2. Na etapa de método de análise, escolha **Locally** e gere um **Project Analysis Token** (o valor começa com `sqp_`). Ele só dá acesso ao projeto `iconix`.
3. Defina uma validade para o token. Copie o valor na hora, porque ele não aparece de novo.

Não use um token de usuário ou de administrador para isso. Não grave o token em arquivos do repositório.

#### 3. Rodar a análise

A partir da raiz do repositório:

```bash
SONAR_TOKEN=sqp_... pnpm sonar:local
```

O comando:

1. Confere se `SONAR_TOKEN` está definida (falha antes de rodar os testes se não estiver).
2. Roda os testes de todos os apps com cobertura (`pnpm test:cov`). Isso leva vários minutos.
3. Junta os relatórios lcov dos apps em `coverage-reports/lcov.info` (`scripts/sonar-merge-lcov.mjs`).
4. Envia a análise pelo sonar-scanner via Docker (`scripts/sonar-local.mjs`), para `http://localhost:9100` por padrão. Para outro endereço, defina `SONAR_HOST_URL`.

Ao final, o log mostra `ANALYSIS SUCCESSFUL` com o link do dashboard. O servidor leva alguns instantes para processar o relatório.

Para enviar só a análise, sem rodar os testes de novo, use `node scripts/sonar-local.mjs` depois de já ter rodado `pnpm test:cov` e `pnpm sonar:lcov`.

#### Problemas comuns

- **`401 Unauthorized`:** o token está errado, foi revogado ou expirou. Gere outro.
- **`Docker` não encontrado ou daemon parado:** inicie o Docker e rode de novo.
- **Projeto não encontrado:** confira se a chave do projeto é exatamente `iconix`.
- **Cobertura em 0%:** o `coverage-reports/lcov.info` não foi gerado ou os testes falharam. Rode `pnpm test:cov` e veja o erro.

A configuração da análise (fontes, exclusões e caminhos de cobertura) fica em [sonar-project.properties](sonar-project.properties).

## Estrutura do projeto

```
iconix/
├── apps/
│   ├── backend/        # API NestJS — gestão de produtos/dados, Postgres + GCS
│   ├── pdv-local-api/  # NestJS + SQLite — registro de vendas local, empacotado como sidecar do PDV
│   ├── pdv/            # React + Tauri — app desktop de ponto de venda
│   ├── erp/            # React (Vite) — painel administrativo web
│   └── catalog/        # React (Vite) — catálogo de produtos voltado ao cliente
├── docs/
│   └── guia-de-contribuicao.md  # fluxo de branches/commits/MRs, convenções de código
├── docker-compose.yml  # instâncias do Postgres e do MinIO (dev local)
├── .env.example
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```
