# Catálogo

Catálogo de produtos do Iconix voltado ao cliente (React + TypeScript + Vite). Precisa funcionar bem tanto no celular quanto no computador.

## Como rodar

```sh
cp .env.example .env   # opcional: só se o backend não estiver em http://localhost:3000
pnpm dev:catalog       # na raiz do repo — sobe em http://localhost:5175
```

Para a chamada de teste da página inicial funcionar, o backend também precisa estar rodando (`pnpm dev:backend`). Sem ele, a página mostra que não conseguiu conectar.

## Rotas

| Caminho                 | Página               | Situação          |
| ----------------------- | -------------------- | ----------------- |
| `/`                     | `HomePage`           | status do backend |
| `/produtos`             | `ProductsPage`       | em construção     |
| `/produtos/:productId`  | `ProductDetailsPage` | em construção     |
| qualquer outro          | `NotFoundPage`       | 404               |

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
pnpm --filter catalog test   # testes (Vitest + Testing Library)
pnpm --filter catalog lint   # oxlint
pnpm --filter catalog build  # checagem de tipos + build de produção
```
