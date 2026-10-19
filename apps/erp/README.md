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

O ERP é o painel de gestão da loja (produtos, preços e estoque). Ele segue as telas desktop do Figma Loja ES de Produtos & Preços e Gestão & Estoque e o design system delas, o mesmo do catálogo. Essas telas usam a moldura do caixa; o que é de caixa (terminal, turno, atalhos de venda, pagamento e vendas pendentes) fica só no app PDV e saiu do ERP na #138.

- **Tokens:** `src/index.css` tem as cores, a escala de texto, os espaços (4 a 64px), os raios (4, 8, 12 e 16px e redondo) e as sombras, com os mesmos nomes do catálogo (papéis de cor do Material 3). Atenção: `--color-primary` é o oliva (#705d00); o amarelo da marca é `--color-primary-container` (#ffd700). Os módulos CSS usam só esses tokens. A fonte é a Plus Jakarta Sans (`@fontsource-variable/plus-jakarta-sans`, a mesma versão do catálogo), e `--font-family-mono` fica para SKU, EAN, valores e teclas.
- **Menu lateral (256px):** bloco "Loja ES / GESTÃO DA LOJA" e as telas de gestão: Produtos & Preços e Gestão & Estoque. Os atalhos ficam na barra de cada página. No celular o menu vira gaveta.
- **Topo (64px):** "F2 Catálogo" e o usuário logado (nome e perfil, como "Sergio / Administrador") com o avatar oliva. Nome e avatar abrem o menu da conta, com "Sair". Entre 768 e 899px (tablet ou janela estreita), o nome do usuário sai da tela; no celular fica só o avatar. O seletor de lojas fictícias saiu na #274: o Sergio tem uma loja só.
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

### Login e sessão

Todas as páginas do ERP exigem login. Sem sessão, qualquer endereço leva a `/login` e, depois de entrar, volta para a página pedida. "Sair", no menu da conta (nome e avatar no topo), encerra a sessão e mostra o login de novo.

O backend cria o administrador no primeiro boot a partir de `ERP_ADMIN_NAME`, `ERP_ADMIN_EMAIL` e `ERP_ADMIN_PASSWORD` (veja `apps/backend/.env.example`), só se ainda não houver usuários. Ainda não existe cadastro de usuários nem "esqueci a senha".

| Rota | O que faz |
| --- | --- |
| `POST /api/v1/auth/login` | Recebe `{ "email", "password" }` e devolve `{ "accessToken", "user": { "name", "role" } }`; grava o refresh token num cookie httpOnly. Senha ou e-mail errados: 401 |
| `POST /api/v1/auth/refresh` | Troca o refresh token do cookie por um novo e devolve outro access token. Sem sessão: 401 |
| `POST /api/v1/auth/logout` | Revoga o refresh token e apaga o cookie (204) |
| `GET /api/v1/me` | Com `Authorization: Bearer`, devolve `{ "name": "Sergio", "role": "Administrador" }` |

Como funciona (`src/infrastructure/api/backendApi.ts` e `sessionApi.ts`, `src/application/session/AuthProvider.tsx`):

- **Access token:** JWT de 15 minutos, guardado só em memória (nunca no `localStorage`) e enviado em toda chamada ao backend. Quando uma chamada recebe 401, o ERP renova o token pelo cookie e repete a chamada uma vez. Várias chamadas ao mesmo tempo dividem um único refresh. Entre abas, uma trava da Web Locks API (`navigator.locks`, só em HTTPS e `localhost`) faz cada aba esperar a anterior terminar o refresh e usar o cookie já trocado.
- **Refresh token:** vale 7 dias e fica num cookie httpOnly (`iconix_refresh`, `SameSite=Strict`, `Path=/api/v1/auth`), que a página não lê. Cada refresh troca o token por outro. Por 10 segundos, o token recém-trocado ainda vale (duas abas renovando juntas, mesmo sem a trava). Depois disso, um token já trocado que volta (cookie copiado) derruba todas as sessões do usuário.
- **Ao abrir o ERP:** "Carregando…" enquanto o refresh confere o cookie. Recarregar a página mantém a sessão. Com o backend fora do ar, o login aparece com o aviso "Não foi possível conectar ao servidor".

Protegidas no backend: `POST`, `PATCH` e `DELETE /api/v1/products` e `POST /api/v1/categories`. `GET /api/v1/products`, as vendas e o catálogo continuam abertos, porque o PDV ainda não tem login. As rotas que o ERP vai ganhar (estoque, histórico de preço) devem usar o mesmo `JwtAuthGuard` quando existirem.

O cookie só volta ao backend se o ERP falar com ele pelo mesmo site. Em dev, o proxy `/backend` do Vite cuida disso e reescreve o `Path` do cookie (`cookiePathRewrite` em `vite.config.ts`). Veja "Backend hospedado futuramente" para a produção.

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

O "Editar" do menu ⋮ de cada linha abre o mesmo formulário, com o título "Editar produto" e os dados atuais do produto. A foto é opcional: sem foto nova, fica a atual. A chave "Aparece no catálogo" liga e desliga a visibilidade do produto no catálogo público (`GET /api/v1/catalog/products`); desligado, ele continua na listagem do ERP com o selo "Inativo". Depois de salvar, o formulário fecha, a lista é buscada de novo e aparece o aviso "Produto atualizado".

`PATCH /api/v1/products/:id` recebe `multipart/form-data` com os mesmos campos do cadastro, todos opcionais, mais `isActiveInCatalog` (`"true"` ou `"false"`). O formulário envia só o que mudou: o que não vai na requisição fica como está, e salvar sem nenhuma alteração apenas fecha o formulário. Apagar a descrição envia texto vazio; apagar o custo envia zero, o mesmo valor que o backend grava quando o cadastro não informa o custo. Se o produto foi excluído enquanto o formulário estava aberto (404), o formulário avisa e não deixa salvar de novo; ao fechar, sem a pergunta de descarte, a lista é buscada de novo, já sem ele, e o foco vai para o título da página.

O backend devolve os produtos sem ordem definida. A listagem os ordena no front, dos cadastrados mais recentemente para os mais antigos, para que um produto editado não troque de posição nem de página.

### Exclusão

O "Excluir" do menu ⋮ de cada linha abre uma confirmação com o nome do produto. `DELETE /api/v1/products/:id` apaga o produto e a foto de vez, então a confirmação avisa que não dá para desfazer e, se o produto aparece no catálogo, sugere desligar "Aparece no catálogo" na edição, que só o tira da loja. Ao confirmar, a lista é buscada de novo e aparece o aviso "Produto excluído", o mesmo do cadastro e da edição. Se o backend falhar, a mensagem aparece na própria confirmação e o produto continua na lista. Um 404 (produto já excluído em outra aba ou aparelho) conta como exclusão feita.

### Listagem no celular e busca

Abaixo de 768px, o mesmo corte do menu recolhível, cada produto aparece num cartão com foto, nome, SKU, categoria, a pílula de estoque, preço (com o preço "de" riscado na promoção), o selo "No catálogo" ou "Fora do catálogo" e os botões "Editar" e "Excluir", que abrem os mesmos fluxos do menu ⋮ da tabela. A página troca a tabela pelos cartões com o `useMediaQuery` (`src/presentation/hooks`); os avisos de carregando, erro e lista vazia continuam vindo da tabela. No computador a tabela não muda; numa janela estreita demais para as 9 colunas, ela rola de lado dentro do quadro.

A busca procura no nome, na categoria, na descrição, na marca, no detalhe, no SKU (com ou sem "#") e no EAN, sem diferenciar maiúsculas nem acentos ("eletronicos" encontra "Eletrônicos").

### Tela Produtos & Preços

A página segue o Figma "Produtos & Preços (Otimizado)". O que ela tem, além do cadastro, da edição e da exclusão:

- **Cabeçalho:** trilha "Catálogo › Produtos & Gestão de Preços"; "N produtos cadastrados • N em promoção • N com estoque baixo" (o total é o do backend; promoção e estoque vêm dos dados provisórios); e os botões "Reajuste em Lote", "[F7] Exportar planilha" e "Novo Produto [F6]".
- **Cards:** "Promoções vigentes" e "Alerta reposição" contam os produtos em promoção e os abaixo do mínimo, com dois exemplos. "Ver todos →" mostra só o Status Promoção, e "Repor estoque →", só o Estoque baixo; os outros filtros saem. Os inativos, que antes tinham um card, são achados pelo filtro Status.
- **Busca e filtros:** Status tem Ativo, Inativo, Mais Vendido, Promoção e Reposição e olha o que o produto é, e não só o selo: um produto inativo em promoção aparece em Promoção, com o selo Inativo. Estoque tem Em estoque (do mínimo para cima), Estoque baixo (abaixo do mínimo, inclusive zerado: o mesmo grupo dos contadores) e Sem estoque. O funil riscado limpa tudo e leva o foco para a busca. Todo filtro volta para a página 1.
- **Tabela:** Produto & Marca (foto de 36px e "Marca • detalhe"), SKU / EAN, Categoria, Estoque (pílula vermelha abaixo do mínimo), P. Custo, Preço de Venda (com o preço "de" riscado na promoção), Status e Ações. Cada linha tem um selo só, nesta ordem: Inativo, Reposição, Promoção (com o desconto), Mais Vendido e Ativo. A linha em promoção é amarelada, e a em reposição, rosada. A coluna "Cadastrado em", que não está no Figma, saiu; a ordem continua a dos mais recentes primeiro.
- **Ações da linha:** a etiqueta imprime a etiqueta do produto; o relógio abre o histórico de preço (do atual ao mais antigo); o ⋮ tem "Editar" e "Excluir", com os fluxos de antes. Ao fechar o formulário ou a confirmação, o foco volta ao ⋮.
- **Seleção e teclas:** a caixa do cabeçalho marca as linhas da página, com o traço quando só parte está marcada. F2 vai para a busca (é da moldura), F6 abre o cadastro, F7 exporta a planilha, F8 imprime as etiquetas das linhas marcadas e Espaço marca a linha em foco (um clique na linha, fora dos botões, põe o foco nela). Os chips da barra "Atalhos operacionais" fazem o mesmo que as teclas. Com o formulário ou um diálogo aberto, nenhuma tecla da página dispara.
- **Leitor EAN:** a leitura do leitor de código de barras, em qualquer ponto da página fora de um campo de texto, põe o EAN na busca, tira os outros filtros e destaca a linha do produto, que recebe o foco (o Espaço já a marca). Um EAN que não está cadastrado mostra um aviso.
- **Reajuste em Lote:** aumenta ou reduz o preço de venda em %, nas linhas marcadas ou, sem nenhuma marcada, em toda a lista filtrada, com a prévia "de → para". Cada preço vai pelo `PATCH /api/v1/products/:id` que a edição já usa, só com o `sellingPrice`, um produto de cada vez (`useBulkPriceUpdate`). Tudo salvo: o diálogo fecha e aparece "Preços atualizados". Com alguma falha, o diálogo diz quantos foram salvos e quais falharam, e a lista já mostra os que foram salvos. A redução precisa ser menor que 100%, e nenhum preço pode zerar nem passar de R$ 21.474.836,47.
- **Etiquetas:** a impressão do navegador abre só com as etiquetas (nome, preço, SKU e EAN), em 3 colunas no tamanho das folhas A4 de etiquetas adesivas (63,5 × 38,1 mm). `LabelSheet` e `useLabelPrinting` (`presentation/components/LabelSheet`) servem também para outras telas.
- **Exportar planilha:** baixa um CSV com todas as linhas filtradas, de todas as páginas, com marca, SKU, EAN, estoque, preços e status, pelo `downloadCsv`. Importar planilha não aparece enquanto o backend não importa (ver "Dependências do backend").
- **Rodapé:** "Exibindo 1 a 6 de N produtos" e a paginação "Anterior 1 2 3 … 24 Próxima". O aviso do Figma "Preços sincronizam em tempo real no PDV" saiu: é do caixa, e essa sincronização não existe.
- **Celular:** os cartões descritos acima; a barra de atalhos não aparece.

Os diálogos que o Figma não desenha (reajuste em lote e histórico de preço) ficam no mínimo, com o `Dialog` de `presentation/components/Dialog`; o ⋮ da linha usa o `ActionMenu`, no padrão de botão de menu da WAI-ARIA. A página fica em `presentation/pages/ProductsPage`, dividida em `ProductsHeader`, `ProductsSummaryCards`, `ProductsFilters`, `ProductRow` e `ProductsShortcutsBar`; as regras dos filtros ficam em `productFilters.ts` e a planilha, em `productCsv.ts`.

**Dados provisórios nesta tela.** Marca, detalhe, SKU, EAN, estoque, preço "de", Mais Vendido e histórico de preço vêm do `useProductExtras`, do `useStock` e do `usePriceHistory` (veja "Dados provisórios" abaixo). Nome, foto, categoria, custo, preço de venda e status do catálogo são reais, e o reajuste em lote grava de verdade. O preço de venda é sempre o atual, e o preço "de" é o provisório; o desconto é calculado pelos dois (de R$ 119,90 por R$ 99,90 dá 17%, embora o Figma escreva -15%). Produtos fora do Figma aparecem com SKU gerado, EAN "—" e o estoque padrão. Enquanto o estoque carrega, ou se ele falhar, a coluna Estoque mostra "—".

**Dependências do backend.** No produto, os campos `brand`, `variant`, `sku`, `barcode` e a promoção (preço "de" com vigência), e o Mais Vendido calculado pelas vendas; `GET /api/v1/products/:id/price-history` (os contratos estão em "Dados provisórios"). Opcionais: `PATCH /api/v1/products/prices`, para o reajuste numa chamada só, e `POST /api/v1/products/import`, para a tela voltar a ter "Importar planilha" (hoje o cadastro exige foto, um produto de cada vez).

### Categorias

O campo Categoria do formulário carrega a lista de `GET /api/v1/categories`, em ordem alfabética. A última opção, "+ Nova categoria", abre um campo para o nome: "Criar categoria" (ou Enter) cria pela API (`POST /api/v1/categories`) e já deixa a categoria selecionada; Esc ou "Cancelar" desiste só da categoria nova. Antes de criar, o formulário confere se o nome já existe com outra grafia, ignorando acentos, maiúsculas e espaços ("Tenis" = "Tênis"), e sugere a existente.

Contrato: `GET` devolve `[{ "id": "...", "name": "Tênis" }]`; `POST` recebe `{ "name": "Tênis" }` em JSON e devolve `{ "id", "name" }` com 201, ou 409 quando o nome já existe com outra grafia. O produto continua levando o nome da categoria no campo `category`.

## Dados provisórios

As telas Produtos & Preços e Gestão & Estoque do Figma mostram campos que o backend ainda não tem: marca, detalhe, SKU, EAN, preço "de" da promoção, "Mais Vendido", histórico de preço e todo o estoque (quantidade, mínimo, ideal, local, última entrada, movimentações, fornecedores e indicadores). Até as rotas existirem, esses dados vêm de uma camada provisória, no mesmo padrão das categorias: cada adaptador tenta a rota real e, enquanto ela responde 404 (rota que não existe), usa dados de exemplo. Nome, categoria, foto, preços e "Aparece no catálogo" continuam vindo do backend, e o preço de venda é sempre o real.

| O quê | Adaptador | Rota que substitui o provisório |
| --- | --- | --- |
| Marca, detalhe, SKU, EAN, preço "de" e Mais Vendido | `productExtrasApi.ts` | campos novos no produto (`GET/POST/PATCH /api/v1/products`) |
| Histórico de preço | `productExtrasApi.ts` | `GET /api/v1/products/:id/price-history` |
| Estoque de cada produto | `stockApi.ts` | `GET /api/v1/stock` |
| Compra, devolução, ajuste, quebra e inventário | `stockApi.ts` | `POST /api/v1/stock/movements` e `GET /api/v1/stock/movements` |
| Mínimo de estoque do produto | `stockApi.ts` | `PATCH /api/v1/stock/:productId` |
| Críticos, entradas do dia, acurácia e última contagem | `stockApi.ts` | `GET /api/v1/stock/summary` |
| Fornecedores e locais | `stockApi.ts` | `GET /api/v1/suppliers` e `GET /api/v1/stock/locations` |

Os adaptadores ficam em `src/infrastructure/api`. As telas não leem os exemplos direto: usam os hooks `useProductExtras` e `usePriceHistory` (`src/application/product`) e `useStock` (`src/application/stock`), que devolvem os tipos do domínio (`src/domain/product/productExtras.types.ts` e `src/domain/stock/stock.types.ts`). As regras ficam no domínio, sem React: o selo da linha (`productBadge.ts`), o SKU com "#" e o EAN que falta como "—" (`productCodes.ts`), e a situação do estoque, as distâncias até o mínimo e o ideal, o sentido e o resultado de uma movimentação, o custo do lote e a margem bruta (`stockRules.ts`), e o impacto das movimentações no balanço (`stockBalance.ts`).

**Tipos de movimentação (#180).** Seguem o v2 do Figma e ainda são confirmados pelo PO com o cliente (task [UX] da US-14). A quebra (`breakage`) é um tipo próprio e só tira. A devolução e o ajuste têm o campo opcional `direction`: devolução de cliente soma (`"in"`) e devolução para o fornecedor tira (`"out"`); o ajuste manual tira (`"out"`) ou soma (`"in"`). Sem `direction`, vale o de antes do campo (a devolução soma e o ajuste tira), então as movimentações já gravadas continuam iguais. A venda do PDV (`sale`) só é lida: entra na lista e no impacto se o backend a devolver no `GET /api/v1/stock/movements` (a confirmar com o PO). Qualquer saída maior que o estoque é recusada com 400, como o ajuste já era.

**Exemplos.** `src/infrastructure/api/provisional/figmaExamples.ts` tem os 6 produtos do Figma, achados pelo nome sem diferença de acento, maiúscula ou espaço. Para vê-los na tela, cadastre produtos com esses nomes. Os nomes que mudam entre as telas valem os dois: "Tricô Acolhedor" e "Tricô Acolhedor Tam M/G", "Relógio Simples Minimalista" e "Relógio Minimalista Couro", "Caixinha de Som BT" e "Caixinha de Som BT Portátil". Os outros produtos recebem padrões fixos, iguais a cada carga (`provisional/defaults.ts`): SKU com a sigla da categoria e 3 números tirados do id, a mesma regra do catálogo; EAN "—"; sem marca nem promoção; e 30 un. no "Depósito", com mínimo 10, ideal 40 e sem última entrada.

**Movimentações no navegador.** Sem o `POST`, as movimentações ficam no `localStorage` (`iconix.erp.movimentacoesEstoqueProvisorias`) e são refeitas sobre os exemplos a cada carga: uma entrada de 56 un. na Pilha AA (4 un.) continua em 60 un. depois de recarregar a página. Cada navegador tem as suas. Na navegação privada, ou com os dados do site bloqueados, elas valem até recarregar. As datas dos exemplos andam com o dia ("Hoje, 07:45" continua hoje amanhã), então a última entrada do exemplo só vale até a primeira compra registrada do produto, e a última contagem ("Hoje, 08:30") até o primeiro inventário: depois, as duas saem só das movimentações. As entradas de hoje somam às do Figma no card "Entradas do dia" (+84 unidades, NF-e #4412 e #4409); a acurácia (98,4%) e o último balanço (há 3 dias) são fixos. Sem a rota de estoque, o adaptador busca `GET /api/v1/products` para montar o estoque, então uma página que também lista os produtos faz essa busca duas vezes até a rota existir.

**Mínimos no navegador.** Sem o `PATCH /api/v1/stock/:productId`, o mínimo alterado pelo "Alterar mínimo" fica no `localStorage` (`iconix.erp.minimosEstoqueProvisorios`), pelo id do produto, e substitui o do exemplo ou o padrão a cada carga; as movimentações são refeitas por cima dele. Como nas movimentações, cada navegador tem os seus, e na navegação privada eles valem até recarregar. No `PATCH` o 404 também quer dizer "produto não encontrado", então só o "Cannot PATCH ..." conta como rota que não existe.

**Regras.** CRÍTICO é abaixo do mínimo, ou sem nada em estoque. ATENÇÃO vai do mínimo até um quarto do caminho para o ideal. Acima disso é NORMAL, com as legendas "Acima do mín" (até a metade do caminho), "Regular" (até 80%) e "Saudável". O selo da linha de Produtos & Preços segue a prioridade Inativo, Reposição (estoque CRÍTICO), Promoção, Mais Vendido e Ativo, e o desconto é calculado pelos preços.

**Divergências do Figma resolvidas.** O mesmo produto aparece com EANs diferentes nas duas telas: ficam os da tela de Estoque, que também aparecem no painel Nova Entrada. O "-16 un p/ ideal" da Pilha AA é a distância até o mínimo (4 − 20) e vira "p/ mín". De R$ 119,90 por R$ 99,90 o desconto é de 17%, e não os -15% do Figma. A Caixinha é #EL-890 no ERP, como no Figma, mas EL-099 nos dados provisórios do catálogo.

**Contrato esperado.** Preços em centavos e datas em ISO 8601.

- Produto: os campos opcionais `brand`, `variant` (detalhe), `sku` (único), `barcode` (EAN-13, único), `originalPrice` (preço "de", só em promoção) e `isBestSeller`. Cada campo que o backend mandar já vale no lugar do provisório. Em `brand`, `variant`, `barcode` e `originalPrice`, `null` também vale (o produto não tem); `sku` e `isBestSeller` devem vir sempre preenchidos, e um `null` neles fica no provisório.
- `GET /api/v1/products/:id/price-history` devolve `[{ "sellingPrice", "costPrice", "changedAt" }]`.
- `GET /api/v1/stock` devolve `[{ "productId", "currentStock", "minStock", "idealStock", "unit": "un", "locationId", "location": "Corredor A-02", "sublocation": "Gaveta 01 (Balcão)", "lastEntry": { "date", "supplierName", "invoiceNumber" } }]`, com `lastEntry` nulo quando não houve entrada.
- `POST /api/v1/stock/movements` recebe, em JSON, `{ "productId", "type": "purchase" | "return" | "adjustment" | "inventory", "quantity", "date": "AAAA-MM-DD", "supplierId", "invoiceNumber", "unitCost", "lot", "expiresAt", "reason" }`, com os seis últimos opcionais, e devolve o item de estoque atualizado. A quantidade é sempre positiva: o ajuste tira e o inventário troca o estoque pela quantidade contada. Responde 400 para quantidade inválida ou ajuste maior que o estoque, e 404 para produto inexistente.
- `PATCH /api/v1/stock/:productId` recebe, em JSON, `{ "minStock" }` (inteiro a partir de zero) e devolve o item de estoque atualizado. Responde 400 para mínimo negativo, decimal ou vazio, e 404 para produto inexistente (task [Back] #183).
- `GET /api/v1/stock/movements` devolve as movimentações, com `id`, `createdAt`, `previousStock` e `resultingStock`.
- `GET /api/v1/stock/summary` devolve `{ "critical", "todayEntries": { "units", "invoiceNumbers" }, "inventoryAccuracy", "lastCountAt", "lastInventoryAt" }`, com a acurácia de 0 a 100.
- `GET /api/v1/suppliers` e `GET /api/v1/stock/locations` devolvem `[{ "id", "name" }]`.

**Como apagar.** Quando uma rota passa a responder, o 404 deixa de acontecer e os dados reais entram sem mudar as telas. Aí basta apagar o trecho marcado "PROVISÓRIO" do adaptador e, quando tudo tiver chegado, a pasta `provisional/`. As rotas de leitura e de gravação do estoque precisam chegar juntas: com o `GET` real e o `POST` provisório, a entrada ficaria só no navegador. No `POST` de movimentações e no histórico de preço, o 404 também quer dizer "produto não encontrado", então só a resposta do NestJS para rota desconhecida ("Cannot POST ...") conta como rota que não existe.

## Gestão & Estoque

A página `/estoque` segue o Figma "Gestão & Cadastro de Estoque": o que está acabando, o que chegou hoje e onde cada produto fica. Nome, foto, categoria e preços são os reais (`GET /api/v1/products`); estoque, SKU e EAN vêm do `useStock` e do `useProductExtras` (veja "Dados provisórios" acima). Entram os produtos com estoque controlado, os "monitorados"; sem a rota de estoque, são todos. O código fica em `src/presentation/pages/StockPage`.

- **Cabeçalho:** trilha "Catálogo › Gestão de Estoque" (o "Catálogo" leva a Produtos & Preços) com o chip "v2.4", e "N monitorados • N críticos • Última contagem". O "N críticos" liga o filtro de críticos.
- **Cards:** Reposição urgente (os críticos, com os nomes e "Filtrar →"), Entradas do dia (unidades e NFs de hoje) e Acurácia de inventário (anel de progresso e a data do último balanço; o relatório de acurácia ainda não existe, então o card não tem "Ver Relatório").
- **Filtros:** busca por SKU (com ou sem "#"), EAN ou nome, sem diferenciar acentos; Categoria; Situação (Crítico, Atenção ou Normal); Local (as áreas de `GET /api/v1/stock/locations`); o chip "Críticos (N)", que é o mesmo filtro da Situação "Crítico"; e o recarregar, que busca produtos e estoque de novo e limpa os filtros (a marcação fica). Todo filtro volta para a página 1.
- **Tabela:** as colunas do Figma. O selo e a legenda da pílula seguem o `stockRules.ts` (veja "Regras" acima): "-16 un p/ mín" no CRÍTICO, "+2 un p/ mín" no ATENÇÃO e "Acima do mín", "Regular" ou "Saudável" no NORMAL. "Repor" aparece só na linha crítica; nas outras, "+ Entrada". O ⋮ tem "Editar produto" (o formulário de Produtos), "Ver movimentações" e "Alterar mínimo". O rodapé tem "Itens por pág" (6, 15 ou 30) e a paginação com setas.
- **Atalhos:** F2 vai para a busca (pela moldura), F6 é a Nova Entrada, F7 abre as movimentações, F8 é o Balanço, Espaço marca a linha em foco (ou o único produto na tela, depois de ler o EAN) e L leva o foco à busca, pronta para o leitor. Uma leitura do leitor fora de um campo também vai para a busca.
- **Imprimir e Exportar:** usam as linhas marcadas, mesmo as escondidas pelos filtros; sem marcação, as filtradas. Imprimir abre a janela de impressão só com uma folha simples (`StockPrintSheet`); Exportar baixa `estoque-AAAA-MM-DD.csv` pelo `downloadCsv`.
- **Alterar mínimo (⋮ da linha e do cartão, #184):** abre um `Dialog` com o mínimo atual do produto. Aceita só inteiro a partir de zero; negativo, decimal ou vazio mostram o erro embaixo do campo e nada é enviado. Enquanto salva, o botão vira "Salvando..." desabilitado e o Esc não fecha. Gravado pelo `updateMinStock` do `useStock` da página, a linha, o selo, o chip "Críticos (N)" e o card "Reposição urgente" mudam sem recarregar, e Produtos & Preços (selo e filtro "Reposição") usa o mínimo novo. Sem conexão, ou com o produto excluído (404), a mensagem fica no diálogo e o mínimo anterior continua. O mínimo é por produto, como o `StockItem` e a coluna Mínimo do Figma; a decisão do PO (por produto, global ou global com exceção) está pendente, e um mínimo global trocaria o diálogo por um campo "Mínimo padrão" na página.
- **Movimentações (botão e F7, #180):** a "Lista de Movimentações" com o "Impacto no Balanço" do v2 do Figma (`StockMovementsDialog`), sobre o `GET /api/v1/stock/movements`; pelo ⋮, só as do produto, com a última entrada.
  - **Impacto no balanço:** no período escolhido (Hoje, 7 ou 30 dias, Este mês ou Todo o período; abre em "Últimos 30 dias", como no v2), em dinheiro ao custo: "Entradas ao custo" (compra, devolução de cliente e o ajuste ou o inventário que somam), "Perdas / quebras ao custo" (quebra e o ajuste ou o inventário que tiram, com a parte do estoque que isso representa) e "Vendas (PDV) ao custo". A devolução ao fornecedor não é perda e entra só no "Saldo no balanço", a soma de tudo com sinal. Uma compra de 10 un. a R$ 8,20 e uma quebra de 2 dão entrada de R$ 82,00 e perda de R$ 16,40. O custo é o gravado na movimentação (o painel manda o custo do produto) ou, sem ele, o custo atual do produto. Os cards ficam em `BALANCE_CARDS` (`movementList.ts`): o v2 desenha também a versão do estado vazio (impacto líquido, itens movimentados e entradas fiscais).
  - **Lista:** da mais nova para a mais antiga, 10 por página, com data, produto e SKU, tipo ("Compra com NF-e", "Devolução de cliente", "Devolução para fornecedor", "Ajuste manual", "Quebra / Avaria", "Inventário", "Venda PDV"), a entrada ou saída ("+10 un", "-2 un"; no inventário, "= 42 un (saída de 3 un)"), o valor ao custo e a NF ou o motivo, com o estoque antes e depois. Filtra pelo período, pelo tipo e por produto, SKU, EAN, NF ou motivo; o impacto segue os mesmos filtros. O período é filtrado no navegador, pela data da movimentação.
  - **Estados:** esqueleto enquanto carrega; sem nenhuma movimentação, o aviso e "Novo Ajuste Manual"; sem resultado nos filtros, "Nenhuma movimentação de estoque encontrada" com "Limpar filtros e ver recentes"; no erro, o aviso com "Tentar novamente". "+ Novo Ajuste" fecha a lista e abre o painel na aba de ajuste, com o produto da lista. No celular, as linhas viram cartões e a lista ocupa a tela.
- **Celular:** abaixo de 768px, os cards empilham, os filtros ficam um por linha com 44px de toque, cada produto vira um cartão (nome, SKU, situação, estoque, local, "Repor" ou "+ Entrada", "Ajuste" e ⋮) e a barra de atalhos sai. Em 360px não há rolagem lateral; os testes não medem isso (o jsdom não calcula layout), então confira no navegador.

**Ligação com o painel Nova Entrada & Movimentação (#134).** Os botões que registram movimentação ("Nova Entrada / Ajuste" e F6, "Repor", "+ Entrada", "Ajuste", "Balanço" e F8) chamam uma função só, `openMovementPanel` em `StockPage.tsx`, com o pedido montado em `movementRequest.ts`: aba, tipo de operação, produto e quantidade ("Repor" pede o que falta até o ideal, +56 un na Pilha AA). A função guarda o pedido e abre o `StockMovementPanel` com ele (veja "Painel Nova Entrada & Movimentação" abaixo). O painel grava pelo `registerMovement` do `useStock` da página, então a linha e os cards mudam na hora, e o aviso ("Entrada registrada", "Ajuste registrado") sai no `StatusToast` da página.

**Fixo por enquanto:** o "v2.4" da trilha, porque o ERP ainda não publica uma versão. A acurácia (98,4%) e a última contagem vêm do `stockApi`, como o resto do estoque. As categorias "Eletro", "Informática" e "Acessórios" do Figma não existem no backend, então a linha mostra a categoria real do produto.

## Painel Nova Entrada & Movimentação

`StockMovementPanel` (`src/presentation/components/StockMovementPanel`) é o painel lateral do Figma (frame "Html → Body") em que se registra a chegada de mercadoria por NF ou se corrige o estoque. Ele grava pelo `useStock`, então, até o backend ter o módulo de estoque, as movimentações ficam no navegador (veja "Dados provisórios").

- **Abas:** "Entrada por NF/Compra", com a grade 2×2 do painel do v2 (Compra com NF-e, Devolução, Ajuste / Quebra e Inventário Geral; as duas últimas levam à outra aba), e "Ajuste Manual / Balanço", com a "Natureza da Operação / Tipo de Ajuste" da tela de ajuste do v2: Ajuste manual, Quebra / Avaria e Inventário (Balanço), cada um com a regra embaixo. A devolução pergunta a origem ("Devolução de cliente", que soma, ou "Devolução para fornecedor", que tira) e o ajuste manual, o sentido ("Retirar", o padrão, ou "Adicionar"); a quebra só tira. A aba acompanha a operação, e o foco segue para a natureza escolhida quando a grade da entrada troca a aba.
- **1. Identificação do produto:** o campo "Código de Barras (EAN) ou SKU" sugere produtos pelo nome, pelo SKU ou pelo EAN, e o Enter escolhe (a leitura do leitor termina com Enter). Um código que não existe mostra "Produto não encontrado". O cartão mostra foto, SKU, categoria, local e a situação ("4 UN (CRÍTICO)").
- **2. Dados da movimentação:** na compra, o número da NF-e e o fornecedor são obrigatórios; o fornecedor já vem o da última entrada do produto. A data começa em hoje e não aceita data futura. A quantidade tem − e +, e o resultado aparece ao vivo ("Estoque: 04 un + 56 un = 60 un"), com "Meta Ideal Atingida", "Acima do mínimo" ou "Ainda abaixo do mínimo". No inventário, a quantidade começa no estoque que o sistema tem.
- **3. Custos & Precificação:** o custo unitário e o preço sugerido começam com os preços reais do produto. O custo do lote é unitário × quantidade, e a margem bruta é (preço − custo) ÷ preço. O preço sugerido serve só para a margem: o painel não muda o produto e não grava esse preço. Lote e validade (mês/ano) são opcionais.
- **Rodapé:** com "Imprimir etiquetas térmicas..." marcada (o padrão na entrada), o navegador abre a impressão da etiqueta do produto (nome, preço, SKU e EAN) depois de gravar e de o painel fechar. A folha é a `LabelSheet` de Produtos & Preços (`presentation/components/LabelSheet`), então as duas telas imprimem a mesma etiqueta.
- **Teclado e acessibilidade:** F6 e Enter confirmam, L e F2 levam ao código, e Esc, "ESC ×", "Cancelar" e o clique fora fecham, perguntando antes se há dados preenchidos. O foco fica preso no painel e volta para o botão que o abriu; aberto por uma tecla (F6, F8) ou com a linha fora da tela depois de gravar (filtro "Críticos"), vai para o `fallbackFocusRef`, o título da página. Sem produto escolhido, o foco já começa no código, pronto para o leitor. No celular (abaixo de 768px), o painel ocupa a tela toda, com o rodapé fixo e alvos de 44px.

| Prop | Para quê |
| --- | --- |
| `open` | Mostra o painel. Cada abertura começa do zero e busca os produtos de novo |
| `initialTab` | `"entry"` (padrão) ou `"adjustment"` |
| `initialOperation` | Quando a operação não é a padrão da aba, como `"inventory"` no "Balanço" e no F8. Quando vem, decide a aba |
| `initialProductId` | Produto já escolhido ("Repor", "+ Entrada", "Ajuste") |
| `initialQuantity` | Quantidade já preenchida; no "Repor", `getQuantityToIdeal` (`domain/stock/stockRules.ts`), o "+56 un" da Pilha AA |
| `stock` | O `useStock()` da página. Com ele, a linha e os cards mudam na hora em que o painel grava. Sem ele, o painel carrega o estoque sozinho e a página atualiza o dela no `onSaved` |
| `onClose` | Fechar, gravando ou não |
| `onSaved` | Recebe `{ item, movement, message }` antes de fechar: o estoque atualizado do produto, o que foi gravado e o aviso que a página mostra no `StatusToast` ("Entrada registrada", "Ajuste registrado", "Quebra registrada") |
| `fallbackFocusRef` | Recebe o foco ao fechar quando não há botão para onde voltar (opcional; na tela de Estoque, o título) |

Na tela de Estoque: F6 e "Nova Entrada / Ajuste" abrem sem produto; "Repor" passa o produto e a quantidade até o ideal; "+ Entrada" passa o produto; "Ajuste" passa o produto e `initialTab="adjustment"`; "Balanço" e F8 passam `initialTab="adjustment"` e `initialOperation="inventory"`. Com o painel aberto, os atalhos da página ficam quietos (ele é um diálogo modal), o F6 de dentro dele confirma e o L leva ao código do painel, e não à busca da página. O painel fica sempre montado na página, com `open`, porque a etiqueta é impressa depois que ele fecha.

## Backend hospedado futuramente

Troque `VITE_API_URL` pela URL HTTPS do backend. Em desenvolvimento, o proxy do Vite encaminha `/backend/*` para esse endereço. O build web usa a URL diretamente; a equipe do backend deve permitir a origem do ERP em `CORS_ORIGINS`.

```sh
pnpm build:erp
pnpm preview:erp
```

O build fica em `apps/erp/dist`. Configure o servidor web para servir `index.html` nas rotas do frontend (`/produtos`, por exemplo). As variáveis `VITE_*` são públicas e incorporadas ao build: não use segredos e gere um novo build quando mudar a URL. Sem `VITE_API_URL`, o build usa `/backend`, que deve ser encaminhado à API por um proxy reverso na hospedagem. O preview não substitui um servidor de produção.

Para o login funcionar, o cookie de refresh (`SameSite=Strict`, `Secure` em produção) precisa voltar ao backend:

- **Com o proxy `/backend`:** reescreva também o `Path` do cookie de `/api/v1/auth` para `/backend/api/v1/auth` (no nginx, `proxy_cookie_path /api/v1/auth /backend/api/v1/auth;`).
- **Com `VITE_API_URL`:** o backend precisa estar no mesmo site do ERP (por exemplo, `erp.loja.com.br` e `api.loja.com.br`), e a origem do ERP precisa estar em `CORS_ORIGINS`.
- **Em produção:** defina `JWT_SECRET` no backend.

## Rotas e validação

| Caminho | Página |
| --- | --- |
| `/login` | Login do ERP, fora da moldura; todas as outras rotas exigem a sessão |
| `/` | Abre `/produtos`: o ERP não tem painel inicial |
| `/produtos` | Listagem, cadastro, edição e exclusão de produtos |
| `/estoque` | Gestão & Movimentação de Estoque: estoque de cada produto, filtros, impressão, planilha e o painel Nova Entrada & Movimentação |
| `/caixa-pdv`, `/historico-de-vendas` e `/fechamento-de-caixa` | Telas de caixa que saíram do ERP (o caixa é o app PDV): o link antigo abre `/produtos` |

Configurações (dados das lojas, usuários do ERP com perfil e permissões, impressora de etiquetas e leitor de código de barras) não aparece no menu até ter tela; depende do cadastro de usuários e de lojas no backend. Quando ela entrar, a rota vai em `src/routes.tsx` e o item, em `NAV_ITEMS` do `Sidebar`. O endereço antigo `/configuracoes` cai na página 404.

```sh
pnpm --filter erp test
pnpm --filter erp lint
pnpm build:erp
```
