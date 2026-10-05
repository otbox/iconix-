# Catálogo

Catálogo de produtos do Iconix voltado ao cliente (React + TypeScript + Vite). Precisa funcionar bem tanto no celular quanto no computador.

## Como rodar

```sh
cp .env.example .env   # opcional: só se o backend não estiver em http://localhost:3000
pnpm dev:catalog       # na raiz do repo — sobe em http://localhost:5175
```

A vitrine busca os produtos em `GET /api/v1/catalog/products`, então o backend também precisa estar rodando (`pnpm dev:backend`). Sem ele, a página mostra uma mensagem de erro com o botão "Tentar novamente".

## Rotas

| Caminho                | Página               | Situação                       |
| ---------------------- | -------------------- | ------------------------------ |
| `/`                    | `HomePage`           | vitrine com filtro e busca     |
| `/categorias`          | `CategoriesPage`     | em construção                  |
| `/carrinho`            | `CartPage`           | resumo do carrinho com o total |
| `/perfil`              | `ProfilePage`        | em construção                  |
| `/produtos/:productId` | `ProductDetailsPage` | foto, nome, preço e descrição  |
| qualquer outro         | `NotFoundPage`       | 404                            |

Os caminhos ficam centralizados em `src/routePaths.ts`. Use `ROUTE_PATHS` em vez de escrever a URL na mão em links e rotas.

Os filtros da vitrine ficam na URL (`/?categoria=Eletrônicos&busca=som`), para o botão "voltar" funcionar e para dar para compartilhar o link já filtrado. Quem cuida disso é o hook `useCatalogFilters` (`features/products/hooks`), usado pela vitrine e pela busca do header. A busca é pelo nome do produto e ignora acento e maiúscula ("relogio" encontra "Relógio").

## Design system

O visual segue o protótipo "Loja ES" do Figma (exportado em PNG na pasta `material do apoio/figma` do grupo, fora deste repositório). Os tokens ficam em `src/index.css`, com os mesmos nomes do Figma (papéis de cor do Material 3):

- **Cores:** `--color-primary-container` (amarelo da marca), `--color-surface-*`, `--color-on-surface`, `--color-error` etc.
- **Tipografia:** Plus Jakarta Sans (pacote `@fontsource-variable/plus-jakarta-sans`, sem depender do Google Fonts). Use `font: var(--font-headline-md)` e afins.
- **Espaçamento:** `--space-2xs` (4px) até `--space-3xl` (64px); margens laterais `--gutter-mobile` e `--gutter-desktop`; conteúdo até `--container-max` (1200px).
- **Ícones:** [lucide-react](https://lucide.dev/).

Nos CSS Modules, use só os tokens, nunca cores ou tamanhos soltos.

Layout responsivo: abaixo de 1024px a navegação principal é a barra de abas fixa no rodapé (como no Figma); a partir de 1024px ela sobe para o header, ao lado da busca.

A exceção são as telas de detalhe (hoje, a página do produto): no celular elas trocam o header pela barra do Figma ("← Vitrine | Detalhes do produto | perfil") e ficam sem a barra de abas. Para uma rota nova ter essa barra, basta declarar `handle: { detailsBarTitle: '...' }` nela (tipo em `src/routeHandle.ts`); o `AppLayout` lê esse valor com `useMatches`. No computador continua o header normal.

## Estrutura

```
src/
├── main.tsx          # monta o React e o RouterProvider
├── routes.tsx        # árvore de rotas (reaproveitada nos testes)
├── routePaths.ts     # caminhos de cada página
├── routeHandle.ts    # dados extras das rotas (ex.: barra de detalhe no celular)
├── index.css         # tokens de design (cores, espaçamentos) e estilos globais
├── components/       # componentes genéricos (layout, header, botão, navegação)
├── features/         # código de cada domínio do catálogo
│   ├── cart/         # estado do carrinho (CartProvider e useCart), salvo no navegador
│   └── products/     # tipos, chamadas à API, hooks e componentes de produto
├── pages/            # uma pasta por página/rota; só junta as features
└── services/         # cliente HTTP do backend
```

Cada componente fica na própria pasta, junto com o `.module.css`, o teste e os hooks que só ele usa. Quando um assunto cresce (como produtos), ele ganha uma pasta em `features/` com tudo o que é dele, em vez de espalhar arquivos por `components/` e `services/`.

## Carrinho

O carrinho fica em `features/cart`. O `AppLayout` renderiza o `CartProvider` em volta do header e das páginas, então qualquer um deles pode usar o hook `useCart` (`items`, `addItem`, `removeItem`, `changeItemQuantity`).

- Cada item guarda só o id do produto e a quantidade. Nome, foto e preço vêm sempre da lista atual do catálogo, para não mostrar um preço antigo.
- O carrinho é salvo no `localStorage` do navegador, na chave `loja-es:carrinho:v1`, e continua lá depois de recarregar a página.
- Se o valor salvo estiver inválido, o carrinho começa vazio e o valor inválido é substituído. Se o navegador bloquear o `localStorage` (cookies desativados, por exemplo), o carrinho funciona só em memória e se perde ao recarregar.
- `changeItemQuantity` aceita só números inteiros a partir de 1 e lança `RangeError` na hora para outros valores. Para tirar um produto, use `removeItem`.
- Adicionar um produto que já está no carrinho não duplica o item.
- A página `/carrinho` junta os itens com a lista atual do catálogo (`buildCartSummary`) e soma o total estimado em centavos. Um produto que saiu do catálogo aparece numa linha à parte, fora do total, com o botão "Remover".
- O botão "Pedir" monta o pedido (`CartOrder`, em `cartOrder.ts`: produtos que ainda estão no catálogo, com nome, quantidade e preço em centavos, mais o total) e chama `placeOrder`, que abre o WhatsApp da loja numa aba nova com a mensagem já escrita: saudação, uma linha por produto (quantidade, nome e valor) e o total estimado. Falta só o cliente tocar em enviar. No celular abre o aplicativo (`wa.me`); no computador, o WhatsApp Web (`web.whatsapp.com`). A mensagem, os links e a detecção do aparelho ficam em `whatsAppOrder.ts`.
- O número da loja (WhatsApp do Sergio, +55 11 97327-0076) é fixo, na constante `STORE_WHATSAPP_NUMBER` de `features/cart/whatsAppOrder.ts`, no formato internacional só com dígitos (`5511973270076`). Para trocar o número, mude só ela.
- Depois de tocar em "Pedir", a página mostra um aviso e o link "Abrir o WhatsApp", para o caso de o navegador não abrir a aba sozinho. O carrinho não é esvaziado, porque o cliente pode voltar sem ter enviado a mensagem; se ele remover um item, o link some até ele tocar em "Pedir" de novo.
- Nos testes, use `CartProvider` como `wrapper` do Testing Library. Para começar com itens, chame `saveCartItems` antes de renderizar. O `setupTests.ts` limpa o `localStorage` depois de cada teste.

## Chamando o backend

Use `requestBackend` de `src/services/backendApi.ts`, passando o caminho exatamente como o backend expõe (ex.: `/api/v1/catalog/products`). Respostas com status de erro viram um `BackendRequestError`.

De onde a chamada sai depende do ambiente (mesmo padrão do ERP):

- **Desenvolvimento:** o prefixo `/backend` e o proxy do Vite (`vite.config.ts`) levam a chamada até `VITE_API_URL`, sem problema de CORS.
- **Build de produção** (o catálogo publicado): o front chama direto a URL de `VITE_API_URL`, definida na hora do build. O backend precisa liberar o endereço do catálogo em `CORS_ORIGINS`. Sem a variável, o build continua chamando `/backend`, que só funciona se a hospedagem repassar esse caminho para o backend.
- **Preview local do build** (`pnpm --filter catalog preview`, porta 4173): se a `VITE_API_URL` apontar para esta máquina (`localhost`, `127.0.0.1`), como a do `.env.example`, o build também continua chamando `/backend`, e o preview repassa esse caminho para o backend com o mesmo proxy do dev server. Chamar direto não funcionaria: o backend só libera no CORS as portas do dev server, e no celular `localhost` seria o próprio aparelho. Nesse caso, e quando a variável falta, o build avisa no terminal.

As regras ficam em `src/services/backendBaseUrl.ts`, usado pelo `backendApi.ts` e pelo `vite.config.ts`.

## Scripts

```sh
pnpm --filter catalog test   # testes (Vitest + Testing Library)
pnpm --filter catalog lint   # oxlint
pnpm --filter catalog build  # checagem de tipos + build de produção
pnpm --filter catalog preview # serve o build em http://localhost:4173
```
