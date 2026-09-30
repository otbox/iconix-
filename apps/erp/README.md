# ERP

Painel administrativo do Iconix (React + TypeScript + Vite). É onde ficam as telas internas, como o cadastro e a gestão de produtos.

## Como rodar

```sh
cp .env.example .env   # opcional: só se o backend não estiver em http://localhost:3000
pnpm dev:erp           # na raiz do repo — sobe em http://localhost:5174
```

Para a chamada de teste da página inicial funcionar, o backend também precisa estar rodando (`pnpm dev:backend`). Sem ele, a página mostra que não conseguiu conectar.

Para abrir o ERP como aplicativo desktop, com o backend iniciado junto:

```sh
pnpm tauri:dev:erp   # na raiz do repo
```

O aplicativo desktop abre diretamente a tela de cadastro de produto. É necessário ter o Rust e as dependências de sistema do Tauri instalados.

## Rotas

| Caminho          | Página                    | Situação          |
| ---------------- | ------------------------- | ----------------- |
| `/`              | `HomePage`                | status do backend |
| `/produtos`      | `ProductsPage`            | em construção     |
| `/produtos/novo` | `ProductRegistrationPage` | implementada      |
| qualquer outro   | `NotFoundPage`            | 404               |

Os caminhos ficam centralizados em `src/routePaths.ts`. Use `ROUTE_PATHS` em vez de escrever a URL na mão em links e rotas.

## Estrutura

```
src/
├── main.tsx          # monta o React e o RouterProvider
├── routes.tsx        # árvore de rotas (reaproveitada nos testes)
├── routePaths.ts     # caminhos de cada página
├── index.css         # tokens de design (cores, espaçamentos) e estilos globais
├── components/       # componentes reutilizáveis (layout, header, status do backend)
├── pages/            # uma pasta por página/rota
└── services/         # comunicação com o backend
```

Cada componente fica na própria pasta, junto com o `.module.css`, o teste e os hooks que só ele usa.

## Chamando o backend

Use `requestBackend` de `src/services/backendApi.ts`, passando o caminho exatamente como o backend expõe (ex.: `/api/v1/products`). O prefixo `/backend` e o proxy do Vite (`vite.config.ts`) cuidam de levar a chamada até `VITE_API_URL` sem problema de CORS. Respostas com status de erro viram um `BackendRequestError`.

## Scripts

```sh
pnpm --filter erp test   # testes (Vitest + Testing Library)
pnpm --filter erp lint   # oxlint
pnpm --filter erp build  # checagem de tipos + build de produção
pnpm tauri:dev:erp       # ERP desktop em modo de desenvolvimento
pnpm tauri:build:erp     # build do executável desktop
```
