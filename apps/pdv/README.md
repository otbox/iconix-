# PDV (frente de caixa)

App do caixa da Loja ES (React + TypeScript + Vite, empacotado como app desktop pelo Tauri). Ele roda no computador do balcão e grava as vendas na API local (`apps/pdv-local-api`), que funciona mesmo sem internet.

Esta versão é o **caixa mínimo** do Figma "Caixa Venda Múltiplos Itens (Offline)": montar a sacola, receber em dinheiro e registrar a venda no terminal. Parte dos dados ainda é provisória (veja [Dados provisórios](#dados-provisórios)).

## Como rodar

Na raiz do projeto:

```sh
pnpm install
cp apps/pdv/.env.example apps/pdv/.env   # opcional: VITE_LOCAL_API_URL (padrão http://localhost:3001)
pnpm --filter pdv dev                    # só o caixa, no navegador
```

Abra http://localhost:1420. Não precisa de Rust nem de Tauri para usar no navegador.

- `pnpm dev:pdv` sobe o caixa e a `pdv-local-api` juntos. Sem a API local, o caixa funciona do mesmo jeito: o topo avisa "API local fora do ar" e as vendas ficam guardadas no navegador.
- `pnpm tauri:dev` abre como janela desktop, com a API local como sidecar (precisa do Rust; veja o README da raiz).

## Como funciona o caixa

1. **Busca (F2)**: digite o nome, o SKU (com ou sem `#`) ou o EAN. Não diferencia acentos. Enter ou clique adiciona o produto destacado; as setas mudam o destaque.
2. **Leitor de código de barras**: o leitor "digita" o EAN e aperta Enter na busca, então o produto entra direto na sacola. Se o código não existir, a busca avisa e o texto fica selecionado: a próxima leitura substitui o código errado em vez de se juntar a ele. Como o leitor digita onde estiver o foco, depois de um clique de mouse na sacola ou nas ações (− e +, lixeira, linha, Cancelar Item, Finalizar Venda) e ao voltar de outra página do menu, o foco volta para a busca; assim o Enter do leitor não aperta de novo o botão clicado. Pelo teclado (Tab), o foco fica onde a pessoa deixou.
3. **Sacola**: passar o mesmo produto de novo soma a quantidade. − e + mudam a quantidade (− na última unidade tira a linha) e a lixeira remove. O item que acabou de entrar, ou a linha clicada, fica selecionado. O resumo mostra "N itens na sacola (M unidades)" e o subtotal.
4. **Pagamento (F4 "Finalizar Venda")**: só Dinheiro, como no Figma. O operador informa o valor recebido e, se quiser, um desconto em R$. Total = subtotal − desconto; troco = recebido − total. "Confirmar Venda" fica bloqueado enquanto o recebido não cobre o total, e a tela mostra quanto falta.
5. **Gravação**: a venda vai para `POST /sales` na API local. Se ela não responder (ou recusar), a venda fica guardada no navegador e a tela avisa.
6. **Venda registrada**: "Venda #OFF-NNNN Registrada com Sucesso!", com o comprovante digital (data, operador, pagamento, subtotal, desconto, "Pendente de Envio", total pago e troco), os itens registrados e a barra "Caixa Livre".
7. **Imprimir (F8)** usa `window.print()` com uma folha que mostra só o cupom não fiscal. **Enviar por WhatsApp** abre o WhatsApp com o texto do cupom (sem número: o WhatsApp pede a conversa).
8. **ENTER ou F2** começam uma venda nova, com a sacola vazia e a busca pronta.

O topo mostra "N pendente": as vendas com `synced` falso no `GET /sales` da API local mais as que ficaram só no navegador.

A tela foi conferida a partir de 360 px de largura. Na janela do Tauri (800 x 600), o topo mostra a loja, o aviso da API local e o operador só com ícone (o texto aparece ao passar o mouse). Abaixo de 768 px, o menu lateral vira uma faixa no topo, sem o terminal e os ATALHOS RÁPIDOS, e os atalhos F2 e F4 do topo saem (o celular não tem teclas F). Até 1100 px, na venda registrada, "Imprimir Não-Fiscal (F8)" e "Enviar por WhatsApp" descem para baixo do título.

### Atalhos

| Tecla | Na venda em andamento | No pagamento | Na venda registrada |
| --- | --- | --- | --- |
| F2 | Vai para a busca | — | Nova venda |
| F4 | Abre o pagamento | — | — |
| F8 | Avisa que Sangria / Suprimento está em construção | — | Imprime o cupom |
| ESC | Cancela o item selecionado (ou o último). Com texto na busca, só limpa a busca | Volta para a sacola | Vai para o comprovante ("Ver Cupom") |
| ENTER | Adiciona o produto da busca | Confirma a venda | Nova venda |

Os chips "F2 Catálogo" e "F4 Pagamento" do topo fazem o mesmo que as teclas. Em outra página do menu, F2 e F4 voltam para o caixa.

### Menu

O PDV não usa rotas: a janela do Tauri não tem barra de endereço, então o menu só troca a área de conteúdo. A sacola continua montada ao trocar de página. Histórico de Vendas, Produtos & Preços, Fechamento de Caixa e Configurações mostram "Em construção" com o que vai ter ali (o cadastro de produtos e preços fica no ERP).

## Gravação na API local

O corpo segue o `CreateSaleDto` de hoje da `pdv-local-api`:

```json
{ "items": "[{\"productId\":\"…\",\"sku\":\"EL-012\",\"barcode\":\"7891033481023\",\"name\":\"Pilha AA Alcalina 4un\",\"quantity\":2,\"unitPriceInCents\":1590,\"totalInCents\":3180}]", "total": 31.8 }
```

- `items` é texto com o JSON dos itens, porque a coluna é `text`.
- `total` vai em reais, porque a coluna é `real`. No front, todos os valores são inteiros em centavos e só viram reais no envio.
- O id (uuid), o `synced` e o `createdAt` vêm da resposta.

No navegador (`localStorage`):

| Chave | O que guarda |
| --- | --- |
| `pdv.saleSequence` | Último número usado no OFF-NNNN |
| `pdv.saleExtras` | Número, pagamento, recebido, troco, desconto, subtotal e operador de cada venda gravada na API local, pelo id |
| `pdv.browserSales` | Vendas inteiras que ficaram só no navegador porque a API local não respondeu |

Se nem a API local nem o navegador conseguirem guardar, a venda não é dada como registrada: o pagamento continua aberto com o aviso para tentar de novo.

## Dados provisórios

Tudo o que é provisório está marcado com o comentário `PROVISÓRIO` no código, com o contrato esperado e como apagar.

| O quê | Onde | Troca por |
| --- | --- | --- |
| Produtos: os 6 do Figma, com os mesmos SKU, EAN e preços do ERP (Tricô Acolhedor, Café Especial Moído 500g, Caixinha de Som BT Portátil, Pilha AA Alcalina 4un, Mouse Pad Ergonômico, Relógio Simples Minimalista) | `src/infrastructure/api/provisional/exampleProducts.ts`, lidos por `productCatalogApi.ts` | `GET /products` na `pdv-local-api` (cópia local do catálogo: id, name, sku, barcode, variant e sellingPrice em centavos). Basta trocar o corpo de `listProducts()` e apagar a pasta `provisional/` |
| Loja, terminal, turno, caixa aberto, operador e matrícula | `src/infrastructure/api/terminalSession.ts`, lido pelo hook `useTerminalSession` (as telas recebem a sessão por props) | Login do operador e sessão de caixa (ex.: `GET /api/v1/me` e `GET /api/v1/cash-sessions/current`) |
| Número OFF-NNNN, forma de pagamento, recebido, troco, desconto e operador da venda | `src/infrastructure/api/salesApi.ts` (guardados no navegador, pelo id da venda) | Campos `number`, `paymentMethod`, `receivedAmount`, `changeAmount`, `discount` e `operatorId` na venda da `pdv-local-api` |
| "Pendente de Envio" e "Buffer de Saída: Aguardando ping" | Seguem o `synced` da venda, que hoje nunca muda | Sincronização das vendas com o backend principal |

Decisões que valem confirmar com o PO:

- O Figma mostra "Operador Carlos" no topo e "Sérgio (Balcão)" no cupom. Aqui o mesmo operador provisório aparece nos dois lugares.
- Só "Dinheiro" como forma de pagamento, que é o que o Figma mostra. Pix e cartão ficam para depois.
- A venda em andamento e o pagamento não têm frame no Figma: foram montados com as peças do próprio frame e do painel de componentes.
- Os EANs são os da tela Gestão & Estoque do Figma, os mesmos do ERP (a tela Produtos & Preços mostra outros).

## Fora desta versão

Configuração da janela do Tauri, hash de autenticação do cupom, envio por SMS, Sangria / Suprimento, Histórico de Vendas e Fechamento de Caixa.

## Organização das pastas

Em camadas, como o ERP:

```
src/
├── domain/           # regras sem React: sacola, busca, pagamento, cupom, valores em centavos
├── application/      # o que as telas usam (useCart, useProducts, useRegisterSale, usePendingSales, useTerminalSession, shareReceiptOnWhatsApp)
├── infrastructure/   # API local (localApi, salesApi, productCatalogApi), dados provisórios e navegador
└── presentation/     # moldura (Sidebar, Topbar, PdvLayout), componentes e páginas
```

As telas (`presentation`) não importam a `infrastructure`: passam sempre pela `application`, como no ERP.

Os tokens de cor, texto e espaço são os do design system Loja ES, copiados de `apps/catalog/src/index.css` (o repositório não tem um pacote compartilhado). A fonte é a Plus Jakarta Sans (`@fontsource-variable/plus-jakarta-sans`), e códigos e valores usam fonte monoespaçada.

## Validação

```sh
pnpm --filter pdv test
pnpm --filter pdv lint
pnpm --filter pdv build
```

Os testes cobrem as contas da sacola e do pagamento (o caso do Figma: 351,50 − 21,50 = 330,00; com 350,00 recebidos, troco de 20,00), a busca, a gravação (com a API local no ar e fora do ar) e o fluxo principal na tela, com a API local simulada.
