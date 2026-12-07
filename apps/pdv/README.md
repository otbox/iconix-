# PDV (frente de caixa)

App do caixa da Loja ES (React + TypeScript + Vite, empacotado como app desktop pelo Tauri). Ele roda no computador do balcão, vende os produtos do backend principal (`apps/backend`) e grava cada venda completa só na API local (`apps/pdv-local-api`), que funciona mesmo sem internet. É a API local que manda a venda ao backend principal (o "sistema central"), na hora ou pela fila dela. Sem a API local, a venda fica no navegador e vai para ela quando ela voltar.

Esta versão é o **caixa mínimo** do Figma "Caixa Venda Múltiplos Itens (Offline)" com o **checkout rápido** da #48, o **operador escolhido numa lista** (#172) e **Pix e cartão** no pagamento (#235): montar a sacola, receber só pelo teclado e registrar a venda. Parte dos dados ainda é provisória (veja [Dados provisórios](#dados-provisórios)).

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
- Sem o backend principal, o caixa também funciona: vende os 6 produtos de exemplo do Figma (essas vendas ficam só no caixa) e as vendas com produtos reais ficam pendentes na API local até o backend voltar.
- `pnpm tauri:dev` abre como janela desktop, com a API local como sidecar (precisa do Rust; veja o README da raiz).

### Backend principal

Como no ERP e no catálogo, o caixa chama o backend pelo prefixo `/backend` (`src/infrastructure/api/backendApi.ts`):

- **Desenvolvimento** (`pnpm --filter pdv dev` e `pnpm tauri:dev`): o proxy do Vite (`vite.config.ts`) repassa `/backend/*` para a `VITE_API_URL` (padrão `http://127.0.0.1:3000`), tirando o prefixo: `/backend/api/v1/sales` → `http://localhost:3000/api/v1/sales`. O CORS do backend não libera a porta do caixa (1420), e o proxy evita o problema.
- **Build** (`pnpm --filter pdv build` e `pnpm tauri:build`): a janela do Tauri não tem proxy, então o caixa chama a `VITE_API_URL` do build direto (padrão `http://localhost:3000`). O backend já libera as origens do app (`http://tauri.localhost` no Windows e `tauri://localhost` no macOS e no Linux) além das `CORS_ORIGINS` configuradas; um backend antigo, sem essa liberação, recusa a janela até ser atualizado. Mudou a URL, gere outro build.

As chamadas têm 5 s de tempo limite: com o backend lento ou fora do ar, o caixa não trava.

## Como funciona o caixa

1. **Busca (F2)**: digite o nome, o código (com ou sem `#`) ou o EAN. Não diferencia acentos. Enter ou clique adiciona o produto destacado; as setas mudam o destaque.
2. **Leitor de código de barras**: o leitor "digita" o EAN e aperta Enter na busca, então o produto entra direto na sacola (pelo EAN ou pelo código interno exato). Um código só com dígitos (8 a 14) sem produto exato nunca cai no 1º resultado da busca, então um código parcial não adiciona outro produto pelo pedaço do EAN. Antes de avisar, o caixa recarrega os produtos uma vez (o produto pode ter sido cadastrado no ERP com o caixa aberto); sem ele, aparece "Código … não cadastrado" (aviso não bloqueante do Figma, sem botão) e nada entra na sacola. O texto fica selecionado: a próxima leitura substitui o código errado e o Enter dela já adiciona o item, sem confirmar nem fechar o aviso. Enquanto os produtos carregam, a busca mostra "Carregando produtos…"; sem nenhum produto carregado, "Produtos indisponíveis no momento" no lugar de "não encontrado". Item sem estoque segue a [regra da sacola](#regra-do-item-sem-estoque). Como o leitor digita onde estiver o foco, depois de um clique de mouse na sacola ou nas ações (− e +, lixeira, linha, Cancelar Item, Finalizar Venda) e ao voltar de outra página do menu, o foco volta para a busca; assim o Enter do leitor não aperta de novo o botão clicado. Pelo teclado (Tab), o foco fica onde a pessoa deixou. Com o foco em outro lugar (o botão "Reenviar pendentes", a venda registrada), a leitura é reconhecida pelo intervalo entre os dígitos (`src/presentation/hooks/useBarcodeScanner.ts`, como no ERP): o Enter dela não aperta o botão e o código vai para a busca (na venda registrada, já na venda nova).
3. **Sacola**: passar o mesmo produto de novo soma a quantidade. − e + mudam a quantidade (− na última unidade tira a linha) e a lixeira remove. O item que acabou de entrar, ou a linha clicada, fica selecionado. O resumo mostra "N itens na sacola (M unidades)" e o subtotal.
4. **Estoque**: a busca e cada linha mostram o estoque do backend ("3 un. em estoque", "Sem estoque"). Ao adicionar (busca, Enter, leitor) e no + da linha, o caixa confere o que já está na sacola mais a unidade que entra e segue a regra de `src/domain/sale/stockRule.ts` (veja [Regra do item sem estoque](#regra-do-item-sem-estoque)). Sem o backend (produtos de exemplo, ou o backend caiu depois de carregar), o estoque aparece "Estoque não conferido" e a venda segue (ADR-05). Depois de cada venda, o caixa busca os produtos de novo: a venda seguinte já mostra o estoque sem as unidades da anterior.
5. **Pagamento (F4 "Finalizar Venda")**: só abre com um operador identificado (veja [Operador](#operador)). A forma de pagamento é **Dinheiro**, **Pix** ou **Cartão** (teclas **1**, **2** e **3**, como o "[1]" do Figma; nos campos de valor, **Alt + o número**). Trocar a forma recalcula o subtotal e o total: dinheiro e Pix pagam o `pixPrice`, cartão paga o `basePrice`, e o desconto em R$ digitado continua valendo. Recebido e troco só existem no Dinheiro; no Pix e no cartão, o foco vai para o desconto e o Enter confirma. No Dinheiro é o **checkout rápido**: o valor recebido já abre preenchido com o total e selecionado, então o Enter confirma em dinheiro exato. Digitar outro valor substitui o preenchido e mostra o troco. Enquanto o operador não mexe no recebido, ele acompanha o total, inclusive quando entra um desconto em R$. Total = subtotal − desconto; troco = recebido − total. "Confirmar Venda" fica bloqueado enquanto o recebido não cobre o total, e a tela mostra quanto falta. Uma leitura do leitor com o pagamento aberto é ignorada (mesmo com o foco no recebido): o valor recebido volta ao que era, a venda não é confirmada e o diálogo pede para confirmar ou voltar para a sacola (ESC) antes de passar o item.
6. **Gravação**: a venda completa vai só para `POST /sales` na API local, que tenta mandá-la ao backend na hora (veja [Gravação da venda](#gravação-da-venda)). Se a API local não responder (ou recusar), a venda fica guardada no navegador, com o mesmo id, e a tela avisa.
7. **Venda registrada**: "Venda #OFF-NNNN Registrada com Sucesso!", com o comprovante digital (data, operador, forma de pagamento, subtotal, desconto, "Enviada" ou "Pendente de Envio", total pago e, no dinheiro, recebido e troco), os itens registrados e a barra "Caixa Livre". Os avisos de estoque do backend aparecem logo abaixo do título ("Estoque ficou negativo: Pilha AA (−1 un.)"), sem bloquear: o Enter já começa a próxima venda.
8. **Imprimir Cupom (F8)**, o único botão de imprimir da venda registrada, usa `window.print()` com uma folha que mostra só o cupom não fiscal. **Enviar por WhatsApp** abre o WhatsApp com o texto do cupom (sem número: o WhatsApp pede a conversa).
9. **ENTER ou F2** começam uma venda nova, com a sacola vazia e a busca pronta.

O topo mostra "N pendente": as vendas que o backend principal ainda não aceitou (`GET /sales?synced=false` da API local) mais as que ficaram no navegador. A cada 15 s o caixa passa para a API local as vendas do navegador (se ela voltou) e atualiza o contador; como a fila da API local manda as pendentes sozinha, o número volta a zero sem ninguém apertar nada. Com alguma pendente, aparece o botão **Reenviar pendentes** (só o ícone de nuvem na janela do Tauri): ele passa as do navegador para a API local e pede o envio agora (`POST /sales/sync`), inclusive das recusadas antes. As vendas com produto de exemplo não vão ao backend, que não conhece esses produtos: ficam só no caixa e não contam como pendentes. O resultado aparece numa faixa acima do conteúdo ("1 venda enviada ao sistema central.", "Sistema central fora do ar: 1 venda continua pendente.", "Serviço local do caixa fora do ar: 1 venda continua só neste navegador.") e some na próxima venda ou no ✕.

### Operador

PROVISÓRIO (#169/#172, variante "a" da UX #174): o operador escolhe o próprio nome numa lista, sem senha nem PIN. A lista é o `GET /api/v1/operators` do backend (só os ativos) e fica guardada no computador (`pdv.operators`), para a escolha funcionar sem internet. Sem operador lembrado, o caixa abre com a lista "Selecione o operador": um cartão por operador, escolhido pela tecla do número (1 a 9) ou pelo clique. O escolhido fica lembrado (`pdv.operator`) até alguém trocar, pelo **F10** ou pelo operador no topo. O topo, o comprovante, o cupom e a venda gravada (`operatorId` e `operatorName`) mostram o mesmo operador. Sem operador, o F4 não abre o pagamento: o caixa avisa "Identifique o operador (F10) antes de finalizar a venda." e abre a lista. A lista mostra "Carregando operadores…", o erro com "Tentar novamente" (sem o backend e sem lista guardada) e o aviso de lista guardada quando o backend está fora do ar.

Venda só pelo teclado: **F2** busca, **Enter** adiciona, **F4** paga, **1/2/3** (ou **Alt + número** no campo) escolhem Dinheiro, Pix ou Cartão, **Enter** confirma e **Enter** ou **F2** começam a próxima.

A tela foi conferida a partir de 360 px de largura. Na janela do Tauri (800 x 600), o topo mostra a loja, o aviso da API local e o operador (com o "Trocar operador") só com ícone (o texto aparece ao passar o mouse). Abaixo de 768 px, o menu lateral vira uma faixa no topo, sem o terminal e os ATALHOS RÁPIDOS, e os atalhos F2 e F4 do topo saem (o celular não tem teclas F). Até 1100 px, na venda registrada, "Enviar por WhatsApp" desce para baixo do título.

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
| F10 | Troca o operador | — | Troca o operador |
| 1, 2, 3 | — | Dinheiro, Pix, Cartão (Alt + número nos campos de valor) | — |
| ESC | Cancela o item selecionado (ou o último). Com texto na busca, só limpa a busca | Volta para a sacola | Vai para o comprovante ("Ver Cupom") |
| ENTER | Adiciona o produto da busca | Confirma a venda (no dinheiro, com o recebido preenchido, em dinheiro exato) | Nova venda |

Os chips "F2 Catálogo" e "F4 Pagamento" do topo fazem o mesmo que as teclas. Em outra página do menu, F2 e F4 voltam para o caixa. A caixa ATALHOS RÁPIDOS do menu lista F2, F4, ESC e F10, as teclas da venda em andamento; o F8 aparece no botão "Imprimir Cupom" da venda registrada.

### Menu

O PDV não usa rotas: a janela do Tauri não tem barra de endereço, então o menu só troca a área de conteúdo. A sacola continua montada ao trocar de página.

O menu segue a versão simplificada do v2 do Figma (US-16): Caixa PDV, Produtos & Preços, Histórico de Vendas e Fechamento de Caixa; Configurações saiu. Por padrão, ele só mostra as seções que já abrem tela pronta, ou seja, só o Caixa PDV. As outras aparecem, com "Em construção" e o que vai ter ali, quando `showSectionsUnderConstruction` fica `true`.

### Versão simplificada

As escolhas em que o v2 mostra duas versões ficam em `LAYOUT_OPTIONS`, em `src/presentation/layoutOptions.ts`, até o PO fechar a lista de ações da US-16:

| Opção | Padrão | O que faz |
| --- | --- | --- |
| `showSectionsUnderConstruction` | `false` | Mostra no menu as seções que ainda não têm tela |
| `showRegisterAndShift` | `false` | Mostra "Caixa Aberto" e "Turno 01" no cartão do terminal (texto provisório: ainda não existe sessão de caixa) |

A matrícula do operador saiu: o operador do backend (#169) não tem matrícula.

A venda registrada não tem mais "Identificador único temporário", "Buffer de Saída" nem "Gaveta de dinheiro destravada": o envio aparece só como "Pendente de Envio" ou "Enviada" no comprovante, e a barra de baixo mantém "Leitor de código de barras pronto". O aviso de API local fora do ar continua, com o texto "Serviço local fora do ar".

## Gravação da venda

A venda completa vai só para a API local (`registerSale`, em `src/infrastructure/api/salesApi.ts`); o caixa não chama mais o `POST /api/v1/sales`. O corpo segue o `CreateSaleDto` da `pdv-local-api` (#170), com o id gerado no terminal (`crypto.randomUUID`) e os valores em centavos:

```json
{ "id": "3f0c…", "number": "OFF-0042", "items": [{ "productId": "8d0c…", "name": "Pilha AA Alcalina 4un", "quantity": 2, "unitPrice": 1590 }], "paymentMethod": "cash", "receivedAmount": 5000, "discount": 180, "soldAt": "2026-10-05T17:32:00.000Z", "operatorId": "5a1f…", "operatorName": "Sergio" }
```

- `unitPrice` é o preço que a forma cobra: `pixPrice` no dinheiro e no Pix, `basePrice` no cartão. O comprovante e o cupom mostram as linhas com esse preço.
- `receivedAmount` só vai no dinheiro; `discount` só quando há desconto.
- Resposta 201 (ou 200 com o mesmo id, sem duplicar): a API local já tentou mandar a venda ao backend; `synced: true` deixa a venda "Enviada" e os `stockWarnings` (`[{ productId, name, stockQuantity }]`) aparecem na venda registrada. Com `synced: false`, ela fica "Pendente de Envio" e a fila da API local tenta de novo sozinha.
- Sem resposta da API local (ou recusa): a venda inteira fica no navegador (`pdv.unsentSales`), com o mesmo id, e vai para a API local na próxima conferência do topo ou no "Reenviar pendentes". A API local não duplica o mesmo id, nem o backend.
- Venda com produto de exemplo (id provisório, não UUID): a API local a guarda, mas não a manda ao backend, que não conhece o produto. Ela fica só no caixa e não conta como pendente.
- No app desktop, o sidecar envia as vendas para a URL gravada no build por `apps/pdv/scripts/prepare-sidecar.sh` (a mesma `VITE_API_URL`, ou `PDV_BACKEND_URL` se definida). Para apontar para outro backend sem gerar outro build, abra o app com `BACKEND_URL=...` no ambiente: o `.env` do build não sobrescreve essa variável.

No navegador (`localStorage`):

| Chave | O que guarda |
| --- | --- |
| `pdv.saleSequence` | Último número usado no OFF-NNNN |
| `pdv.unsentSales` | Vendas completas que a API local ainda não recebeu (ela estava fora do ar) |
| `pdv.operator` | Operador escolhido, lembrado até alguém trocar |
| `pdv.operators` | Última lista do `GET /api/v1/operators`, para escolher o operador sem internet |

As chaves da versão anterior (`pdv.pendingSales`, `pdv.browserSales` e `pdv.saleExtras`) são lidas uma vez: as vendas delas entram em `pdv.unsentSales`, sem se perder, e vão para a API local; depois as chaves saem.

Se nem a API local nem o navegador conseguirem guardar, a venda não é dada como registrada: o pagamento continua aberto com o aviso para tentar de novo.

Limitações:

- A venda com produto de exemplo nunca chega ao sistema central: fica só no caixa. O produto de exemplo não é trocado pelo real de mesmo nome, porque o preço pode ser outro.
- A venda recusada pelo backend (por exemplo, um produto apagado depois da venda) fica pendente na API local, com o motivo, até alguém resolver no backend: o caixa não tem como descartá-la.

## Dados provisórios

Tudo o que é provisório está marcado com o comentário `PROVISÓRIO` no código, com o contrato esperado e como apagar.

| O quê | Onde | Troca por |
| --- | --- | --- |
| Produtos sem o backend: os 6 do Figma, com os códigos, EANs e preços das telas (Tricô Acolhedor, Café Especial Moído 500g, Caixinha de Som BT Portátil, Pilha AA Alcalina 4un, Mouse Pad Ergonômico, Relógio Simples Minimalista). Venda com eles não vai ao backend, que não conhece os ids: conta como pendente até o próximo reenvio, que a deixa só no caixa | `src/infrastructure/api/provisional/exampleProducts.ts`, lidos por `productCatalogApi.ts` | `GET /products` na `pdv-local-api` (cópia local do catálogo para vender sem internet) |
| Detalhe (marca ou variação) dos produtos do backend: o produto com o nome de um dos 6 do Figma (sem diferença de acento, maiúscula ou espaço) usa o do exemplo; os outros mostram a categoria. O código (`code`) e o EAN (`barcode`) já são os do backend | `src/infrastructure/api/provisional/productDetail.ts` | Campo de marca/variação no produto do backend |
| Loja, terminal, turno e caixa aberto | `src/infrastructure/api/terminalSession.ts`, lido pelo hook `useTerminalSession` (as telas recebem a sessão por props) | Sessão de caixa (ex.: `GET /api/v1/cash-sessions/current`) |
| Operador escolhido numa lista, sem senha (#169/#172) | `src/infrastructure/api/operatorsApi.ts` e `src/application/terminal/useOperator.ts` | Login do operador, se o PO escolher a variante "b" da UX #174 (usuário e PIN) |
| Número OFF-NNNN gerado no terminal | `src/infrastructure/api/salesApi.ts` (contador no navegador) | Sequencial da venda gerado pela `pdv-local-api` |
| Produtos sem o backend depois de carregar: se a recarga depois da venda falha, o caixa continua com os produtos reais já carregados (os ids que o backend conhece), com o estoque "não conferido" | `src/application/sale/useProducts.ts` | Produtos e último estoque da cópia local do catálogo na `pdv-local-api` (task [Back] #171) |

Decisões que valem confirmar com o PO:

- Operador escolhido numa lista, sem senha nem PIN (variante "a" da UX #174); o mesmo operador aparece no topo, no comprovante e no cupom.
- Cartão sem separar crédito e débito: os dois pagam o `basePrice` (o Figma mostra "Cartão Débito" e "Cartão Crédito").
- As teclas 1, 2 e 3 escolhem a forma de pagamento; dentro dos campos de valor, onde o número é digitado, vale Alt + o número.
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
├── application/      # o que as telas usam (useCart, useProducts, useRegisterSale, usePendingSales, useOperator, useTerminalSession, shareReceiptOnWhatsApp)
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

Os testes cobrem as contas da sacola e do pagamento (o caso do Figma: 351,50 − 21,50 = 330,00; com 350,00 recebidos, troco de 20,00), a busca, os produtos do backend (e os de exemplo sem ele), a regra do item sem estoque nos três modos (busca, leitor e +, estoque não conferido, recarga depois da venda), a gravação na API local (corpo completo, operador, forma de pagamento, API local fora do ar, venda do navegador que vai para ela com o mesmo id, pendentes da versão anterior), o "N pendente" que volta a zero sozinho, o reenvio das pendentes (`POST /sales/sync`), o operador (escolha pela lista e pelo F10, lembrado, F4 sem operador, carregando, erro e lista guardada), Pix e cartão (total pelo `pixPrice` ou `basePrice`, desconto reaplicado, sem recebido nem troco, forma no comprovante, no cupom e na venda), o checkout rápido (recebido preenchido, Enter confirma, outro valor calcula o troco), a leitura de código não cadastrado (código desconhecido ou parcial não adiciona nada, recarga dos produtos, carregando e indisponíveis, item sem estoque, leitura com o pagamento aberto e com o foco fora da busca) e o fluxo principal na tela, com a API local e o backend simulados.
