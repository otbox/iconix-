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
| `/categorias`          | `CategoriesPage`     | um carrossel por categoria     |
| `/carrinho`            | `CartPage`           | resumo do carrinho com o total |
| `/produtos/:productId` | `ProductDetailsPage` | produto normal e em promoção   |
| `/perfil`              | —                    | saiu: redireciona para `/`     |
| qualquer outro         | `NotFoundPage`       | 404                            |

Os caminhos ficam centralizados em `src/routePaths.ts`. Use `ROUTE_PATHS` em vez de escrever a URL na mão em links e rotas.

As abas da navegação são só as que abrem uma página pronta: "Início", "Categorias" e "Carrinho" (US-16, #188). A aba "Perfil" do Figma saiu, porque não há conta de cliente nem tela de perfil. Um link antigo para uma página que saiu (`REMOVED_PATHS`, em `routePaths.ts`) leva à vitrine com `replace`, sem cair no 404 e sem deixar o endereço antigo no "voltar". Para tirar outra página, apague a rota e ponha o caminho nessa lista.

Os filtros da vitrine ficam na URL (`/?categoria=Eletrônicos&busca=som`), para o botão "voltar" funcionar e para dar para compartilhar o link já filtrado. Quem cuida disso é o hook `useCatalogFilters` (`features/products/hooks`), usado pela vitrine e pela busca do header. A busca é pelo nome do produto e ignora acento e maiúscula ("relogio" encontra "Relógio"). Trocar a categoria ou a busca volta para o topo da vitrine, para o cliente ver o começo dos resultados: no celular, busca e chips ficam grudados no topo e podem ser usados de qualquer ponto da rolagem. O "voltar" do navegador devolve a posição de antes.

Os chips de categoria seguem a ordem do Figma ("Todos", "Roupas", "Eletrônicos", "Bijuterias", "Relógios"), guardada em `features/products/placeholders/categoryOrder.ts`; as categorias fora dessa lista vêm depois, em ordem alfabética. É um dado provisório: quando a API de categorias informar a ordem de exibição (#92), o arquivo sai. O backend ainda não tem "Roupas", "Bijuterias" nem "Relógios", então os chips mostram só as categorias que vierem nos produtos.

Sem filtro e sem busca, a vitrine fica como a tela "Catálogo de Produtos" do Figma: a faixa amarela da loja ("Loja Aberta • Entrega expressa na Grande Vitória" e "Hoje até 19h"), de ponta a ponta e, no celular, colada nos chips; o título "Todos os produtos" com a contagem de itens; e, depois da grade, o card "Garantia Loja ES". Com uma categoria ou uma busca, os três somem. A faixa (`StoreStatusBanner`) e o card (`WarrantyCard`) ficam em `features/store/components` e leem os textos de `storeInfo.ts` (dados provisórios, ver abaixo).

Com uma categoria ou uma busca, a vitrine fica como a tela "Eletrônicos Filtrados": sem título visível (o `h2` continua para o leitor de tela), só a linha "3 produtos encontrados em [Eletrônicos ×]". O botão de ajustes do Figma ficou de fora, porque não tem ação. Com um número ímpar de produtos, o card "Procurando mais?" (`LookingForMoreCard`) ocupa a célula que sobra na grade, e o "Ver todas" dele tira categoria e busca (`clearFilters` do `useCatalogFilters`). Na grade de 3 colunas do tablet, o card fica escondido quando cairia sozinho numa linha nova (`ProductGrid.module.css`).

Sem resultado, a tela "Nenhum Produto Encontrado": nada visível acima do painel branco de ponta a ponta (`ShowcaseMessage` com `variant="panel"`), que no celular cola nos chips. "Limpar busca" aparece quando há busca e tira só ela; "Ver todas as categorias" aparece sempre, tira categoria e busca e leva o foco ao chip "Todos". Abaixo do painel, "Confira também" (`SeeAlsoProducts`; "Mais buscados na semana" no Figma) mostra 4 cards compactos (`ProductSuggestions`) com os primeiros produtos do catálogo, na ordem em que o backend os manda: não há ranking de buscas. O erro ao carregar e o catálogo vazio usam o mesmo painel, colado no header. A contagem continua numa região "status" escondida, então o leitor de tela anuncia o resultado mesmo sem ela aparecer.

## Design system

O visual segue o protótipo "Loja ES" do Figma (exportado em PNG na pasta `material do apoio/figma` do grupo, fora deste repositório). Os tokens ficam em `src/index.css`, com os mesmos nomes do Figma (papéis de cor do Material 3):

- **Cores:** `--color-primary-container` (amarelo da marca), `--color-surface-*`, `--color-on-surface`, `--color-error` etc.
- **Tipografia:** Plus Jakarta Sans (pacote `@fontsource-variable/plus-jakarta-sans`, sem depender do Google Fonts). Use `font: var(--font-headline-md)` e afins.
- **Espaçamento:** `--space-2xs` (4px) até `--space-3xl` (64px); margens laterais `--gutter-mobile` e `--gutter-desktop`; conteúdo até `--container-max` (1200px).
- **Topo da página:** `--header-height` (altura do header grudado no topo) e `--page-top-spacing` (espaço entre o header e o conteúdo: 12px no celular, como no Figma, e 32px a partir de 768px).
- **Faixa de ponta a ponta:** a classe global `full-bleed` (`index.css`) leva um elemento de dentro do `<main>` de uma borda à outra da tela e devolve a margem lateral como recuo, então o conteúdo dele continua alinhado com o resto. Para colar a faixa no header, adicione `margin-top: calc(-1 * var(--page-top-spacing))`. Não mude a margem nem o recuo laterais do mesmo elemento.
- **Ícones:** [lucide-react](https://lucide.dev/).

Nos CSS Modules, use só os tokens, nunca cores ou tamanhos soltos.

Layout responsivo: abaixo de 1024px a navegação principal é a barra de abas fixa no rodapé (como no Figma); a partir de 1024px ela sobe para o header, ao lado da busca.

No celular, a vitrine tem o topo fixo do Figma, com 144px: marca, busca e a faixa dos chips de categoria. Os chips continuam sendo renderizados pela vitrine (`CategoryFilter`, com as categorias que ela já carregou, sem outra chamada ao backend), mas a faixa deles gruda logo abaixo da busca, sobe sobre os 12px de baixo do header e cobre a sombra dele. Nas páginas sem chips, o header tem 104px. A partir de 768px os chips voltam a rolar com a página, e em telas muito baixas (até 480px de altura: celular deitado, zoom alto) header e chips rolam juntos com ela.

A exceção são as telas de detalhe (hoje, a página do produto): no celular elas trocam o header pela barra do Figma ("← Vitrine | Detalhes Do Produto | compartilhar", com o texto do Figma) e ficam sem a barra de abas. Para uma rota nova ter essa barra, basta declarar `handle: { detailsBarTitle: '...' }` nela (tipo em `src/routeHandle.ts`); o `AppLayout` lê esse valor com `useMatches`. No computador continua o header normal. A barra tem 64px e o título usa 18px, como no Figma, a partir de 390px; abaixo disso ele fica menor (16px nos 375px do Figma, 14px nos 360px dos Androids) e, em 320px, quebra em até duas linhas em vez de ser cortado.

## Compartilhar o produto

O botão de compartilhar (`components/ShareButton`) fica na barra de detalhe do celular e, no computador, ao lado do "← Vitrine" da página do produto. Ele compartilha o endereço do produto (origem do site + `/produtos/<id>`, sem a query) com o título da aba, em três níveis (`shareLink.ts`): o compartilhamento do próprio celular (`navigator.share`); se o navegador não tiver, copia o link (`copyText`, de `components/CopyButton`) e mostra "Link copiado"; se nem isso funcionar, abre uma caixa com o link para copiar à mão, que fecha no X, no Esc ou num novo toque no botão. Cancelar o compartilhamento não mostra erro.

- Compartilhar e copiar só funcionam em HTTPS (ou `localhost`). No celular, confira com o catálogo publicado.
- Quem abre o link cai direto em `/produtos/<id>`: a hospedagem precisa devolver o `index.html` para qualquer caminho (fallback de SPA), senão dá 404 antes de o React carregar.

## Página do produto

A página do produto (`features/products/components/ProductDetails`) segue as duas telas do Figma, e quem escolhe a tela é o preço "de" do produto (`getProductExtras`). Como o backend ainda não manda o preço "de", hoje todo produto abre na tela sem promoção; a outra fica pronta para quando o campo chegar. As duas são montadas com os mesmos blocos, em cards brancos:

- **Sem promoção** ("Detalhe do Produto: Relógio Simples"): pílula de entrega, selo "Em Estoque" na foto, categoria e coleção com a referência ("Ref: #RL-065"), preço, descrição na caixa cinza, cards de garantia e de retirada, o card "Falar sobre este produto" e o rodapé de atendimento.
- **Em promoção** ("Detalhe: Caixinha de Som BT (Promoção)"): faixa de entrega de ponta a ponta, selo "Oferta Ativa" e botão de ampliar a foto, miniaturas (quando há mais de uma foto), "Promoção" com o preço antigo riscado, a economia, a descrição, os destaques, o card "Atendimento Imediato Loja ES" e, no fim, o card da garantia.

No computador, a foto fica numa coluna e as informações na outra; o card "Falar sobre este produto" fica embaixo da coluna das informações.

- O preço é só o real do produto: o à vista (`cashPrice`) em destaque e o do cartão (`cardPrice`) menor, embaixo. O parcelamento ("em até 2× de R$ 32,50") e as formas de pagamento ("Pagamento via Pix ou Cartão na entrega") do Figma ficaram de fora: não há regra de parcelas nem de pagamento no backend, e o catálogo não promete o que a loja não confirmou.
- O ERP ainda aceita uma foto só por produto. Para mostrar as miniaturas do Figma, o exemplo provisório da Caixinha repete a mesma foto 3 vezes.

- Os ícones dos destaques saem de palavras do texto ("bluetooth", "bateria", "água"); os outros destaques ganham um ✓.
- A foto ampliada abre em tela cheia (`Dialog`, abaixo) e fecha no X ou no Esc, com o foco de volta no botão de ampliar.

## Falar sobre este produto

O card de atendimento da página do produto (`ProductInquiryCard`, em `ProductDetails`) segue as duas telas do Figma: no produto normal, o botão "Falar sobre este produto", a prévia da mensagem numa linha e "Copiar referência (#RL-065)"; na promoção, "Atendimento Imediato Loja ES", o aviso com o produto e a referência e "Copiar código #EL-099". Nos dois, o botão abre a folha "Iniciar Atendimento" (`features/whatsapp/components/StartChatSheet`), com a mensagem pronta, "Enviar Mensagem", "Copiar referência do produto" e o horário de atendimento.

- A mensagem é `buildProductInquiryMessage` (`features/whatsapp/productInquiryMessage.ts`): "Olá, Loja ES! Gostaria de tirar dúvidas sobre o produto: Relógio Simples (Ref: #RL-065).". A prévia do card mostra o começo dela. No Figma a prévia diz "Olá! Tenho interesse no produto…"; vale a da folha, que é a enviada.
- "Enviar Mensagem" chama `openWhatsAppChat` (`features/whatsapp/whatsAppLink.ts`), que abre a conversa numa aba nova no próprio toque, como o "Pedir" do carrinho: `wa.me` no celular e WhatsApp Web no computador. A folha continua aberta, com o aviso e o link "Abrir o WhatsApp", para o caso de o navegador bloquear a aba.
- Os botões de copiar (`components/CopyButton`) copiam a referência com o "#" (ex.: "#RL-065") e trocam o rótulo por "Referência copiada" por 3 segundos, também anunciado ao leitor de tela. Sem área de transferência (fora do HTTPS), mostram "Não foi possível copiar #RL-065".
- A folha fecha no X, num toque fora dela e no Esc, com o foco de volta no "Falar sobre este produto".
- A referência é o `code` do produto, que o backend gera; dado provisório, só o horário de atendimento, de `storeInfo.ts`.

## Caixas sobre a página (`Dialog`)

`components/Dialog` abre um `<dialog>` nativo com `showModal()`: o resto da página fica inerte (o Tab não chega nela), o foco vai para o primeiro controle da caixa, e o Esc ou um toque no fundo escurecido fecham. Ao fechar, o foco volta para o botão que abriu a caixa: passe esse botão em `returnFocusRef`, porque no Safari tocar num botão não dá foco a ele. A caixa é controlada (`open` e `onClose`), o visual de cada uso vai na `className` e, com ela aberta, a página de trás não rola.

- Com `variant="sheet"`, a caixa vira a folha presa ao rodapé do Figma: largura toda no celular (no computador, até `--sheet-max-width`, centralizada embaixo), cantos de cima arredondados, página atrás escurecida e desfocada, e sobe do rodapé ao abrir (menos com "reduzir movimento"). A alça e o recuo vão num elemento de dentro, como em `StartChatSheet`, para só um toque no fundo fechar a folha.
- O jsdom não implementa `showModal`. O `src/test/dialogPolyfill.ts`, carregado pelo `setupTests.ts`, imita o que os componentes usam: abrir, focar o primeiro controle, fechar com o Esc e disparar o evento `close`.

## Prévia do link compartilhado e ícones

Quando alguém cola o link do catálogo no WhatsApp, Instagram ou Facebook, a prévia (título, descrição e imagem) vem das tags Open Graph do `index.html`. Os robôs que montam essa prévia não executam JavaScript, por isso as tags ficam no HTML estático. A prévia é a mesma para qualquer link do catálogo; uma prévia diferente por produto exigiria renderização no servidor.

- **`VITE_PUBLIC_URL`** (no `.env` do build de produção): endereço público do catálogo. O plugin `vite.public-url-plugin.ts` usa esse valor para montar a URL absoluta de `og:image`, que os robôs exigem. Sem a variável, o build avisa e a URL fica relativa (a prévia sai sem imagem).
- **Sem `og:url`, de propósito:** o `index.html` é o mesmo para todas as páginas, então ela apontaria sempre para a home, e o Facebook levaria o link de um produto para lá.
- **Imagens** em `public/`: `favicon.svg` (símbolo "L" amarelo do Figma), `apple-touch-icon.png` (180×180, ícone de "adicionar à tela inicial" do iPhone) e `og-image-v1.png` (1200×630, imagem da prévia).
- **Trocar a imagem da prévia:** edite `brand-assets/og-image.html` e gere o PNG com o Chrome (comando abaixo). Depois **mude o número da versão** no `index.html` e apague a imagem antiga de `public/`: WhatsApp e Facebook guardam a prévia em cache pelo endereço da imagem. O teste `vite.public-url-plugin.test.ts` confere se a imagem citada no `index.html` existe em `public/`.
- **Trocar o ícone do iPhone:** `public/apple-touch-icon.png` sai de `brand-assets/apple-touch-icon.html`, com o mesmo comando em 180×180.
- O símbolo "L" está desenhado em três arquivos: `public/favicon.svg`, `brand-assets/apple-touch-icon.html` e `brand-assets/og-image.html`. Mudar o símbolo exige mudar os três e gerar os PNGs de novo.

Nesse modo o Chrome só aceita caminhos completos: o template vai como `file:///` e a imagem, com o caminho inteiro até `public/`. Rode depois do `pnpm install`, porque o template carrega a fonte de `node_modules`. No Windows, o executável costuma ficar em `C:\Program Files\Google\Chrome\Application\chrome.exe`.

```sh
# imagem da prévia (troque <repo> pelo caminho da pasta do repositório)
chrome --headless=new --hide-scrollbars --window-size=1200,630 --screenshot="<repo>/apps/catalog/public/og-image-v2.png" "file:///<repo>/apps/catalog/brand-assets/og-image.html"

# ícone do iPhone
chrome --headless=new --hide-scrollbars --window-size=180,180 --screenshot="<repo>/apps/catalog/public/apple-touch-icon.png" "file:///<repo>/apps/catalog/brand-assets/apple-touch-icon.html"
```

## QR Code da loja

O QR Code do cartão impresso abre a vitrine do catálogo. Ele é gerado por `scripts/generate-store-qr.ts`, só quando o endereço muda (não faz parte do build):

```sh
pnpm --filter catalog qr:store                        # destino: VITE_PUBLIC_URL do .env
pnpm --filter catalog qr:store https://linktr.ee/loja # outro destino, sem mudar código
```

- **Saída** em `apps/catalog/store-qr/` (fora do git): `qr-loja.svg` (vetorial, para a gráfica) e `qr-loja.png` (1200 px, para WhatsApp e Instagram). Preto sobre branco, margem de 4 módulos e correção de erro Q, para ler mesmo com o cartão um pouco gasto.
- **Recusa** URL vazia, sem HTTPS ou desta máquina (`localhost`, `127.x`, mesma regra de `isLocalMachineUrl`): o comando para com a mensagem do problema e não gera arquivo.
- Imprima só com o endereço definitivo: um cartão já impresso não muda de destino.

## Estrutura

```
src/
├── main.tsx          # monta o React e o RouterProvider
├── routes.tsx        # árvore de rotas (reaproveitada nos testes)
├── routePaths.ts     # caminhos de cada página
├── routeHandle.ts    # dados extras das rotas (ex.: barra de detalhe no celular)
├── index.css         # tokens de design (cores, espaçamentos) e estilos globais
├── components/       # componentes genéricos (layout, header, botão, navegação, caixa modal, copiar)
├── features/         # código de cada domínio do catálogo
│   ├── cart/         # estado do carrinho (CartProvider e useCart), salvo no navegador
│   ├── products/     # tipos, chamadas à API, hooks e componentes de produto
│   │   └── placeholders/  # PROVISÓRIO: dados que o backend ainda não manda
│   ├── store/        # faixa da loja e card de garantia; dados da loja PROVISÓRIOS (storeInfo.ts)
│   └── whatsapp/     # conversa com a loja: link do WhatsApp, mensagem do produto e a folha "Iniciar Atendimento"
├── pages/            # uma pasta por página/rota; só junta as features
├── services/         # cliente HTTP do backend
└── test/             # apoio aos testes (ex.: polyfill do <dialog> para o jsdom)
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
- O botão "Pedir" monta o pedido (`CartOrder`, em `cartOrder.ts`: produtos que ainda estão no catálogo, com nome, quantidade e preço em centavos, mais o total) e chama `placeOrder`, que abre o WhatsApp da loja numa aba nova com a mensagem já escrita: saudação, uma linha por produto (quantidade, nome e valor) e o total estimado. Falta só o cliente tocar em enviar. No celular abre o aplicativo (`wa.me`); no computador, o WhatsApp Web (`web.whatsapp.com`). A mensagem fica em `whatsAppOrder.ts`; o link, a detecção do aparelho e a abertura da conversa (`openWhatsAppChat`), em `features/whatsapp/whatsAppLink.ts`, que a página do produto também usa.
- O número da loja vem de `VITE_STORE_WHATSAPP_NUMBER` (`.env`, ver `.env.example`), no formato internacional com DDI e DDD (`+55 11 97327-0076` ou `5511973270076`; espaços, parênteses e hífens são ignorados). Sem a variável, ou com um valor que não tem de 10 a 15 dígitos, vale o padrão `DEFAULT_STORE_WHATSAPP_NUMBER` (WhatsApp do Sergio, `5511973270076`), e o valor inválido gera um aviso no console. Quem lê é `resolveStoreWhatsAppNumber`, em `features/whatsapp/whatsAppLink.ts`. O número entra no build: para trocar, mude a variável e gere o build de novo.
- Depois de tocar em "Pedir", a página mostra um aviso e o link "Abrir o WhatsApp", para o caso de o navegador não abrir a aba sozinho. O carrinho não é esvaziado, porque o cliente pode voltar sem ter enviado a mensagem; se ele remover um item, o link some até ele tocar em "Pedir" de novo.
- Nos testes, use `CartProvider` como `wrapper` do Testing Library. Para começar com itens, chame `saveCartItems` antes de renderizar. O `setupTests.ts` limpa o `localStorage` depois de cada teste.

## Produto esgotado

Para um produto esgotado, a `ProductDetailsPage` mostra o `OutOfStockDetails` (`features/products/components/OutOfStockDetails`) no lugar da página normal, como na tela "Produto Indisponível: Casaco de Lã" do Figma: faixa "Status: Esgotado" colada no header, foto em cinza com "Item Fora de Estoque", preço riscado como valor de referência, aviso de produto indisponível, "Voltar para a vitrine" (o mesmo voltar do "← Vitrine", com `useBackToShowcase`), o cartão "Avise-me quando chegar" e as "Sugestões disponíveis". A página não tem descrição, carrinho nem "Falar sobre este produto".

<<<<<<< apps/catalog/README.md
- O backend ainda não tem estoque e não devolve os produtos esgotados: quem diria que um produto está esgotado é o `getProductExtras` (dado provisório), que hoje deixa todos em estoque. A tela fica pronta para quando o estoque chegar no `CatalogProductDto`; nos testes, ela é exercitada com `mockProductExtras` (`src/test`).
- Pendência para quando o estoque chegar: na vitrine, o card do produto esgotado é igual aos outros e o botão do carrinho funciona. O Figma não tem card de produto esgotado; fica para uma task de front no `ProductCard` (desabilitar o botão quando `getProductExtras(product).stockStatus === 'out_of_stock'`).
- "Avise-me quando chegar" (`RestockAlert`) aceita um WhatsApp com DDD (10 a 13 dígitos, com ou sem +55, espaços, parênteses, ponto e hífen) ou um e-mail. Com um contato válido, abre o WhatsApp da loja (`openWhatsAppChat`, de `features/whatsapp`) com "Quero ser avisado quando o <produto> (Cód: #<código>) voltar ao estoque. Meu contato: <contato>", com o mesmo aviso e o mesmo link "Abrir o WhatsApp" do "Pedir" do carrinho. É provisório: quando existir o endpoint do pedido de aviso, `requestRestockAlert` (`restockRequest.ts`) passa a chamar o backend.
=======
- O backend ainda não tem estoque e não devolve os produtos esgotados: quem marca um produto como esgotado é o `getProductExtras` (dado provisório). Para ver a tela, cadastre no ERP um produto chamado "Casaco de Lã".
- Pendência conhecida: na vitrine, o card do produto esgotado é igual aos outros e o botão do carrinho funciona, então dá para pôr o "Casaco de Lã" no carrinho e pedir pelo "Pedir". O Figma não tem card de produto esgotado; fica para uma task de front no `ProductCard` (desabilitar o botão quando `getProductExtras(product).stockStatus === 'out_of_stock'`), junto com a dependência do back (estoque no `CatalogProductDto`).
- "Avise-me quando chegar" (`RestockAlert`) não é um alerta automático: o texto ("mande o pedido para a loja: um atendente avisa você"), o botão "Enviar no WhatsApp" e o apoio "Você vai falar com a loja pelo WhatsApp. O aviso não é automático." deixam claro que o pedido vai pelo WhatsApp da loja. O campo aceita um WhatsApp com DDD (10 a 13 dígitos, com ou sem +55, espaços, parênteses, ponto e hífen) ou um e-mail. Com um contato válido, abre o WhatsApp da loja (`openWhatsAppChat`, de `features/whatsapp`) com "Quero ser avisado quando o <produto> (Cód: #<código>) voltar ao estoque. Meu contato: <contato>", com o mesmo aviso e o mesmo link "Abrir o WhatsApp" do "Pedir" do carrinho. É provisório: quando existir o endpoint do pedido de aviso, `requestRestockAlert` (`restockRequest.ts`) passa a chamar o backend.
>>>>>>> apps/catalog/README.md
- As sugestões são até 2 produtos da mesma categoria que não estão esgotados, na ordem do catálogo, no card compacto com o selo de estoque (`ProductSuggestions` com `showStock`: "Em estoque" ou "Últimas N un."). Sem nenhum, a seção não aparece. "Ver todas" abre a vitrine filtrada pela categoria (`getShowcaseCategoryPath`, em `useCatalogFilters.ts`).
- O preço riscado, o "(Valor de referência)" e o texto de exemplo do campo usam a cor de contorno (#7e775f), mais escura que a do Figma, para dar para ler.

## Dados provisórios

O Figma mostra dados que o backend ainda não manda (hoje o `GET /api/v1/catalog/products` só tem id, code, name, category, cashPrice, cardPrice, description e imageUrl). Para o catálogo já ficar igual ao Figma, esses dados vêm de módulos isolados, feitos para serem apagados:

- **`features/products/placeholders/`**: `getProductExtras(produto)` devolve coleção, estoque, preço original (promoção), destaques e galeria. Os produtos do Figma, cadastrados no ERP com o mesmo nome, recebem os valores das telas (`exampleProducts.ts`): Relógio Simples (Coleção Essencial), Caixinha de Som BT (de R$ 119,90, 3 destaques e galeria), Carregador Rápido (de R$ 49,90), Casaco de Lã (esgotado) e Suéter Tricô Grafite (últimas 2 unidades). Os demais ficam em estoque e sem promoção. A referência ("Ref: #Y5ZQC" / "Cód: #Y5ZQC") já é real: é o `code` que o backend gera para cada produto. A promoção só aparece quando o preço original é maior que o `sellingPrice`, que continua sendo o preço real. `sortCategories` (`categoryOrder.ts`) põe os chips de categoria na ordem do Figma até a API de categorias informar a ordem (#92).
- **`features/store/storeInfo.ts`**: dados da loja num lugar só (horário de atendimento e de hoje, área de entrega, retirada, garantia, "Estoque Central" e o aviso de novidades). Os textos seguem o Figma; o PO confirma e troca ali. A faixa da vitrine mostra sempre "Loja Aberta" e "Hoje até 19h", mesmo com a loja fechada, até um endpoint da loja informar o status e o horário do dia.

Os blocos com dado provisório foram conferidos com as telas do catálogo no Figma v2 (US-16, #188) e todos continuam lá: a faixa da loja e o card "Garantia Loja ES" da vitrine, o "Procurando mais?", as miniaturas, a coleção, a referência, o parcelamento, os destaques e os cards de garantia e retirada da página do produto, o "Avise-me quando chegar" e as sugestões do produto esgotado. Por isso nenhum saiu; os textos ainda são os do Figma até o PO confirmar os da loja. Os dados reais chegam pelas tasks de back (#209 a #214).

Cada uso nos componentes leva o comentário `// Dado provisório` (procure com `grep -rn "Dado provisório" src`). Quando o backend mandar um campo, ele entra no `CatalogProduct` (`types.ts`), `getProductExtras` passa a ler o campo. Quando todos chegarem, apague a pasta `placeholders/` e troque cada uso pela leitura direta do produto.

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
