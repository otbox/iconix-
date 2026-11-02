# PDV (frente de caixa)

App do caixa da Loja ES (React + TypeScript + Vite, empacotado como app desktop pelo Tauri). Ele roda no computador do balcão, vende os produtos do backend principal (`apps/backend`) e grava cada venda em dois lugares: na API local (`apps/pdv-local-api`), que funciona mesmo sem internet, e no backend principal (o "sistema central"). Sem o backend, a venda fica pendente no terminal e é reenviada depois.

Esta versão é o **caixa mínimo** do Figma "Caixa Venda Múltiplos Itens (Offline)" com o **checkout rápido** da #48: montar a sacola, receber em dinheiro só pelo teclado e registrar a venda. Parte dos dados ainda é provisória (veja [Dados provisórios](#dados-provisórios)).

## Como rodar

Na raiz do projeto:

```sh
pnpm install
cp apps/pdv/.env.example apps/pdv/.env   # opcional: VITE_API_URL e VITE_LOCAL_API_URL
pnpm dev:backend                         # backend principal (precisa do Postgres; veja o README da raiz)
pnpm --filter pdv dev                    # só o caixa, no navegador
```

Abra http://localhost:1420. Não precisa de Rust nem de Tauri para usar no navegador.

- `pnpm dev:pdv` sobe o caixa e a `pdv-local-api` juntos. Sem a API local, o caixa funciona do mesmo jeito: o topo avisa "Serviço local fora do ar" e as vendas ficam guardadas no navegador.
- Sem o backend principal, o caixa também funciona: vende os 6 produtos de exemplo do Figma e as vendas ficam pendentes no terminal.
- `pnpm tauri:dev` abre como janela desktop, com a API local como sidecar (precisa do Rust; veja o README da raiz).

### Backend principal

Como no ERP e no catálogo, o caixa chama o backend pelo prefixo `/backend` (`src/infrastructure/api/backendApi.ts`):

- **Desenvolvimento** (`pnpm --filter pdv dev` e `pnpm tauri:dev`): o proxy do Vite (`vite.config.ts`) repassa `/backend/*` para a `VITE_API_URL` (padrão `http://127.0.0.1:3000`), tirando o prefixo: `/backend/api/v1/sales` → `http://localhost:3000/api/v1/sales`. O CORS do backend não libera a porta do caixa (1420), e o proxy evita o problema.
- **Build** (`pnpm --filter pdv build` e `pnpm tauri:build`): a janela do Tauri não tem proxy, então o caixa chama a `VITE_API_URL` do build direto (padrão `http://localhost:3000`). O backend precisa liberar a origem do app no `CORS_ORIGINS` (no Tauri, `http://tauri.localhost` no Windows e `tauri://localhost` no macOS e no Linux). Mudou a URL, gere outro build.

As chamadas têm 5 s de tempo limite: com o backend lento ou fora do ar, o caixa não trava.

## Como funciona o caixa

1. **Busca (F2)**: digite o nome, o código (com ou sem `#`) ou o EAN. Não diferencia acentos. Enter ou clique adiciona o produto destacado; as setas mudam o destaque.
2. **Leitor de código de barras**: o leitor "digita" o EAN e aperta Enter na busca, então o produto entra direto na sacola (pelo EAN ou pelo código interno exato). Um código só com dígitos (8 a 14) sem produto exato nunca cai no 1º resultado da busca, então um código parcial não adiciona outro produto pelo pedaço do EAN. Antes de avisar, o caixa recarrega os produtos uma vez (o produto pode ter sido cadastrado no ERP com o caixa aberto); sem ele, aparece "Código … não cadastrado" (aviso não bloqueante do Figma, sem botão) e nada entra na sacola. O texto fica selecionado: a próxima leitura substitui o código errado e o Enter dela já adiciona o item, sem confirmar nem fechar o aviso. Enquanto os produtos carregam, a busca mostra "Carregando produtos…"; sem nenhum produto carregado, "Produtos indisponíveis no momento" no lugar de "não encontrado". Item sem estoque segue a [regra da sacola](#regra-do-item-sem-estoque). Como o leitor digita onde estiver o foco, depois de um clique de mouse na sacola ou nas ações (− e +, lixeira, linha, Cancelar Item, Finalizar Venda) e ao voltar de outra página do menu, o foco volta para a busca; assim o Enter do leitor não aperta de novo o botão clicado. Pelo teclado (Tab), o foco fica onde a pessoa deixou. Com o foco em outro lugar (o botão "Reenviar pendentes", a venda registrada), a leitura é reconhecida pelo intervalo entre os dígitos (`src/presentation/hooks/useBarcodeScanner.ts`, como no ERP): o Enter dela não aperta o botão e o código vai para a busca (na venda registrada, já na venda nova).
3. **Sacola**: passar o mesmo produto de novo soma a quantidade. − e + mudam a quantidade (− na última unidade tira a linha) e a lixeira remove. O item que acabou de entrar, ou a linha clicada, fica selecionado. O resumo mostra "N itens na sacola (M unidades)" e o subtotal.
4. **Estoque**: a busca e cada linha mostram o estoque do backend ("3 un. em estoque", "Sem estoque"). Ao adicionar (busca, Enter, leitor) e no + da linha, o caixa confere o que já está na sacola mais a unidade que entra e segue a regra de `src/domain/sale/stockRule.ts` (veja [Regra do item sem estoque](#regra-do-item-sem-estoque)). Sem o backend (produtos de exemplo, ou o backend caiu depois de carregar), o estoque aparece "Estoque não conferido" e a venda segue (ADR-05). Depois de cada venda, o caixa busca os produtos de novo: a venda seguinte já mostra o estoque sem as unidades da anterior.
5. **Pagamento (F4 "Finalizar Venda")**: só Dinheiro, como no Figma. É o **checkout rápido**: o valor recebido já abre preenchido com o total e selecionado, então o Enter confirma em dinheiro exato. Digitar outro valor substitui o preenchido e mostra o troco. Enquanto o operador não mexe no recebido, ele acompanha o total, inclusive quando entra um desconto em R$. Total = subtotal − desconto; troco = recebido − total. "Confirmar Venda" fica bloqueado enquanto o recebido não cobre o total, e a tela mostra quanto falta. Uma leitura do leitor com o pagamento aberto é ignorada (mesmo com o foco no recebido): o valor recebido volta ao que era, a venda não é confirmada e o diálogo pede para confirmar ou voltar para a sacola (ESC) antes de passar o item.
6. **Gravação**: a venda vai, ao mesmo tempo, para `POST /sales` na API local e para `POST /api/v1/sales` no backend principal (veja [Gravação da venda](#gravação-da-venda)). Se a API local não responder (ou recusar), a venda fica guardada no navegador e a tela avisa. Se o backend não aceitar, a venda fica pendente no terminal.
7. **Venda registrada**: "Venda #OFF-NNNN Registrada com Sucesso!", com o comprovante digital (data, operador, pagamento, subtotal, desconto, "Enviada" ou "Pendente de Envio", total pago e troco), os itens registrados e a barra "Caixa Livre". Os avisos de estoque do backend aparecem logo abaixo do título ("Estoque ficou negativo: Pilha AA (−1 un.)"), sem bloquear: o Enter já começa a próxima venda.
8. **Imprimir Cupom (F8)**, o único botão de imprimir da venda registrada, usa `window.print()` com uma folha que mostra só o cupom não fiscal. **Enviar por WhatsApp** abre o WhatsApp com o texto do cupom (sem número: o WhatsApp pede a conversa).
9. **ENTER ou F2** começam uma venda nova, com a sacola vazia e a busca pronta.

O topo mostra "N pendente": as vendas que o backend principal ainda não aceitou, guardadas no terminal. Com alguma pendente, aparece o botão **Reenviar pendentes** (só o ícone de nuvem na janela do Tauri). Ele manda as pendentes da mais antiga para a mais nova; as aceitas saem da lista, as recusadas ficam (com o motivo) e, com o backend fora do ar, o reenvio para na primeira. As vendas com produto de exemplo não vão ao backend, que não conhece esses produtos: saem da lista e ficam só no caixa. O resultado aparece numa faixa acima do conteúdo ("1 venda enviada ao sistema central.", "Sistema central fora do ar: 1 venda continua pendente.", "OFF-0001 fica só no caixa: venda com produto de exemplo, que o sistema central não conhece.") e some na próxima venda ou no ✕.

Venda só pelo teclado: **F2** busca, **Enter** adiciona, **F4** paga, **Enter** confirma (dinheiro exato) e **Enter** ou **F2** começam a próxima.

A tela foi conferida a partir de 360 px de largura. Na janela do Tauri (800 x 600), o topo mostra a loja, o aviso da API local e o operador só com ícone (o texto aparece ao passar o mouse). Abaixo de 768 px, o menu lateral vira uma faixa no topo, sem o terminal e os ATALHOS RÁPIDOS, e os atalhos F2 e F4 do topo saem (o celular não tem teclas F). Até 1100 px, na venda registrada, "Enviar por WhatsApp" desce para baixo do título.

### Regra do item sem estoque

A regra fica num ponto só, a constante `STOCK_RULE_MODE` de `src/domain/sale/stockRule.ts`, e vale para a busca, o Enter, o leitor e o + da linha:

| Modo | Quando a sacola passa do estoque |
| --- | --- |
| `warn` (avisar, **padrão**) | O item entra; a linha mostra o aviso ("Só 1 un. em estoque", "Sem estoque") e a mensagem abaixo da busca diz "Atenção: … O item entrou na sacola." |
| `block` (bloquear) | O item não entra; a mensagem diz "Item não adicionado: …" e o foco volta para a busca, pronta para a próxima leitura |
| `allow` (permitir) | O item entra sem aviso, como antes |

O estoque desconhecido ("Estoque não conferido") não segura a venda em nenhum modo. A mensagem fica na área `role="status"` abaixo da busca, lida pelo leitor de tela.

### Atalhos

| Tecla | Na venda em andamento | No pagamento | Na venda registrada |
| --- | --- | --- | --- |
| F2 | Vai para a busca | — | Nova venda |
| F4 | Abre o pagamento | — | — |
| F8 | — | — | Imprime o cupom |
| ESC | Cancela o item selecionado (ou o último). Com texto na busca, só limpa a busca | Volta para a sacola | Vai para o comprovante ("Ver Cupom") |
| ENTER | Adiciona o produto da busca | Confirma a venda (com o recebido preenchido, em dinheiro exato) | Nova venda |

Os chips "F2 Catálogo" e "F4 Pagamento" do topo fazem o mesmo que as teclas. Em outra página do menu, F2 e F4 voltam para o caixa. A caixa ATALHOS RÁPIDOS do menu lista só F2, F4 e ESC, as teclas da venda em andamento; o F8 aparece no botão "Imprimir Cupom" da venda registrada.

### Menu

O PDV não usa rotas: a janela do Tauri não tem barra de endereço, então o menu só troca a área de conteúdo. A sacola continua montada ao trocar de página.

O menu segue a versão simplificada do v2 do Figma (US-16): Caixa PDV, Produtos & Preços, Histórico de Vendas e Fechamento de Caixa; Configurações saiu. Por padrão, ele só mostra as seções que já abrem tela pronta, ou seja, só o Caixa PDV. As outras aparecem, com "Em construção" e o que vai ter ali, quando `showSectionsUnderConstruction` fica `true`.

### Versão simplificada

As escolhas em que o v2 mostra duas versões ficam em `LAYOUT_OPTIONS`, em `src/presentation/layoutOptions.ts`, até o PO fechar a lista de ações da US-16:

| Opção | Padrão | O que faz |
| --- | --- | --- |
| `showSectionsUnderConstruction` | `false` | Mostra no menu as seções que ainda não têm tela |
| `showRegisterAndShift` | `false` | Mostra "Caixa Aberto" e "Turno 01" no cartão do terminal (texto provisório: ainda não existe sessão de caixa) |
| `showOperatorRegistration` | `false` | Mostra a matrícula abaixo do operador, no topo |

A venda registrada não tem mais "Identificador único temporário", "Buffer de Saída" nem "Gaveta de dinheiro destravada": o envio aparece só como "Pendente de Envio" ou "Enviada" no comprovante, e a barra de baixo mantém "Leitor de código de barras pronto". O aviso de API local fora do ar continua, com o texto "Serviço local fora do ar".

## Gravação da venda

A venda vai para os dois lugares ao mesmo tempo (`registerSale`, em `src/infrastructure/api/salesApi.ts`). Ela só não é dada como registrada quando nenhum guardou: nem a API local, nem o backend, nem o navegador.

### Backend principal (#47)

`POST /api/v1/sales`, com o id gerado no terminal (`crypto.randomUUID`) e os valores em centavos (`src/infrastructure/api/backendSalesApi.ts`):

```json
{ "id": "3f0c…", "items": [{ "productId": "8d0c…", "quantity": 2, "unitPrice": 1590 }], "paymentMethod": "cash", "receivedAmount": 5000, "discount": 180, "soldAt": "2026-10-05T17:32:00.000Z" }
```

- `discount` só vai quando há desconto.
- Resposta 201 (ou 200 no reenvio do mesmo id, sem duplicar): a venda fica "Enviada" e os `stockWarnings` (`[{ productId, name, stockQuantity }]`) aparecem na venda registrada.
- Sem resposta, 5xx, 408 ou 429: a venda fica pendente e o reenvio tenta de novo.
- Outro 4xx (produto inexistente, validação): a venda também fica pendente, para não se perder, e o reenvio mostra o motivo. O 404 traz o texto do backend ("Produto não encontrado: …"); o 400 vem do `ValidationPipe` em inglês, então o caixa mostra "o sistema central não aceitou os dados da venda".
- Venda com produto de exemplo (id provisório, não UUID): nem vai ao backend, que responderia 400. Ela conta no "N pendente" até o próximo "Reenviar pendentes", que avisa ("OFF-0001 fica só no caixa: …") e a tira da lista.

Limitações:

- A venda com produto de exemplo nunca chega ao sistema central: fica só no caixa (API local ou navegador). O produto de exemplo não é trocado pelo real de mesmo nome, porque o preço pode ser outro.
- A venda recusada com produto real (por exemplo, um produto apagado no backend depois da venda) fica pendente até alguém resolver no backend: o caixa não tem como descartá-la.

### API local

O corpo segue o `CreateSaleDto` de hoje da `pdv-local-api`:

```json
{ "items": "[{\"productId\":\"…\",\"sku\":\"EL-012\",\"barcode\":\"7891033481023\",\"name\":\"Pilha AA Alcalina 4un\",\"quantity\":2,\"unitPriceInCents\":1590,\"totalInCents\":3180}]", "total": 31.8 }
```

- `items` é texto com o JSON dos itens, porque a coluna é `text`. A chave `sku` leva o código do produto (`code` no backend); o nome ficou o mesmo para o JSON das vendas já guardadas não mudar.
- `total` vai em reais, porque a coluna é `real`. No front, todos os valores são inteiros em centavos e só viram reais no envio.
- O id (uuid), o `synced` e o `createdAt` vêm da resposta. O id da API local é outro: a ligação com o id da venda no terminal fica no `saleId` de `pdv.saleExtras`.
- O `synced` da API local não muda (ela ainda não sincroniza): quem diz se a venda chegou ao backend é a lista de pendentes do terminal.

No navegador (`localStorage`):

| Chave | O que guarda |
| --- | --- |
| `pdv.saleSequence` | Último número usado no OFF-NNNN |
| `pdv.saleExtras` | Número, pagamento, recebido, troco, desconto, subtotal, operador e `saleId` de cada venda gravada na API local, pelo id dela |
| `pdv.browserSales` | Vendas inteiras que ficaram só no navegador porque a API local não respondeu |
| `pdv.pendingSales` | Vendas que o backend principal ainda não aceitou (número OFF-NNNN e o corpo do `POST /api/v1/sales`): o "N pendente" e o "Reenviar pendentes" |

Se nem a API local, nem o backend, nem o navegador conseguirem guardar, a venda não é dada como registrada: o pagamento continua aberto com o aviso para tentar de novo.

## Dados provisórios

Tudo o que é provisório está marcado com o comentário `PROVISÓRIO` no código, com o contrato esperado e como apagar.

| O quê | Onde | Troca por |
| --- | --- | --- |
| Produtos sem o backend: os 6 do Figma, com os códigos, EANs e preços das telas (Tricô Acolhedor, Café Especial Moído 500g, Caixinha de Som BT Portátil, Pilha AA Alcalina 4un, Mouse Pad Ergonômico, Relógio Simples Minimalista). Venda com eles não vai ao backend, que não conhece os ids: conta como pendente até o próximo reenvio, que a deixa só no caixa | `src/infrastructure/api/provisional/exampleProducts.ts`, lidos por `productCatalogApi.ts` | `GET /products` na `pdv-local-api` (cópia local do catálogo para vender sem internet) |
| Detalhe (marca ou variação) dos produtos do backend: o produto com o nome de um dos 6 do Figma (sem diferença de acento, maiúscula ou espaço) usa o do exemplo; os outros mostram a categoria. O código (`code`) e o EAN (`barcode`) já são os do backend | `src/infrastructure/api/provisional/productDetail.ts` | Campo de marca/variação no produto do backend |
| Loja, terminal, turno, caixa aberto, operador e matrícula | `src/infrastructure/api/terminalSession.ts`, lido pelo hook `useTerminalSession` (as telas recebem a sessão por props) | Login do operador e sessão de caixa (ex.: `GET /api/v1/me` e `GET /api/v1/cash-sessions/current`) |
| Número OFF-NNNN, forma de pagamento, recebido, troco, desconto e operador da venda | `src/infrastructure/api/salesApi.ts` (guardados no navegador, pelo id da venda) | Campos `number`, `paymentMethod`, `receivedAmount`, `changeAmount`, `discount` e `operatorId` na venda da `pdv-local-api` |
| Produtos sem o backend depois de carregar: se a recarga depois da venda falha, o caixa continua com os produtos reais já carregados (os ids que o backend conhece), com o estoque "não conferido" | `src/application/sale/useProducts.ts` | Produtos e último estoque da cópia local do catálogo na `pdv-local-api` (task [Back] #171) |
| Sincronização pelo navegador | O caixa manda a venda ao backend e guarda as pendentes no `localStorage` (`pdv.pendingSales`) | A `pdv-local-api` sincronizar as vendas com o backend (e marcar o `synced`); aí o caixa só grava nela |

Decisões que valem confirmar com o PO:

- O Figma mostra "Operador Carlos" no topo e "Sérgio (Balcão)" no cupom. Aqui o mesmo operador provisório aparece nos dois lugares.
- Só "Dinheiro" como forma de pagamento, que é o que o Figma mostra. Pix e cartão ficam para depois.
- A venda em andamento e o pagamento não têm frame no Figma: foram montados com as peças do próprio frame e do painel de componentes.
- Os EANs são os da tela Gestão & Estoque do Figma, os mesmos do ERP (a tela Produtos & Preços mostra outros).
- A regra do item sem estoque (bloquear, avisar ou permitir) está como **avisar** até a decisão do PO: para trocar, mude `STOCK_RULE_MODE` em `src/domain/sale/stockRule.ts`. Se for bloquear, a trava no `POST /api/v1/sales` do backend é a #49.

## Fora desta versão

Configuração da janela do Tauri, hash de autenticação do cupom, envio por SMS, Sangria / Suprimento, Histórico de Vendas e Fechamento de Caixa.

## Organização das pastas

Em camadas, como o ERP:

```
src/
├── domain/           # regras sem React: sacola, busca, pagamento, cupom, avisos do envio, valores em centavos
├── application/      # o que as telas usam (useCart, useProducts, useRegisterSale, usePendingSales, useTerminalSession, shareReceiptOnWhatsApp)
├── infrastructure/   # API local (localApi, salesApi), backend principal (backendApi, backendSalesApi, productCatalogApi), dados provisórios e navegador
└── presentation/     # moldura (Sidebar, Topbar, PdvLayout), componentes, hooks de tela (leitor de código de barras) e páginas
```

As telas (`presentation`) não importam a `infrastructure`: passam sempre pela `application`, como no ERP.

Os tokens de cor, texto e espaço são os do design system Loja ES, copiados de `apps/catalog/src/index.css` (o repositório não tem um pacote compartilhado). A fonte é a Plus Jakarta Sans (`@fontsource-variable/plus-jakarta-sans`), e códigos e valores usam fonte monoespaçada.

## Validação

```sh
pnpm --filter pdv test
pnpm --filter pdv lint
pnpm --filter pdv build
```

Os testes cobrem as contas da sacola e do pagamento (o caso do Figma: 351,50 − 21,50 = 330,00; com 350,00 recebidos, troco de 20,00), a busca, os produtos do backend (e os de exemplo sem ele), a regra do item sem estoque nos três modos (busca, leitor e +, estoque não conferido, recarga depois da venda), a gravação (com a API local no ar e fora do ar), o envio ao backend (corpo, avisos de estoque, pendente sem resposta ou recusada), o reenvio das pendentes (inclusive a venda com produto de exemplo, que sai da lista), o checkout rápido (recebido preenchido, Enter confirma, outro valor calcula o troco), a leitura de código não cadastrado (código desconhecido ou parcial não adiciona nada, recarga dos produtos, carregando e indisponíveis, item sem estoque, leitura com o pagamento aberto e com o foco fora da busca) e o fluxo principal na tela, com a API local e o backend simulados.
