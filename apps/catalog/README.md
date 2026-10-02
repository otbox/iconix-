# Catálogo

Catálogo de produtos do Iconix voltado ao cliente (React + TypeScript + Vite). Precisa funcionar bem tanto no celular quanto no computador.

## Como rodar

```sh
cp .env.example .env   # opcional: só se o backend não estiver em http://localhost:3000
pnpm dev:catalog       # na raiz do repo — sobe em http://localhost:5175
```

Para a chamada de teste da página inicial funcionar, o backend também precisa estar rodando (`pnpm dev:backend`). Sem ele, a página mostra que não conseguiu conectar.

## Rotas

| Caminho                | Página               | Situação          |
| ---------------------- | -------------------- | ----------------- |
| `/`                    | `HomePage`           | status do backend |
| `/categorias`          | `CategoriesPage`     | em construção     |
| `/carrinho`            | `CartPage`           | em construção     |
| `/perfil`              | `ProfilePage`        | em construção     |
| `/produtos/:productId` | `ProductDetailsPage` | em construção     |
| qualquer outro         | `NotFoundPage`       | 404               |

Os caminhos ficam centralizados em `src/routePaths.ts`. Use `ROUTE_PATHS` em vez de escrever a URL na mão em links e rotas.

## Design system

O visual segue o protótipo "Loja ES" do Figma (exportado em PNG na pasta `material do apoio/figma` do grupo, fora deste repositório). Os tokens ficam em `src/index.css`, com os mesmos nomes do Figma (papéis de cor do Material 3):

- **Cores:** `--color-primary-container` (amarelo da marca), `--color-surface-*`, `--color-on-surface`, `--color-error` etc.
- **Tipografia:** Plus Jakarta Sans (pacote `@fontsource-variable/plus-jakarta-sans`, sem depender do Google Fonts). Use `font: var(--font-headline-md)` e afins.
- **Espaçamento:** `--space-2xs` (4px) até `--space-3xl` (64px); margens laterais `--gutter-mobile` e `--gutter-desktop`; conteúdo até `--container-max` (1200px).
- **Ícones:** [lucide-react](https://lucide.dev/).

Nos CSS Modules, use só os tokens, nunca cores ou tamanhos soltos.

Layout responsivo: abaixo de 1024px a navegação principal é a barra de abas fixa no rodapé (como no Figma); a partir de 1024px ela sobe para o header, ao lado da busca.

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

Use `requestBackend` de `src/services/backendApi.ts`, passando o caminho exatamente como o backend expõe (ex.: `/api/v1/catalog/products`). O prefixo `/backend` e o proxy do Vite (`vite.config.ts`) cuidam de levar a chamada até `VITE_API_URL` sem problema de CORS. Respostas com status de erro viram um `BackendRequestError`.

## Scripts

```sh
pnpm --filter catalog test   # testes (Vitest + Testing Library)
pnpm --filter catalog lint   # oxlint
pnpm --filter catalog build  # checagem de tipos + build de produção
```
