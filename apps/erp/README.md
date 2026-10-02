# ERP web

Painel administrativo do Iconix (React + TypeScript + Vite). O ERP roda no navegador; somente o PDV usa Tauri.

## Desenvolvimento do frontend

Na raiz do projeto:

```sh
pnpm install
cp apps/erp/.env.example apps/erp/.env
pnpm dev:erp
```

Abra http://localhost:5174/produtos/novo. Não são necessários Rust ou Tauri. O comando inicia somente o frontend, sem subir o backend ou Docker. A porta é fixa para coincidir com o CORS de desenvolvimento do backend.

## Backend de referência e Docker

O cadastro segue o [MR !12](https://gitlab.unicamp.br/si600-2026/turma-a/grupo-a/iconix/-/merge_requests/12), branch `feat/gerenciamento-de-produtos`. Enquanto esse MR não for integrado, execute esse backend em um checkout separado para não misturar suas alterações com este MR de frontend:

```sh
git fetch origin feat/gerenciamento-de-produtos
git worktree add --detach ../iconix-backend origin/feat/gerenciamento-de-produtos
cd ../iconix-backend
pnpm install
cp .env.example .env
cp apps/backend/.env.example apps/backend/.env
docker compose up -d
pnpm dev:backend
```

Antes de iniciar, confira as credenciais nos arquivos locais: `DB_USERNAME`, `DB_PASSWORD` e `DB_NAME` do backend precisam coincidir com `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` do Docker. O Compose fornece Postgres e MinIO; a API NestJS roda separadamente. Use somente uma instância dos serviços nas portas 5432, 9000 e 9001.

O MinIO precisa conter o bucket definido em `STORAGE_BUCKET` (padrão `iconix-product-images`), com leitura pública dos arquivos para as imagens aparecerem. Caso o Compose dessa branch não tenha inicialização de bucket, configure-o no console http://localhost:9001. As credenciais e os endereços de armazenamento pertencem ao backend e nunca devem ser colocados no frontend.

Confira a API em http://localhost:3000/docs. No checkout do frontend, `apps/erp/.env` usa `VITE_API_URL=http://localhost:3000` (sem `/api/v1` no final). Reinicie o Vite após alterar esse arquivo. A página inicial do ERP mostra o estado da conexão.

Este MR não muda o backend. O backend que ainda está na branch principal pode ter um contrato anterior; use o MR !12 para testar o cadastro.

## Contrato do cadastro

`POST /api/v1/products` recebe `multipart/form-data`. O navegador define automaticamente o `Content-Type` e o boundary do `FormData`.

| Campo | Regra |
| --- | --- |
| `name` | Obrigatório, até 150 caracteres |
| `category` | Enviada sempre; `Outros` é o padrão, podendo ser alterado no formulário |
| `sellingPrice` | Obrigatório, inteiro positivo em centavos |
| `costPrice` | Opcional, inteiro em centavos maior ou igual a zero; vazio é omitido |
| `description` | Opcional, até 2.000 caracteres |
| `image` | Obrigatória; JPEG, PNG ou WebP, até 5 MB |

O campo de código de barras fica preparado e desabilitado na tela; `barcode` não é enviado nem declarado na resposta da API até o backend suportá-lo. O antigo campo `price` também não é enviado. Produtos novos ficam ativos no catálogo por padrão.

## Backend hospedado futuramente

Troque `VITE_API_URL` pela URL HTTPS do backend. Em desenvolvimento, o proxy do Vite encaminha `/backend/*` para esse endereço. O build web usa a URL diretamente; a equipe do backend deve permitir a origem do ERP em `CORS_ORIGINS`.

```sh
pnpm build:erp
pnpm preview:erp
```

O build fica em `apps/erp/dist`. Configure o servidor web para servir `index.html` nas rotas do frontend (`/produtos/novo`, por exemplo). As variáveis `VITE_*` são públicas e incorporadas ao build: não use segredos e gere um novo build quando mudar a URL. Sem `VITE_API_URL`, o build usa `/backend`, que deve ser encaminhado à API por um proxy reverso na hospedagem. O preview não substitui um servidor de produção.

## Rotas e validação

| Caminho | Página |
| --- | --- |
| `/` | Estado da conexão com o backend |
| `/produtos` | Em construção nesta branch |
| `/produtos/novo` | Cadastro de produto |

```sh
pnpm --filter erp test
pnpm --filter erp lint
pnpm build:erp
```
