# ERP web

Painel administrativo do Iconix (React + TypeScript + Vite). O ERP roda no navegador; somente o PDV usa Tauri.

## Desenvolvimento do frontend

Na raiz do projeto:

```sh
pnpm install
cp apps/erp/.env.example apps/erp/.env
pnpm dev:erp
```

Abra http://localhost:5174/produtos. Não são necessários Rust ou Tauri. O comando inicia somente o frontend, sem subir o backend ou Docker. A porta é fixa para coincidir com o CORS de desenvolvimento do backend.

## Backend local e Docker

O backend de produtos fica neste mesmo repositório, em `apps/backend`. Para usar a listagem e o cadastro com dados de verdade, suba o Postgres e o MinIO pelo Docker e rode a API, na raiz do projeto:

```sh
cp .env.example .env
cp apps/backend/.env.example apps/backend/.env
docker compose up -d
pnpm dev:backend
```

Antes de iniciar, confira as credenciais nos arquivos locais: `DB_USERNAME`, `DB_PASSWORD` e `DB_NAME` do backend precisam coincidir com `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` do Docker, e `STORAGE_ACCESS_KEY_ID` e `STORAGE_SECRET_ACCESS_KEY` com `MINIO_ROOT_USER` e `MINIO_ROOT_PASSWORD`. O Compose fornece Postgres e MinIO e já cria o bucket das fotos (`MINIO_BUCKET`, padrão `iconix-product-images`) com leitura pública; a API NestJS roda separadamente. Use somente uma instância dos serviços nas portas 5432, 9000 e 9001. As credenciais e os endereços de armazenamento pertencem ao backend e nunca devem ser colocados no frontend.

Confira a API em http://localhost:3000/docs. `apps/erp/.env` usa `VITE_API_URL=http://localhost:3000` (sem `/api/v1` no final). Reinicie o Vite após alterar esse arquivo. A página inicial do ERP mostra o estado da conexão.

## Produtos

A página `/produtos` lista os produtos (`GET /api/v1/products`) e cadastra pelo botão "Novo Produto", que abre o formulário. Depois de salvar, o formulário fecha, a lista é buscada de novo e aparece o aviso "Produto cadastrado". Com dados preenchidos, fechar o formulário (Esc, clique fora, "✕" ou "Cancelar") pergunta antes de descartar.

### Contrato do cadastro

`POST /api/v1/products` recebe `multipart/form-data`. O navegador define automaticamente o `Content-Type` e o boundary do `FormData`.

| Campo | Regra |
| --- | --- |
| `name` | Obrigatório, até 150 caracteres |
| `category` | Obrigatória; uma das categorias fixas (`PRODUCT_CATEGORIES`, em `src/domain/product/product.types.ts`) |
| `sellingPrice` | Obrigatório, inteiro em centavos maior que zero e até 2.147.483.647 (R$ 21.474.836,47) |
| `costPrice` | Opcional, inteiro em centavos de zero a 2.147.483.647; vazio é omitido |
| `description` | Opcional, até 2.000 caracteres; recomendada no formulário porque aparece no catálogo |
| `image` | Obrigatória; JPEG, PNG ou WebP, até 5 MB |

O formulário confere tudo isso antes de enviar. O limite dos preços vem do inteiro de 32 bits do banco: acima dele, o backend responde com erro 500 em vez de recusar o valor. Fotos grandes, ou em outro formato que o navegador abra, são reduzidas e convertidas para JPEG antes do envio. As recusas do backend (400, 413 e 415) viram mensagens próprias em português; o texto cru dele não aparece na tela.

`barcode` e o antigo campo `price` não são enviados. Produtos novos ficam ativos no catálogo por padrão.

## Backend hospedado futuramente

Troque `VITE_API_URL` pela URL HTTPS do backend. Em desenvolvimento, o proxy do Vite encaminha `/backend/*` para esse endereço. O build web usa a URL diretamente; a equipe do backend deve permitir a origem do ERP em `CORS_ORIGINS`.

```sh
pnpm build:erp
pnpm preview:erp
```

O build fica em `apps/erp/dist`. Configure o servidor web para servir `index.html` nas rotas do frontend (`/produtos`, por exemplo). As variáveis `VITE_*` são públicas e incorporadas ao build: não use segredos e gere um novo build quando mudar a URL. Sem `VITE_API_URL`, o build usa `/backend`, que deve ser encaminhado à API por um proxy reverso na hospedagem. O preview não substitui um servidor de produção.

## Rotas e validação

| Caminho | Página |
| --- | --- |
| `/` | Estado da conexão com o backend |
| `/produtos` | Listagem e cadastro de produtos |
| `/fechamento-de-caixa` | Em construção |

```sh
pnpm --filter erp test
pnpm --filter erp lint
pnpm build:erp
```
