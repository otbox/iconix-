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

Confira a API em http://localhost:3000/docs. `apps/erp/.env` usa `VITE_API_URL=http://localhost:3000` (sem `/api/v1` no final). Reinicie o Vite após alterar esse arquivo. Sem backend, o Início mostra o aviso de falha com "Tentar novamente".

## Moldura e design system

O ERP é o painel de gestão da loja (produtos, preços e estoque). Ele segue as telas desktop do Figma Loja ES de Produtos & Preços e Gestão & Estoque e o design system delas, o mesmo do catálogo. Essas telas usam a moldura do caixa; o que é de caixa (terminal, turno, atalhos de venda, pagamento e vendas pendentes) fica só no app PDV e saiu do ERP na #138.

- **Tokens:** `src/index.css` tem as cores, a escala de texto, os espaços (4 a 64px), os raios (4, 8, 12 e 16px e redondo) e as sombras, com os mesmos nomes do catálogo (papéis de cor do Material 3). Atenção: `--color-primary` é o oliva (#705d00); o amarelo da marca é `--color-primary-container` (#ffd700). Os módulos CSS usam só esses tokens. A fonte é a Plus Jakarta Sans (`@fontsource-variable/plus-jakarta-sans`, a mesma versão do catálogo), e `--font-family-mono` fica para código, EAN, valores e teclas.
- **Menu lateral (256px):** bloco "Loja ES / GESTÃO DA LOJA" e as telas de gestão: Produtos & Preços, Gestão & Estoque e Fiado. Os atalhos ficam na barra de cada página. No celular o menu vira gaveta.
- **Topo (64px):** "F2 Catálogo" e o usuário logado (nome e perfil, como "Sergio / Administrador") com o avatar oliva. Nome e avatar abrem o menu da conta, com "Sair". Entre 768 e 899px (tablet ou janela estreita), o nome do usuário sai da tela; no celular fica só o avatar. O seletor de lojas fictícias saiu na #274: o Sergio tem uma loja só.
- **F2:** é da moldura. Leva o foco ao campo da página marcado com `data-page-search`; numa página sem busca, abre Produtos & Preços e foca a busca de lá. Uma página nova só precisa marcar a sua busca, sem registrar o F2.

### Componentes e hooks para as telas

| Peça                            | Pasta                                       | Para quê                                                                                                                                                                                                   |
| ------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                        | `presentation/components/Button`            | Primário, contorno e tonal, com o chip da tecla (`shortcut="F6"`, anunciado por `aria-keyshortcuts`). `getButtonClassName` dá a mesma cara a um `<Link>`                                                   |
| `Kbd`                           | `presentation/components/Kbd`               | Chip da tecla ("F2") ou da tecla com a ação ("F2 Catálogo")                                                                                                                                                |
| `Badge`                         | `presentation/components/Badge`             | Selos das telas: Ativo, Mais Vendido, Promoção, Reposição, CRÍTICO, NORMAL, ATENÇÃO, Meta atingida e as tags de estoque                                                                                    |
| `StockQuantityPill`             | `presentation/components/StockQuantityPill` | Pílula de estoque ("18 un."), vermelha ou amarela, com legenda opcional                                                                                                                                    |
| `Pagination` e `PageSizeSelect` | `presentation/components/Pagination`        | "Anterior 1 2 3 … 24 Próxima" ou setas, e "Itens por pág"                                                                                                                                                  |
| `useShortcuts`                  | `presentation/hooks`                        | Teclas F e Espaço da página; ficam quietas enquanto se digita, com um diálogo aberto ou com a gaveta aberta                                                                                                |
| `useRowSelection`               | `presentation/hooks`                        | Linhas marcadas, uma a uma ou a página toda                                                                                                                                                                |
| `useBarcodeScanner`             | `presentation/hooks`                        | Leitura do leitor de código de barras (dígitos rápidos seguidos de Enter) fora dos campos de texto; com `scope`, também dentro dos campos de um formulário, que voltam a ter o que tinham antes da leitura |
| `downloadCsv`                   | `infrastructure/browser`                    | Planilha com `;` e BOM, que abre certo no Excel em português. Texto que começa com = + - @ ganha um apóstrofo para não virar fórmula; só um número negativo puro ("-16") passa como está                   |

### Login e sessão

Todas as páginas do ERP exigem login. Sem sessão, qualquer endereço leva a `/login` e, depois de entrar, volta para a página pedida (ou para o Início, quando se abriu o próprio `/login`). "Sair", no menu da conta (nome e avatar no topo), encerra a sessão e mostra o login de novo.

O backend cria o administrador no primeiro boot a partir de `ERP_ADMIN_NAME`, `ERP_ADMIN_EMAIL` e `ERP_ADMIN_PASSWORD` (veja `apps/backend/.env.example`), só se ainda não houver usuários. Ainda não existe cadastro de usuários nem "esqueci a senha".

| Rota                        | O que faz                                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/auth/login`   | Recebe `{ "email", "password" }` e devolve `{ "accessToken", "user": { "name", "role" } }`; grava o refresh token num cookie httpOnly. Senha ou e-mail errados: 401 |
| `POST /api/v1/auth/refresh` | Troca o refresh token do cookie por um novo e devolve outro access token. Sem sessão: 401                                                                           |
| `POST /api/v1/auth/logout`  | Revoga o refresh token e apaga o cookie (204)                                                                                                                       |
| `GET /api/v1/me`            | Com `Authorization: Bearer`, devolve `{ "name": "Sergio", "role": "Administrador" }`                                                                                |

Como funciona (`src/infrastructure/api/backendApi.ts` e `sessionApi.ts`, `src/application/session/AuthProvider.tsx`):

- **Access token:** JWT de 15 minutos, guardado só em memória (nunca no `localStorage`) e enviado em toda chamada ao backend. Quando uma chamada recebe 401, o ERP renova o token pelo cookie e repete a chamada uma vez. Várias chamadas ao mesmo tempo dividem um único refresh. Entre abas, uma trava da Web Locks API (`navigator.locks`, só em HTTPS e `localhost`) faz cada aba esperar a anterior terminar o refresh e usar o cookie já trocado.
- **Refresh token:** vale 7 dias e fica num cookie httpOnly (`iconix_refresh`, `SameSite=Strict`, `Path=/api/v1/auth`), que a página não lê. Cada refresh troca o token por outro. Por 10 segundos, o token recém-trocado ainda vale (duas abas renovando juntas, mesmo sem a trava). Depois disso, um token já trocado que volta (cookie copiado) derruba todas as sessões do usuário.
- **Ao abrir o ERP:** "Carregando…" enquanto o refresh confere o cookie. Recarregar a página mantém a sessão. Com o backend fora do ar, o login aparece com o aviso "Não foi possível conectar ao servidor".

Protegidas no backend: `POST`, `PATCH` e `DELETE /api/v1/products`, `POST /api/v1/categories`, o estoque e as leituras do histórico de vendas (`GET /api/v1/sales` e `/sales/top-products`). `GET /api/v1/products`, o registro e a consulta de uma venda (`POST /api/v1/sales` e `GET /api/v1/sales/:id`) e o catálogo continuam abertos, porque o PDV ainda não tem login. As rotas que o ERP vai ganhar (estoque, histórico de preço) devem usar o mesmo `JwtAuthGuard` quando existirem.

O cookie só volta ao backend se o ERP falar com ele pelo mesmo site. Em dev, o proxy `/backend` do Vite cuida disso e reescreve o `Path` do cookie (`cookiePathRewrite` em `vite.config.ts`). Veja "Backend hospedado futuramente" para a produção.

## Produtos

A página `/produtos` lista os produtos (`GET /api/v1/products`) e cadastra pelo botão "Novo Produto", que abre o formulário. Depois de salvar, o formulário fecha, a lista é buscada de novo e volta para a página 1, onde o produto novo aparece junto com o aviso "Produto cadastrado". Com dados preenchidos, fechar o formulário (Esc, clique fora, "✕" ou "Cancelar") pergunta antes de descartar.

### Contrato do cadastro

`POST /api/v1/products` recebe `multipart/form-data`. O navegador define automaticamente o `Content-Type` e o boundary do `FormData`.

| Campo                | Regra                                                                                                                                                                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`               | Obrigatório, até 150 caracteres                                                                                                                                                                                                                           |
| `category`           | Obrigatória; o nome de uma categoria que o backend aceita (veja "Categorias" abaixo)                                                                                                                                                                      |
| `basePrice`          | Obrigatório, inteiro em centavos maior que zero e até 2.147.483.647 (R$ 21.474.836,47): o preço base, sem desconto, que é o do cartão                                                                                                                     |
| `pixDiscountPercent` | Opcional, de 0 a 99,99 com até 2 casas: o desconto do Pix sobre o preço base; sem ele, ou zero, não há desconto                                                                                                                                           |
| `costPrice`          | Opcional, inteiro em centavos de zero a 2.147.483.647; vazio é omitido                                                                                                                                                                                    |
| `minStock`           | Opcional, inteiro de zero a 2.147.483.647; vazio é omitido (o backend grava 0). Abaixo dele o produto é "estoque baixo". Depois do cadastro, o `PATCH` o aceita e o formulário de edição o mostra; também se altera na tela de Estoque ("Alterar mínimo") |
| `stockQuantity`      | Opcional, inteiro de zero a 2.147.483.647; vazio ou zero é omitido. O backend grava o saldo e a movimentação `initial` na mesma transação. Só no cadastro: o `PATCH` o recusa (400), e o saldo de um produto existente muda pela tela de Estoque          |
| `description`        | Opcional, até 2.000 caracteres; recomendada no formulário porque aparece no catálogo                                                                                                                                                                      |
| `barcode`            | Opcional; EAN-8, UPC-A, EAN-13 ou GTIN-14 (só dígitos, com o verificador certo) e único entre os produtos; vazio é omitido                                                                                                                                |
| `supplierId`         | Opcional; o id de um fornecedor cadastrado (`GET /api/v1/suppliers`, #306). No `PATCH`, texto vazio tira o fornecedor; um id que não existe dá 400                                                                                                        |
| `image`              | Obrigatória; JPEG, PNG ou WebP, até 5 MB                                                                                                                                                                                                                  |

**Fornecedores (#299).** O botão "Fornecedores" do topo de Produtos abre o cadastro (nome e telefone opcional, as mesmas regras do backend), com a lista e "Alterar" em cada um; tudo pelo `useSuppliers` (`GET`, `POST` e `PATCH /api/v1/suppliers`, com login). O formulário de produto tem o campo "Fornecedor" (um por produto). Na entrada por compra da tela de Estoque, o fornecedor do produto vem preenchido e a movimentação fica ligada a ele (`supplierId`); o campo continua texto livre (#258): outro nome digitado vai sem o id, e o histórico de movimentações mostra o fornecedor gravado.

**Precificação.** O banco guarda só o custo, o preço base e o desconto do Pix. O preço Pix (`pixPrice`), o valor do desconto (`pixDiscountAmount`), o markup e o lucro são sempre calculados: o backend devolve os dois primeiros em cada produto (somente leitura, `cashPrice` e `cardPrice` não existem mais), e o ERP calcula os outros dois na tela (`domain/product/pricing.ts`). O markup é o lucro sobre o custo, `(preço − custo) ÷ custo`. No formulário (`PricingFields`, o mesmo bloco do painel Nova Entrada), o preço no cartão e o markup se calculam um ao outro: o último que a pessoa digitou manda, e o outro aparece já calculado (informar o markup exige o custo). "Aplicar desconto no Pix" liga o campo "Desconto (%)" e mostra o preço Pix, o desconto em reais, o markup e o lucro no Pix; desligado, o desconto é zero. O formulário confere tudo isso antes de enviar. O limite dos preços vem do inteiro de 32 bits do banco: acima dele, o backend responde com erro 500 em vez de recusar o valor. Fotos grandes, ou em outro formato que o navegador abra, são reduzidas e convertidas para JPEG antes do envio. As recusas do backend (400, 409, 413 e 415) viram mensagens próprias em português; o texto cru dele não aparece na tela. O 409 é o código de barras que já é de outro produto.

O campo "Código de barras (EAN)" aceita a leitura do leitor USB, e o Enter do fim da leitura não envia o formulário. A leitura vale com o foco em qualquer ponto do formulário: com o foco em outro campo (o Nome, por exemplo), o código vai para o campo de código de barras e o campo em foco fica como estava, com o foco nele; sem foco num campo, ou com ele no próprio código, o foco segue para o próximo campo vazio. Uma leitura que não passa na regra do backend (tamanho ou verificador) avisa "Código não reconhecido. Leia de novo ou digite", sem mexer nos outros campos. Um código que já é de outro produto da lista carregada mostra o nome dele, com "Abrir produto" (abre a edição dele, depois de confirmar o descarte) e "Limpar código", e o formulário não salva com ele. Se ainda assim o backend responder 409 ao salvar, o aviso fica no campo e o resto continua preenchido; uma falha de rede mostra o aviso de conexão e deixa salvar de novo. Cada leitura é anunciada ao leitor de tela. O código interno do produto (`code`, ex.: "Y5ZQC") não vai no cadastro: o backend gera e ele nunca muda; a edição só o mostra, ao lado do título. O antigo campo `price` não é enviado. Produtos novos ficam ativos no catálogo por padrão.

### Edição

O "Editar" do menu ⋮ de cada linha abre o mesmo formulário, com o título "Editar produto" e os dados atuais do produto. A foto é opcional: sem foto nova, fica a atual. A chave "Aparece no catálogo" liga e desliga a visibilidade do produto no catálogo público (`GET /api/v1/catalog/products`); desligado, ele continua na listagem do ERP com o selo "Inativo". A chave "Destaque na vitrine" (também no cadastro, desligada por padrão) põe o produto em "Destaques da Semana" no catálogo (`isFeatured`, destaque manual e sem prazo); a linha dele na listagem ganha o selo "Destaque". Em destaque com "Aparece no catálogo" desligado, o formulário avisa que o cliente não vê o produto. Depois de salvar, o formulário fecha, a lista é buscada de novo e aparece o aviso "Produto atualizado".

`PATCH /api/v1/products/:id` recebe `multipart/form-data` com os mesmos campos do cadastro, todos opcionais, mais `isActiveInCatalog` (`"true"` ou `"false"`). O formulário envia só o que mudou (o código de barras apagado vai como texto vazio, e o backend o apaga): o que não vai na requisição fica como está, e salvar sem nenhuma alteração apenas fecha o formulário. Apagar a descrição envia texto vazio; apagar o custo envia zero, o mesmo valor que o backend grava quando o cadastro não informa o custo. Se o produto foi excluído enquanto o formulário estava aberto (404), o formulário avisa e não deixa salvar de novo; ao fechar, sem a pergunta de descarte, a lista é buscada de novo, já sem ele, e o foco vai para o título da página.

O backend devolve os produtos sem ordem definida. A listagem os ordena no front, dos cadastrados mais recentemente para os mais antigos, para que um produto editado não troque de posição nem de página.

### Exclusão

O "Excluir" do menu ⋮ de cada linha abre uma confirmação com o nome do produto. `DELETE /api/v1/products/:id` apaga o produto e a foto de vez, então a confirmação avisa que não dá para desfazer e, se o produto aparece no catálogo, sugere desligar "Aparece no catálogo" na edição, que só o tira da loja. Ao confirmar, a lista é buscada de novo e aparece o aviso "Produto excluído", o mesmo do cadastro e da edição. Se o backend falhar, a mensagem aparece na própria confirmação e o produto continua na lista. Um 404 (produto já excluído em outra aba ou aparelho) conta como exclusão feita.

### Listagem no celular e busca

Abaixo de 768px, o mesmo corte do menu recolhível, cada produto aparece num cartão com foto, nome, código, categoria, a pílula de estoque, preço (com o preço "de" riscado na promoção), o selo "No catálogo" ou "Fora do catálogo" e os botões "Editar" e "Excluir", que abrem os mesmos fluxos do menu ⋮ da tabela. A página troca a tabela pelos cartões com o `useMediaQuery` (`src/presentation/hooks`); os avisos de carregando, erro e lista vazia continuam vindo da tabela. No computador a tabela não muda; numa janela estreita demais para as 9 colunas, ela rola de lado dentro do quadro.

A busca procura no nome, na categoria, na descrição, na marca, no detalhe, no código (com ou sem "#") e no EAN, sem diferenciar maiúsculas nem acentos ("eletronicos" encontra "Eletrônicos").

### Tela Produtos & Preços

A página segue o Figma "Produtos & Preços (Otimizado)". O que ela tem, além do cadastro, da edição e da exclusão:

- **Cabeçalho:** trilha "Catálogo › Produtos & Gestão de Preços"; "N produtos cadastrados • N em promoção • N com estoque baixo" (o total, a promoção e o estoque são do backend; "estoque baixo" é o mesmo do filtro: de 1 unidade até abaixo do mínimo, sem os zerados); e os botões "Reajuste em Lote", "[F7] Exportar planilha" e "Novo Produto [F6]".
- **Cards:** "Promoções vigentes" e "Alerta reposição" contam os produtos em promoção e os abaixo do mínimo, com dois exemplos. "Ver todos →" mostra só o Status Promoção, e "Repor estoque →" leva à tela de Estoque, já filtrada pelos críticos (abaixo do mínimo, inclusive zerados). Os inativos, que antes tinham um card, são achados pelo filtro Status.
- **Busca e filtros:** Status tem Ativo, Inativo, Mais Vendido, Promoção (vigente), Promoção agendada e Reposição e olha o que o produto é, e não só o selo: um produto inativo em promoção aparece em Promoção, com o selo Inativo. Estoque tem três grupos que não se sobrepõem, cada um pelo mínimo do próprio produto: Sem estoque (zerado), Estoque baixo (de 1 unidade até abaixo do mínimo) e Em estoque (do mínimo para cima). O funil riscado limpa tudo e leva o foco para a busca. Todo filtro volta para a página 1.
- **Tabela:** Produto & Marca (foto de 36px e "Marca • detalhe"), Código / EAN, Categoria, Estoque (pílula vermelha abaixo do mínimo), P. Custo, Preço de Venda (com o preço "de" riscado na promoção), Status e Ações. Cada linha tem um selo só, nesta ordem: Inativo, Reposição, Promoção (com o desconto), Mais Vendido e Ativo. Embaixo do selo, o período da promoção: "até 20/11" na vigente e "Agendada: 25/11 a 30/11" na que ainda vai começar (essa ainda não muda o preço nem o selo). A linha em promoção é amarelada, e a em reposição, rosada. A coluna "Cadastrado em", que não está no Figma, saiu; a ordem continua a dos mais recentes primeiro.
- **Ações da linha:** a etiqueta imprime a etiqueta do produto; o ⋮ tem "Editar" e "Excluir", com os fluxos de antes. Ao fechar o formulário ou a confirmação, o foco volta ao ⋮.
- **Seleção e teclas:** a caixa do cabeçalho marca as linhas da página, com o traço quando só parte está marcada. F2 vai para a busca (é da moldura), F6 abre o cadastro, F7 exporta a planilha, F8 imprime as etiquetas das linhas marcadas e Espaço marca a linha em foco (um clique na linha, fora dos botões, põe o foco nela). Os chips da barra "Atalhos operacionais" fazem o mesmo que as teclas. Com o formulário ou um diálogo aberto, nenhuma tecla da página dispara.
- **Leitor de código de barras:** a leitura do leitor, em qualquer ponto da página fora de um campo de texto, põe o EAN na busca, tira os outros filtros e destaca a linha do produto, que recebe o foco (o Espaço já a marca). Um EAN válido que não está cadastrado mostra o aviso "Código ... não cadastrado." com "Cadastrar com este código" (ou F6), que abre o cadastro já com ele; o aviso some ao mudar a busca. Uma leitura que não é um EAN válido pede outra.
- **Reajuste em Lote:** aumenta ou reduz o preço no cartão (o preço base) em %, e o preço Pix acompanha, nas linhas marcadas ou, sem nenhuma marcada, em toda a lista filtrada, com a prévia "de → para" do cartão e do Pix. Cada preço vai pelo `PATCH /api/v1/products/:id` que a edição já usa, só com o `basePrice` (o desconto do Pix de cada produto continua o mesmo), um produto de cada vez (`useBulkPriceUpdate`). Tudo salvo: o diálogo fecha e aparece "Preços atualizados". Com alguma falha, o diálogo diz quantos foram salvos e quais falharam, e a lista já mostra os que foram salvos. A redução precisa ser menor que 100%, e nenhum preço (nem o Pix) pode zerar, nem o do cartão passar de R$ 21.474.836,47.
- **Etiquetas:** a impressão do navegador abre só com as etiquetas (nome, preço, código e EAN), em 3 colunas no tamanho das folhas A4 de etiquetas adesivas (63,5 × 38,1 mm). `LabelSheet` e `useLabelPrinting` (`presentation/components/LabelSheet`) servem a Produtos & Preços e podem servir a outras telas.
- **Exportar planilha:** baixa um CSV com todas as linhas filtradas, de todas as páginas, com marca, código, EAN, estoque, preços e status, pelo `downloadCsv`. Importar planilha não aparece enquanto o backend não importa (ver "Dependências do backend").
- **Rodapé:** "Exibindo 1 a 6 de N produtos" e a paginação "Anterior 1 2 3 … 24 Próxima". O aviso do Figma "Preços sincronizam em tempo real no PDV" saiu: é do caixa, e essa sincronização não existe.
- **Celular:** os cartões descritos acima; a barra de atalhos não aparece.

**Formulário do produto.** Além de nome, categoria, preços, estoque, EAN e descrição, o cadastro e a edição têm "Marca" e "Detalhe" (até 60 caracteres), "Coleção" (até 60) e "Características" (até 6 linhas de até 80 caracteres, com adicionar, remover e mudar a ordem; linha vazia não é salva), todos opcionais e com contador. A edição envia só o que mudou, e o "Descartar alterações?" conta esses campos. Um 400 do backend que cite só um desses campos aparece no próprio campo. Na edição, "Mais fotos" mostra a principal e as adicionais (até 5 no total): cada foto passa pelo mesmo preparo da principal e é salva na hora (`POST/DELETE /api/v1/products/:id/images`), com "Enviando..." ou "Removendo..." na miniatura e confirmação antes de remover. No cadastro novo, as fotos extras ficam para depois de salvar. Os limites ficam em `domain/product/productLimits.ts`, iguais aos do backend.

**Histórico de preço (#282).** O botão do relógio do Figma saiu da linha: o backend não guarda os preços anteriores e a rota `GET /api/v1/products/:id/price-history` não existe (404), então a tela mostrava um histórico fictício. Ele volta quando o backend persistir o histórico (#215).

**Dados provisórios nesta tela.** Mais Vendido e histórico de preço vêm do `useProductExtras` e do `usePriceHistory` (veja "Dados provisórios" abaixo); o estoque vem do `useStock`, do backend. Nome, foto, marca, detalhe, categoria, código, EAN, custo, preço de venda, promoção e status do catálogo são reais, e o reajuste em lote grava de verdade. O preço de venda é sempre o em vigor (o promocional durante a promoção), e o preço "de" é o `originalPixPrice` do backend; o desconto é calculado pelos dois (de R$ 119,90 por R$ 99,90 dá 17%, embora o Figma escreva -15%). Terminado o período, o backend volta ao preço normal e o selo some sozinho. A planilha leva o preço "de" no cartão (`originalPrice`) e o fim da promoção (`promotionEndsAt`). Produto sem marca cadastrada aparece só com o nome; sem EAN cadastrado, a coluna mostra "—". Enquanto o estoque carrega, ou se ele falhar, a coluna Estoque mostra "—".

**Promoção (#244).** Na edição do produto, o bloco "Promoção" cria ou troca a promoção (uma por produto): desconto em % (inteiro de 1 a 99) ou em R$ (menor que o preço), início (hoje, por padrão) e fim, os dois dias inclusive, no horário da loja. A prévia mostra o preço final no Pix/dinheiro e no cartão, com o normal riscado, e "Encerrar promoção" volta ao preço normal na hora. Como as fotos adicionais, a promoção vai para o servidor na hora (`PUT` e `DELETE /api/v1/products/:id/promotion`), pelo botão do bloco, e a lista recarrega; no cadastro, o bloco não aparece, porque precisa do produto já salvo. O formulário confere as mesmas regras do backend, com as mesmas mensagens (`src/domain/product/promotion.ts`), e nada é enviado com erro. Em promoção, o backend manda o promocional em `basePrice`/`pixPrice` e o normal em `originalPrice`/`originalPixPrice`: o formulário de produto, o reajuste em lote e a entrada por compra partem sempre do normal (`regularPrices`).

**Dados provisórios nesta tela.** Marca e detalhe já são do produto (`brand` e `variant`). Estoque, preço "de", Mais Vendido e histórico de preço vêm do `useProductExtras`, do `useStock` e do `usePriceHistory` (veja "Dados provisórios" abaixo). Nome, foto, categoria, código, EAN, custo, preço de venda e status do catálogo são reais, e o reajuste em lote grava de verdade. O preço de venda é sempre o atual; o desconto é calculado por ele e pelo preço "de" (de R$ 119,90 por R$ 99,90 dá 17%, embora o Figma escreva -15%). Enquanto o backend não manda preço "de" e Mais Vendido, nenhum produto tem essas partes, nem o que tem o nome de um exemplo do Figma (#280): a tela não mostra marca, promoção nem o selo Mais Vendido, e o estoque é o padrão. Sem EAN cadastrado, a coluna mostra "—". Enquanto o estoque carrega, ou se ele falhar, a coluna Estoque mostra "—".

**Dependências do backend.** No produto, o Mais Vendido calculado pelas vendas (os contratos estão em "Dados provisórios"); o histórico de preço persistido, para o botão voltar (#215). Opcionais: `PATCH /api/v1/products/prices`, para o reajuste numa chamada só, e `POST /api/v1/products/import`, para a tela voltar a ter "Importar planilha" (hoje o cadastro exige foto, um produto de cada vez).

### Categorias

O campo Categoria do formulário carrega a lista de `GET /api/v1/categories`, em ordem alfabética. A última opção, "+ Nova categoria", abre um campo para o nome: "Criar categoria" (ou Enter) cria pela API (`POST /api/v1/categories`) e já deixa a categoria selecionada; Esc ou "Cancelar" desiste só da categoria nova. Antes de criar, o formulário confere se o nome já existe com outra grafia, ignorando acentos, maiúsculas e espaços ("Tenis" = "Tênis"), e sugere a existente.

Contrato: `GET` devolve `[{ "id": "...", "name": "Tênis" }]`; `POST` recebe `{ "name": "Tênis" }` em JSON e devolve `{ "id", "name" }` com 201, ou 409 quando o nome já existe com outra grafia. O produto continua levando o nome da categoria no campo `category`.

### Subcategorias

No Dialog "Categorias" (botão "Nova Categoria" de Produtos), cada categoria tem "Subcategorias (N)", que abre a lista dela: adicionar, renomear (no lugar do nome; Enter salva, Esc desiste) e excluir. O nome repetido na mesma categoria, com outra grafia, é avisado antes de enviar; excluir a subcategoria que algum produto usa mostra a recusa do backend (409).

No formulário de produto, o campo Subcategoria aparece embaixo da Categoria quando a categoria escolhida tem subcategorias, só com as dela e "Sem subcategoria" (o padrão). Trocar a categoria tira a subcategoria; o produto pode ficar só com a categoria. O produto vai com `subcategoryId` (vazio tira a subcategoria na edição).

Nas listas de Produtos & Preços e de Estoque, escolher uma categoria mostra o filtro de subcategoria (as usadas pelos produtos dela); com os dois, só os produtos do par. Trocar a categoria limpa a subcategoria.

Contrato: cada categoria do `GET /api/v1/categories` traz `subcategories: [{ id, name }]`; `POST`, `PATCH` e `DELETE /api/v1/categories/:categoryId/subcategories[/:id]` (com login). O produto devolve `subcategoryId` e `subcategory` (nome).

### Ordem das categorias no catálogo

A tela "Ordem das categorias" (`/categorias`, em `src/presentation/pages/CategoryOrderPage`) define a ordem dos chips e das seções de categoria no catálogo. Regra provisória: como o ERP ainda não tem Configurações, ela abre pelo atalho "Ordem das categorias" no topo de Produtos & Preços, e não entra no menu lateral.

- A lista vem de `GET /api/v1/categories` na ordem do catálogo: posição (`position`, menor primeiro) e, no fim, as sem posição em ordem alfabética.
- Cada linha tem "Subir" e "Descer" (botões, então funcionam no teclado e no toque; o foco acompanha a categoria movida). Nada vai para o backend até "Salvar ordem"; "Desfazer mudanças" volta à ordem salva. Sem mudança, os dois ficam desligados e sair da tela não envia nada.
- Salvar manda `PATCH /api/v1/categories/:id` `{ position }` só das categorias que mudaram (`getPositionChanges`, em `src/domain/category/categoryOrder.ts`): cada uma vai para o próprio índice, e o fim da lista que já está em ordem alfabética continua sem posição, para uma categoria nova entrar no meio delas.
- Se um PATCH falhar, a tela mostra o erro e volta à ordem salva (relida da API, porque parte dos PATCH pode ter passado).

## Dados provisórios

As telas Produtos & Preços e Gestão & Estoque do Figma mostram campos que o backend ainda não tem: marca, detalhe, preço "de" da promoção, "Mais Vendido", histórico de preço e todo o estoque (quantidade, mínimo, ideal, local, última entrada, movimentações, fornecedores e indicadores). A promoção já vem do backend (#243). Até as rotas existirem, os outros dados vêm de uma camada provisória, no mesmo padrão das categorias: cada adaptador tenta a rota real e, enquanto ela responde 404 (rota que não existe), usa valores padrão. Nome, categoria, foto, preços, código, EAN e "Aparece no catálogo" continuam vindo do backend, e o preço de venda é sempre o real.

| O quê                                     | Adaptador             | Rota que substitui o provisório                             |
| ----------------------------------------- | --------------------- | ----------------------------------------------------------- |
| Mais Vendido                              | `productExtrasApi.ts` | campo novo no produto (`GET/POST/PATCH /api/v1/products`)   |
| Histórico de preço                        | `productExtrasApi.ts` | `GET /api/v1/products/:id/price-history`                    |

Os adaptadores ficam em `src/infrastructure/api`. As telas não leem os exemplos direto: usam os hooks `useProductExtras` e `usePriceHistory` (`src/application/product`), que devolvem os tipos do domínio (`src/domain/product/productExtras.types.ts`). O estoque segue o caminho sem camada provisória: `useStock` (`src/application/stock`) chama `stockApi.ts`, que fala direto com `GET /api/v1/stock`, `GET /api/v1/stock/movements`, `GET /api/v1/stock/summary`, `GET /api/v1/stock/locations`, `POST /api/v1/stock/movements` e `PATCH /api/v1/stock/:productId`. As regras ficam no domínio, sem React: o selo da linha (`productBadge.ts`), o código com "#" e o EAN que falta como "—" (`productCodes.ts`), o verificador do EAN (`gtin.ts`), e a situação do estoque, as distâncias até o mínimo e o ideal, o resultado de uma movimentação, o custo do lote e a margem bruta (`stockRules.ts`).

**Padrões.** Nenhum produto recebe dado de exemplo pelo nome (#280): antes, um produto real com o nome de um dos 6 produtos do Figma herdava promoção, marca, fornecedor, NF de 2024 e estoque falsos. Todos recebem os padrões fixos, iguais a cada carga (`provisional/defaults.ts`): sem Mais Vendido; e 30 un. no "Depósito", com mínimo 10, ideal 40 e sem última entrada. Fornecedores, locais e os indicadores fixos da tela de estoque ficam em `provisional/stockExamples.ts`. Os testes das telas usam um módulo de estoque falso com os dados do Figma (`src/testing/figmaStockBackend.ts`), que responde às rotas do contrato abaixo.

**Movimentações no navegador.** Sem o `POST`, as movimentações ficam no `localStorage` (`iconix.erp.movimentacoesEstoqueProvisorias`) e são refeitas sobre o estoque padrão a cada carga: uma entrada de 56 un. (30 un.) continua em 86 un. depois de recarregar a página. Cada navegador tem as suas. Na navegação privada, ou com os dados do site bloqueados, elas valem até recarregar. A última entrada sai só das compras registradas; a última contagem do exemplo ("Hoje, 08:30") anda com o dia e vale até o primeiro inventário, depois sai só das movimentações. As entradas de hoje somam às do Figma no card "Entradas do dia" (+84 unidades, NF-e #4412 e #4409); a acurácia (98,4%) e o último balanço (há 3 dias) são fixos. Sem a rota de estoque, o adaptador busca `GET /api/v1/products` para montar o estoque, então uma página que também lista os produtos faz essa busca duas vezes até a rota existir.

**Mínimos no navegador.** Sem o `PATCH /api/v1/stock/:productId`, o mínimo alterado pelo "Alterar mínimo" fica no `localStorage` (`iconix.erp.minimosEstoqueProvisorios`), pelo id do produto, e substitui o padrão a cada carga; as movimentações são refeitas por cima dele. Como nas movimentações, cada navegador tem os seus, e na navegação privada eles valem até recarregar. No `PATCH` o 404 também quer dizer "produto não encontrado", então só o "Cannot PATCH ..." conta como rota que não existe.

**Regras.** CRÍTICO é abaixo do mínimo, ou sem nada em estoque. ATENÇÃO vai do mínimo até um quarto do caminho para o ideal. Acima disso é NORMAL, com as legendas "Acima do mín" (até a metade do caminho), "Regular" (até 80%) e "Saudável". O selo da linha de Produtos & Preços segue a prioridade Inativo, Reposição (estoque CRÍTICO), Promoção, Mais Vendido e Ativo, e o desconto é calculado pelos preços.

**Divergências do Figma resolvidas.** O "-16 un p/ ideal" da Pilha AA é a distância até o mínimo (4 − 20) e vira "p/ mín". De R$ 119,90 por R$ 99,90 o desconto é de 17%, e não os -15% do Figma.

**Contrato esperado.** Preços em centavos e datas em ISO 8601.

- Produto: o campo opcional `isBestSeller`. Se o backend mandar, ele já vale no lugar do padrão; um `null` nele fica no padrão (`false`). A marca, o detalhe e a promoção (`originalPrice`, `originalPixPrice`, `promotionEndsAt` e `promotion`) já vêm do backend. O código (`code`) e o EAN (`barcode`) já vêm do backend.
- `GET /api/v1/products/:id/price-history` devolve `[{ "sellingPrice", "costPrice", "changedAt" }]`.
- `GET /api/v1/stock` devolve `[{ "productId", "currentStock", "minStock", "idealStock", "unit": "un", "locationId", "location": "Corredor A-02", "sublocation": "Gaveta 01 (Balcão)", "lastEntry": { "date", "supplierName", "invoiceNumber" } }]`, com `lastEntry` nulo quando não houve entrada e `supplierName` nulo quando a entrada não informou o fornecedor.
- `POST /api/v1/stock/movements` recebe, em JSON, `{ "productId", "type": "purchase" | "return" | "supplier_return" | "adjustment" | "breakage" | "inventory", "direction": "in" | "out", "quantity", "date": "AAAA-MM-DD", "supplierId", "supplierName", "invoiceNumber", "unitCost", "basePrice", "pixDiscountPercent", "lot", "expiresAt", "reason" }`, com os nove últimos opcionais (`basePrice` e `pixDiscountPercent` só valem na compra e reprecificam o produto na mesma transação; em outro tipo, 400) (`supplierName` é o fornecedor digitado, texto livre; `supplierId` só vem quando o nome é um dos de `GET /api/v1/suppliers`), e devolve o item de estoque atualizado. A quantidade é sempre positiva: compra e devolução de cliente (`return`) somam, devolução para fornecedor (`supplier_return`) e quebra / avaria (`breakage`) tiram, o ajuste soma com `direction: "in"` e tira com `"out"` (o padrão; `direction` só vale no ajuste), e o inventário troca o estoque pela quantidade contada. Sem `unitCost`, a movimentação guarda o custo atual do produto. Responde 400 para quantidade inválida, saída maior que o estoque ou `direction` fora do ajuste, e 404 para produto inexistente.
- `PATCH /api/v1/stock/:productId` recebe, em JSON, `{ "minStock" }` (inteiro a partir de zero) e devolve o item de estoque atualizado. Responde 400 para mínimo negativo, decimal ou vazio, e 404 para produto inexistente (task [Back] #183).
- `GET /api/v1/stock/movements` devolve as movimentações, da mais nova, com `id`, `createdAt`, `previousStock` e `resultingStock`. Aceita `?productId=`, `?type=`, `?from=` e `?to=` (dias AAAA-MM-DD da movimentação, com as duas pontas) e `?limit=` (até 500). Além dos tipos do painel e do inventário, traz `sale`, a baixa que cada venda grava sozinha, e `initial`, o saldo informado no cadastro do produto.
- `GET /api/v1/stock/movements/impact?from=&to=` devolve o "Impacto no Balanço" do período em centavos, ao custo: `entries` (compra, devolução de cliente, estoque inicial e o ajuste ou o inventário que somam), `losses` (quebra e o ajuste ou o inventário que tiram), `sales` e `supplierReturns`, cada um com `count`, `units` e `value`, mais `byType` e `withoutCost` (movimentações sem custo, fora dos valores).
- `GET /api/v1/stock/summary` devolve `{ "critical", "todayEntries": { "units", "invoiceNumbers" }, "inventoryAccuracy", "lastCountAt", "lastInventoryAt" }`, com a acurácia de 0 a 100.
- `GET /api/v1/stock/locations` devolve `[{ "id", "name" }]`, os endereços que os produtos já têm. Não há cadastro de fornecedores: o fornecedor é texto livre na entrada.

**Como apagar.** O estoque já usa só o backend (sem fallback nem `localStorage`). A pasta `provisional/` fica enquanto Mais Vendido e histórico de preço (`productExtrasApi`) ainda não vierem do backend; aí ela sai inteira. No histórico de preço, o 404 também quer dizer "produto não encontrado", então só a resposta do NestJS para rota desconhecida ("Cannot GET ...") conta como rota que não existe.

## Gestão & Estoque

A página `/estoque` segue o Figma "Gestão & Cadastro de Estoque": o que está acabando, o que chegou hoje e onde cada produto fica. Nome, foto, categoria, preços, código e EAN são os reais (`GET /api/v1/products`); o estoque vem do `useStock`, do backend. Entram os produtos com estoque controlado, os "monitorados"; sem a rota de estoque, são todos. O código fica em `src/presentation/pages/StockPage`.

- **Cabeçalho:** trilha "Catálogo › Gestão de Estoque" (o "Catálogo" leva a Produtos & Preços), e "N monitorados • N críticos • Última contagem". O "N críticos" liga o filtro de críticos.
- **Cards:** Reposição urgente (os críticos, com os nomes e "Filtrar →"), Entradas do dia (unidades e, se houver, as NFs de hoje; sem NF, o card diz "Sem NF-e informada") e Acurácia de inventário (anel de progresso e a data do último balanço; o relatório de acurácia ainda não existe, então o card não tem "Ver Relatório").
- **Filtros:** busca por código (com ou sem "#"), EAN ou nome, sem diferenciar acentos; Categoria; Situação (Crítico, Atenção ou Normal); Local (as áreas de `GET /api/v1/stock/locations`; sem a rota, o filtro não aparece); o chip "Críticos (N)", que é o mesmo filtro da Situação "Crítico"; e o recarregar, que busca produtos e estoque de novo e limpa os filtros (a marcação fica). Todo filtro volta para a página 1.
- **Tabela:** as colunas do Figma. O selo e a legenda da pílula seguem o `stockRules.ts` (veja "Regras" acima): "-16 un p/ mín" no CRÍTICO, "+2 un p/ mín" no ATENÇÃO e "Acima do mín", "Regular" ou "Saudável" no NORMAL. "Repor" aparece só na linha crítica; nas outras, "+ Entrada". O ⋮ tem "Editar produto" (o formulário de Produtos), "Ver movimentações" e "Alterar mínimo". O rodapé tem "Itens por pág" (6, 15 ou 30) e a paginação com setas.
- **Atalhos:** F2 vai para a busca (pela moldura), F6 é a Nova Entrada, F7 abre as movimentações, Espaço marca a linha em foco (ou o único produto na tela, depois de ler o EAN) e L leva o foco à busca, pronta para o leitor. Uma leitura do leitor fora de um campo também vai para a busca. Os chips da barra "Atalhos:" do rodapé são botões que fazem o mesmo que as teclas (#259); o do F7 diz "Movimentações" (no Figma, "Histórico NF", que não é o que ele abre), e o "Espaço Selecionar" marca a última linha que teve foco e devolve o foco a ela.
- **Imprimir e Exportar:** usam as linhas marcadas, mesmo as escondidas pelos filtros; sem marcação, as filtradas. Imprimir abre a janela de impressão só com uma folha simples (`StockPrintSheet`); Exportar baixa `estoque-AAAA-MM-DD.csv` pelo `downloadCsv`.
- **Alterar mínimo (⋮ da linha e do cartão, #184):** abre um `Dialog` com o mínimo atual do produto. Aceita só inteiro a partir de zero; negativo, decimal ou vazio mostram o erro embaixo do campo e nada é enviado. Enquanto salva, o botão vira "Salvando..." desabilitado e o Esc não fecha. Gravado pelo `updateMinStock` do `useStock` da página, a linha, o selo, o chip "Críticos (N)" e o card "Reposição urgente" mudam sem recarregar, e Produtos & Preços (selo e filtro "Reposição") usa o mínimo novo. Sem conexão, ou com o produto excluído (404), a mensagem fica no diálogo e o mínimo anterior continua. O mínimo é por produto, como o `StockItem` e a coluna Mínimo do Figma; a decisão do PO (por produto, global ou global com exceção) está pendente, e um mínimo global trocaria o diálogo por um campo "Mínimo padrão" na página.
- **Movimentações (botão e F7) (#180):** a "Lista de Movimentações" e o "Impacto no Balanço" do protótipo da UX (#176). Filtros de período (padrão: últimos 30 dias; início depois do fim mostra o aviso e não busca) e tipo. Cada linha tem o dia e a hora, o produto, o tipo com "Entrada" ou "Saída", a quantidade com sinal (no inventário, a contagem e a diferença: "= 34 un (ajuste de -3 un)"), o valor ao custo (`unitCost` × unidades que mudaram; "—" sem custo) e a NF ou o motivo. Paginação de 10, 25 ou 50 linhas sobre as 500 mais novas do período. Acima da lista, os cards "Entradas ao custo", "Perdas / quebras ao custo", "Vendas PDV ao custo" e "Devolvido ao fornecedor" (`GET /api/v1/stock/movements/impact`), com o detalhe por tipo. Carregando mostra linhas cinzas; vazio, "Nenhuma movimentação no período" (com "Limpar filtros" se houver filtro); erro, a mensagem e "Tentar novamente". No celular, cada movimentação vira um card. Pelo ⋮, só as do produto, com a última entrada, sem os cards (o resumo é da loja toda).
- **Celular:** abaixo de 768px, os cards empilham, os filtros ficam um por linha com 44px de toque, cada produto vira um cartão (nome, código, situação, estoque, local, "Repor" ou "Movimentar" e ⋮) e a barra de atalhos sai. Em 360px não há rolagem lateral; os testes não medem isso (o jsdom não calcula layout), então confira no navegador.

**Ligação com o painel Nova Entrada & Movimentação (#134).** Os botões que registram movimentação ("Nova Entrada / Ajuste" e F6, "Repor" e "Movimentar") chamam uma função só, `openMovementPanel` em `StockPage.tsx`, com o pedido montado em `movementRequest.ts`: aba, tipo de operação, produto e quantidade ("Repor" pede o que falta até o ideal, +56 un na Pilha AA). A função guarda o pedido e abre o `StockMovementPanel` com ele (veja "Painel Nova Entrada & Movimentação" abaixo). O painel grava pelo `registerMovement` do `useStock` da página, então a linha e os cards mudam na hora, e o aviso ("Entrada registrada", "Ajuste registrado") sai no `StatusToast` da página.

**Modo entrada (#300).** O botão "Modo entrada" abre um quadro acima dos indicadores para dar entrada lendo os códigos. Enquanto ele está aberto, toda leitura do leitor na página (inclusive com o foco num campo de quantidade, que fica como estava) vai para a entrada e não para a busca: o `useStockEntry` busca o produto em `GET /api/v1/products/by-code/:code` (EAN ou código interno, #308) e soma 1 na linha dele; o campo "Código de barras ou código interno" aceita o código digitado. As quantidades podem ser ajustadas ou a linha tirada; "Confirmar entrada" grava tudo numa transação em `POST /api/v1/stock/movements/batch` (cada produto como compra, com o fornecedor do produto), recarrega o estoque e mostra "Entrada registrada: N unidades de M produtos". Quantidade vazia ou zero não confirma. Um código que não existe mostra "Código ... não encontrado." e, se for um EAN válido, "Cadastrar produto com este código", que abre o cadastro já com ele; salvo o produto, ele entra na lista com 1 un. "Sair do modo entrada" (com confirmação se houver itens lidos) devolve o leitor à busca da tela. O modo venda é o PDV.

**Fixo por enquanto:** a acurácia de inventário não é medida pelo sistema e vem nula do `GET /stock/summary`. As categorias "Eletro", "Informática" e "Acessórios" do Figma não existem no backend, então a linha mostra a categoria real do produto.

## Painel Nova Entrada & Movimentação

`StockMovementPanel` (`src/presentation/components/StockMovementPanel`) é o painel lateral do Figma (frame "Html → Body") em que se registra a chegada de mercadoria ou se corrige o estoque. Ele grava pelo `useStock`, e a movimentação vai para `POST /api/v1/stock/movements`.

- **Tipo de Operação:** o único seletor do painel, em grade (#180): Compra e Devolução de cliente (somam), Devolução p/ fornecedor e Quebra / Avaria (tiram) e Ajuste manual, que tira ou, com "Somar", soma. Nenhuma saída tira mais do que o estoque. O inventário ("Inventário Geral" e o botão "Balanço", F8) saiu da tela por decisão do time; o backend e o histórico ainda aceitam movimentações do tipo `inventory`. Não há abas: o tipo escolhido troca os campos (NF-e e fornecedor só na compra, motivo nas outras, com sugestões por tipo), o rótulo da quantidade e o botão ("Confirmar Entrada", "Confirmar Devolução", "Confirmar Ajuste" ou "Confirmar Quebra").
- **1. Identificação do produto:** o campo "Código de Barras (EAN) ou Código Interno" sugere produtos pelo nome, pelo código ou pelo EAN, e o Enter escolhe (a leitura do leitor termina com Enter). Um código que não existe mostra "Produto não encontrado". O cartão mostra foto, código, categoria, local e a situação ("4 UN (CRÍTICO)").
- **2. Dados da movimentação:** na compra, a NF-e e o fornecedor são opcionais, porque quem compra raramente tem nota. A NF-e, se vier, tem só números (até 9 dígitos); o fornecedor é texto livre (#258), já preenchido com o da última entrada do produto. Quando `GET /api/v1/suppliers` existir, os nomes dele aparecem como sugestão no campo. A data começa em hoje e não aceita data futura. A quantidade tem − e +, e o resultado aparece ao vivo ("Estoque: 04 un + 56 un = 60 un"), com "Meta Ideal Atingida", "Acima do mínimo" ou "Ainda abaixo do mínimo".
- **3. Custos & Precificação:** o bloco `PricingFields`, o mesmo do cadastro de produto, começa com o custo, o preço no cartão (o preço base) e o desconto do Pix do produto escolhido. Na **Compra** ele é editável: o custo unitário passa a ser o custo do produto, e a pessoa pode reprecificar informando o preço no cartão ou o markup (um calcula o outro), e ligar ou desligar o desconto do Pix, com o preço Pix, o markup e o lucro no Pix calculados na hora. O custo, o preço e o desconto novos vão junto com a entrada, e só o que mudou entra no corpo do `POST /api/v1/stock/movements` (`basePrice` e `pixDiscountPercent`, gravados na mesma transação da entrada). Nas outras operações o preço e o desconto só são mostrados, e o custo digitado serve só para o custo da movimentação. O custo do lote é unitário × quantidade. Lote e validade (mês/ano) são opcionais.
- **Rodapé:** "Cancelar" e o botão de confirmar. Gravar uma movimentação não imprime etiquetas; elas saem pela tela de Produtos & Preços.
- **Teclado e acessibilidade:** F6 e Enter confirmam, L e F2 levam ao código, e Esc, "ESC ×", "Cancelar" e o clique fora fecham, perguntando antes se há dados preenchidos. O foco fica preso no painel e volta para o botão que o abriu; aberto pela tecla F6 ou com a linha fora da tela depois de gravar (filtro "Críticos"), vai para o `fallbackFocusRef`, o título da página. Sem produto escolhido, o foco já começa no código, pronto para o leitor. No celular (abaixo de 768px), o painel ocupa a tela toda, com o rodapé fixo e alvos de 44px.

| Prop               | Para quê                                                                                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`             | Mostra o painel. Cada abertura começa do zero e busca os produtos de novo                                                                                                                           |
| `initialOperation` | Tipo de Operação ao abrir; `"purchase"` (Compra) por padrão.                                                                                                                                        |
| `initialProductId` | Produto já escolhido ("Repor", "Movimentar")                                                                                                                                                        |
| `initialQuantity`  | Quantidade já preenchida; no "Repor", `getQuantityToIdeal` (`domain/stock/stockRules.ts`), o "+56 un" da Pilha AA                                                                                   |
| `stock`            | O `useStock()` da página. Com ele, a linha e os cards mudam na hora em que o painel grava. Sem ele, o painel carrega o estoque sozinho e a página atualiza o dela no `onSaved`                      |
| `onClose`          | Fechar, gravando ou não                                                                                                                                                                             |
| `onSaved`          | Recebe `{ item, movement, message }` antes de fechar: o estoque atualizado do produto, o que foi gravado e o aviso que a página mostra no `StatusToast` ("Entrada registrada", "Ajuste registrado") |
| `fallbackFocusRef` | Recebe o foco ao fechar quando não há botão para onde voltar (opcional; na tela de Estoque, o título)                                                                                               |

Na tela de Estoque: F6 e "Nova Entrada / Ajuste" abrem sem produto; "Repor" passa o produto e a quantidade até o ideal; "Movimentar" passa o produto. Com o painel aberto, os atalhos da página ficam quietos (ele é um diálogo modal), o F6 de dentro dele confirma e o L leva ao código do painel, e não à busca da página.

## Fiado

A tela `/fiado` (item "Fiado" do menu) é o caderninho do balcão (#296). Sem frame da UX, segue o design system das outras telas.

- **Anotar fiado:** cliente, valor (formato "45,90"), data prevista (começa em hoje; data passada vale e já entra atrasado) e observação opcional. A validação é a do backend, com as mesmas mensagens ("Informe o nome do cliente.", "O valor deve ser maior que zero."); com erro, nada é enviado. Gravou, o formulário limpa, a lista é buscada de novo e o aviso "Fiado de Dona Maria anotado" sai no `StatusToast`.
- **Pendentes:** nome, valor, data prevista e observação, pela data prevista (quem vence primeiro). "Atrasado" (selo CRÍTICO e traço vermelho) e "Vence hoje" (selo ATENÇÃO) vêm do backend (`overdue` e `dueToday`, no dia da loja, fuso de São Paulo). O topo mostra quantos pendentes, o total a receber e quantos atrasados. Carregando, vazio ("Nenhum fiado pendente.") e erro com "Tentar novamente".
- **Marcar como pago:** `PATCH /api/v1/fiados/:id/pago`; o fiado sai da lista na hora.
- **Destaque ao abrir o ERP:** `FiadoDueAlert`, no topo do conteúdo da moldura (`AppLayout`), mostra quantos vencem hoje e quantos estão atrasados, com a soma, e o link "Ver fiados". Não aparece sem nada a cobrar, com o backend fora nem na própria tela Fiado; fechado (×), só volta ao abrir o ERP de novo. Ao sair da tela Fiado ele é buscado de novo, já sem os pagos.

| Rota                                                    | O que faz                                                                                  |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `GET /api/v1/fiados?filter=pending\|dueToday\|overdue\|paid` | Lista pela data prevista; sem `filter`, todos                                              |
| `POST /api/v1/fiados`                                   | `{ "customerName", "amount" (centavos, > 0), "dueDate" ("AAAA-MM-DD"), "note"? }` → 201    |
| `PATCH /api/v1/fiados/:id/pago`                         | Marca como pago (grava `paidAt`); id inexistente → 404                                     |

## Backend hospedado futuramente

Troque `VITE_API_URL` pela URL HTTPS do backend. Em desenvolvimento, o proxy do Vite encaminha `/backend/*` para esse endereço. O build web usa a URL diretamente; a equipe do backend deve permitir a origem do ERP em `CORS_ORIGINS`.

```sh
pnpm build:erp
pnpm preview:erp
```

O build fica em `apps/erp/dist`. Configure o servidor web para servir `index.html` nas rotas do frontend (`/produtos`, por exemplo). As variáveis `VITE_*` são públicas e incorporadas ao build: não use segredos e gere um novo build quando mudar a URL. Sem `VITE_API_URL`, o build usa `/backend`, que deve ser encaminhado à API por um proxy reverso na hospedagem. O preview não substitui um servidor de produção.

Para o login funcionar, o cookie de refresh (`SameSite=Strict`, `Secure` em produção) precisa voltar ao backend:

- **Com o proxy `/backend` (o deploy atual):** defina `REFRESH_COOKIE_PATH=/backend/api/v1/auth` no ambiente do backend, para o cookie ser gravado e apagado com o `Path` que o navegador chama. Sem isso o navegador não devolve o cookie, o refresh responde 401 e a sessão cai a cada recarga. Alternativa, sem mexer no backend: `proxy_cookie_path /api/v1/auth /backend/api/v1/auth;` no nginx-gateway (use só uma das duas).
- **Com `VITE_API_URL`:** o backend precisa estar no mesmo site do ERP (por exemplo, `erp.loja.com.br` e `api.loja.com.br`), e a origem do ERP precisa estar em `CORS_ORIGINS`.
- **Em produção:** defina `JWT_SECRET` no backend.

## Rotas e validação

| Caminho                                                       | Página                                                                                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `/login`                                                      | Login do ERP, fora da moldura; todas as outras rotas exigem a sessão                                                           |
| `/`                                                           | Abre `/produtos`: o ERP não tem painel inicial                                                                                 |
| `/produtos`                                                   | Listagem, cadastro, edição e exclusão de produtos                                                                              |
| `/estoque`                                                    | Gestão & Movimentação de Estoque: estoque de cada produto, filtros, impressão, planilha e o painel Nova Entrada & Movimentação |
| `/fiado`                                                      | Fiado: anotar quem levou sem pagar, lista dos pendentes e "Marcar como pago"                                                   |
| `/caixa-pdv`, `/historico-de-vendas` e `/fechamento-de-caixa` | Telas de caixa que saíram do ERP (o caixa é o app PDV): o link antigo abre `/produtos`                                         |

Configurações (dados das lojas, usuários do ERP com perfil e permissões, impressora de etiquetas e leitor de código de barras) não aparece no menu até ter tela; depende do cadastro de usuários e de lojas no backend. Quando ela entrar, a rota vai em `src/routes.tsx` e o item, em `NAV_ITEMS` do `Sidebar`. O endereço antigo `/configuracoes` cai na página 404.

```sh
pnpm --filter erp test
pnpm --filter erp lint
pnpm build:erp
```
