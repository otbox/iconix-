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

## Moldura e design system

O ERP segue as telas desktop do Figma Loja ES (Produtos & Preços, Gestão & Estoque e Caixa) e o design system delas, o mesmo do catálogo.

- **Tokens:** `src/index.css` tem as cores, a escala de texto, os espaços (4 a 64px), os raios (4, 8, 12 e 16px e redondo) e as sombras, com os mesmos nomes do catálogo (papéis de cor do Material 3). Atenção: `--color-primary` é o oliva (#705d00); o amarelo da marca é `--color-primary-container` (#ffd700). Os módulos CSS usam só esses tokens. A fonte é a Plus Jakarta Sans (`@fontsource-variable/plus-jakarta-sans`, a mesma versão do catálogo), e `--font-family-mono` fica para SKU, EAN, valores e teclas.
- **Menu lateral (256px):** bloco "Loja ES / FRENTE DE CAIXA", bloco do terminal com Online ou Offline pela conexão do navegador (`navigator.onLine`), os 6 itens do Figma e a caixa "ATALHOS RÁPIDOS". A caixa é só informativa: cada página tem a sua barra de atalhos. No celular o menu continua sendo a gaveta, sem a caixa de atalhos.
- **Topo (64px):** chip da loja com o menu de lojas (a escolha fica no navegador e, por enquanto, é só visual), vendas pendentes, "F2 Catálogo", "F4 Pagamento" (informativo: o pagamento é do PDV) e o operador com o avatar oliva. Entre 768 e 1099px (tablet ou janela estreita) saem as vendas pendentes, o "F4" e o nome do operador, para o chip da loja não sumir; no celular fica só a loja e o avatar.
- **F2:** é da moldura. Leva o foco ao campo da página marcado com `data-page-search`; numa página sem busca, abre Produtos & Preços e foca a busca de lá. Uma página nova só precisa marcar a sua busca, sem registrar o F2.

### Componentes e hooks para as telas

| Peça | Pasta | Para quê |
| --- | --- | --- |
| `Button` | `presentation/components/Button` | Primário, contorno e tonal, com o chip da tecla (`shortcut="F6"`, anunciado por `aria-keyshortcuts`). `getButtonClassName` dá a mesma cara a um `<Link>` |
| `Kbd` | `presentation/components/Kbd` | Chip da tecla ("F2") ou da tecla com a ação ("F2 Catálogo") |
| `Badge` | `presentation/components/Badge` | Selos das telas: Ativo, Mais Vendido, Promoção, Reposição, CRÍTICO, NORMAL, ATENÇÃO, Meta atingida e as tags de estoque |
| `StockQuantityPill` | `presentation/components/StockQuantityPill` | Pílula de estoque ("18 un."), vermelha ou amarela, com legenda opcional |
| `Pagination` e `PageSizeSelect` | `presentation/components/Pagination` | "Anterior 1 2 3 … 24 Próxima" ou setas, e "Itens por pág" |
| `useShortcuts` | `presentation/hooks` | Teclas F e Espaço da página; ficam quietas enquanto se digita, com um diálogo aberto ou com a gaveta aberta |
| `useRowSelection` | `presentation/hooks` | Linhas marcadas, uma a uma ou a página toda |
| `useBarcodeScanner` | `presentation/hooks` | Leitura do leitor de código de barras (dígitos rápidos seguidos de Enter) fora dos campos de texto |
| `downloadCsv` | `infrastructure/browser` | Planilha com `;` e BOM, que abre certo no Excel em português. Texto que começa com = + - @ ganha um apóstrofo para não virar fórmula; só um número negativo puro ("-16") passa como está |

### Dados provisórios da moldura

Loja, lista de lojas, terminal, turno, estado do caixa, operador, matrícula e "1 pendente" vêm de `src/infrastructure/api/sessionApi.ts`, no mesmo padrão do adaptador de categorias: ele tenta as rotas abaixo e, enquanto elas respondem 404, usa os valores do Figma. As lojas além da "Loja Principal - Centro" não existem no Figma; estão lá só para o menu de lojas ter o que mostrar.

| Dado | Rota esperada |
| --- | --- |
| Operador e matrícula | `GET /api/v1/me` devolve `{ "name": "Carlos", "registration": "4409" }` |
| Lojas | `GET /api/v1/stores` devolve `[{ "id": "...", "name": "Loja Principal - Centro" }]` |
| Terminal, turno, caixa aberto e vendas pendentes | `GET /api/v1/cash-sessions/current` devolve `{ "terminal": "01", "shift": "01", "status": "open", "pendingSales": 1 }` |

Quando as rotas existirem, o 404 deixa de acontecer e os dados reais aparecem sem mudar a tela; aí basta apagar o bloco PROVISÓRIO do adaptador. Se o backend falhar de outro jeito (fora do ar, erro 500), a moldura continua funcionando, só sem loja, pendências e operador.

## Produtos

A página `/produtos` lista os produtos (`GET /api/v1/products`) e cadastra pelo botão "Novo Produto", que abre o formulário. Depois de salvar, o formulário fecha, a lista é buscada de novo e volta para a página 1, onde o produto novo aparece junto com o aviso "Produto cadastrado". Com dados preenchidos, fechar o formulário (Esc, clique fora, "✕" ou "Cancelar") pergunta antes de descartar.

### Contrato do cadastro

`POST /api/v1/products` recebe `multipart/form-data`. O navegador define automaticamente o `Content-Type` e o boundary do `FormData`.

| Campo | Regra |
| --- | --- |
| `name` | Obrigatório, até 150 caracteres |
| `category` | Obrigatória; o nome de uma categoria que o backend aceita (veja "Categorias" abaixo) |
| `sellingPrice` | Obrigatório, inteiro em centavos maior que zero e até 2.147.483.647 (R$ 21.474.836,47) |
| `costPrice` | Opcional, inteiro em centavos de zero a 2.147.483.647; vazio é omitido |
| `description` | Opcional, até 2.000 caracteres; recomendada no formulário porque aparece no catálogo |
| `image` | Obrigatória; JPEG, PNG ou WebP, até 5 MB |

O formulário confere tudo isso antes de enviar. O limite dos preços vem do inteiro de 32 bits do banco: acima dele, o backend responde com erro 500 em vez de recusar o valor. Fotos grandes, ou em outro formato que o navegador abra, são reduzidas e convertidas para JPEG antes do envio. As recusas do backend (400, 413 e 415) viram mensagens próprias em português; o texto cru dele não aparece na tela.

`barcode` e o antigo campo `price` não são enviados. Produtos novos ficam ativos no catálogo por padrão.

### Edição

O botão de editar de cada linha abre o mesmo formulário, com o título "Editar produto" e os dados atuais do produto. A foto é opcional: sem foto nova, fica a atual. A chave "Aparece no catálogo" liga e desliga a visibilidade do produto no catálogo público (`GET /api/v1/catalog/products`); desligado, ele continua na listagem do ERP com o selo "Inativo". Depois de salvar, o formulário fecha, a lista é buscada de novo e aparece o aviso "Produto atualizado".

`PATCH /api/v1/products/:id` recebe `multipart/form-data` com os mesmos campos do cadastro, todos opcionais, mais `isActiveInCatalog` (`"true"` ou `"false"`). O formulário envia só o que mudou: o que não vai na requisição fica como está, e salvar sem nenhuma alteração apenas fecha o formulário. Apagar a descrição envia texto vazio; apagar o custo envia zero, o mesmo valor que o backend grava quando o cadastro não informa o custo. Se o produto foi excluído enquanto o formulário estava aberto (404), o formulário avisa e não deixa salvar de novo; ao fechar, sem a pergunta de descarte, a lista é buscada de novo, já sem ele, e o foco vai para o título da página.

O backend devolve os produtos sem ordem definida. A listagem os ordena no front, dos cadastrados mais recentemente para os mais antigos, para que um produto editado não troque de posição nem de página.

### Exclusão

A lixeira de cada linha abre uma confirmação com o nome do produto. `DELETE /api/v1/products/:id` apaga o produto e a foto de vez, então a confirmação avisa que não dá para desfazer e, se o produto aparece no catálogo, sugere desligar "Aparece no catálogo" na edição, que só o tira da loja. Ao confirmar, a lista é buscada de novo e aparece o aviso "Produto excluído", o mesmo do cadastro e da edição. Se o backend falhar, a mensagem aparece na própria confirmação e o produto continua na lista. Um 404 (produto já excluído em outra aba ou aparelho) conta como exclusão feita.

### Listagem no celular e busca

Abaixo de 768px, o mesmo corte do menu recolhível, cada produto aparece num cartão com foto, nome, categoria, preço, o selo "No catálogo" ou "Fora do catálogo" e os botões "Editar" e "Excluir", que abrem os mesmos fluxos da linha da tabela. A página troca a tabela pelos cartões com o `useMediaQuery` (`src/presentation/hooks`); os avisos de carregando, erro e lista vazia continuam vindo da tabela. No computador a tabela não muda; numa janela estreita demais para as 8 colunas, ela rola de lado dentro do quadro.

A busca procura no nome, na categoria e na descrição, sem diferenciar maiúsculas nem acentos ("eletronicos" encontra "Eletrônicos").

### Categorias

O campo Categoria do formulário carrega a lista de `GET /api/v1/categories`, em ordem alfabética. A última opção, "+ Nova categoria", abre um campo para o nome: "Criar categoria" (ou Enter) cria pela API (`POST /api/v1/categories`) e já deixa a categoria selecionada; Esc ou "Cancelar" desiste só da categoria nova. Antes de criar, o formulário confere se o nome já existe com outra grafia, ignorando acentos, maiúsculas e espaços ("Tenis" = "Tênis"), e sugere a existente.

Contrato esperado da task #92 ("[Back] Cadastro de categorias no backend"): `GET` devolve `[{ "id": "...", "name": "Tênis" }]`; `POST` recebe `{ "name": "Tênis" }` em JSON e devolve `{ "id", "name" }` com 201, ou 409 quando o nome já existe com outra grafia. O produto continua levando o nome da categoria no campo `category`.

**Provisório até a #92:** o backend ainda não tem essas rotas. Enquanto elas respondem 404, `src/infrastructure/api/categoryApi.ts` usa a lista fixa que o cadastro de produto aceita hoje (a mesma de `apps/backend/src/common/constants/product-categories.constant.ts`) e guarda as categorias criadas só no navegador (`localStorage`). O backend recusa um produto com uma categoria criada assim: o formulário avisa que a categoria ainda não está disponível no servidor e pede outra da lista, sem perder o que foi preenchido. Quando a #92 entrar, o 404 deixa de acontecer, as categorias guardadas no navegador deixam de aparecer e o trecho provisório do adaptador pode ser apagado.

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
| `/caixa-pdv` | Em construção: o caixa funciona no app PDV, no computador do balcão |
| `/historico-de-vendas` | Em construção |
| `/produtos` | Listagem, cadastro, edição e exclusão de produtos |
| `/estoque` | Em construção (Gestão & Estoque) |
| `/fechamento-de-caixa` | Em construção |
| `/configuracoes` | Em construção |

As páginas em construção (`presentation/pages/UnderConstructionPage`) dizem o que vai ter ali e do que dependem. Quando a tela de uma delas entrar, a rota em `src/routes.tsx` passa a apontar para ela e o texto de `underConstructionContent.ts` pode ser apagado.

```sh
pnpm --filter erp test
pnpm --filter erp lint
pnpm build:erp
```
