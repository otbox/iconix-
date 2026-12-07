# PDV local API

API HTTP que roda no computador do caixa (NestJS + TypeORM + SQLite com `better-sqlite3`). O PDV grava cada venda aqui, o que funciona mesmo sem internet, e é esta API que manda as vendas ao backend principal (`apps/backend`). Na janela do Tauri ela sobe sozinha como sidecar (veja o README da raiz).

## Como rodar

```sh
pnpm install
cp apps/pdv-local-api/.env.example apps/pdv-local-api/.env   # opcional
pnpm --filter pdv-local-api dev       # ou `pnpm dev:pdv`, que sobe o caixa junto
```

| Variável | Padrão | Uso |
| --- | --- | --- |
| `PDV_LOCAL_API_PORT` | `3001` | Porta da API (o `PORT` genérico é ignorado: no Windows uma variável do sistema mudaria a porta sem o app saber) |
| `LOCAL_DB_PATH` | `pdv-local.sqlite` | Arquivo do SQLite (o Tauri aponta para a pasta de dados do app) |
| `BACKEND_URL` | `http://localhost:3000` | Backend principal, sem o `/api/v1` |
| `SYNC_INTERVAL_MS` | `15000` | Intervalo do envio automático das vendas; `0` desliga |

## Rotas

| Rota | O que faz |
| --- | --- |
| `GET /` | `{ "message": "Hello from PDV local API" }` |
| `POST /sales` | Grava a venda e tenta mandá-la ao backend na hora |
| `GET /sales` | Vendas gravadas, da mais nova para a mais antiga. `?synced=false`: as que ainda vão para o backend (o "N pendente" do caixa) |
| `POST /sales/sync` | "Reenviar pendentes": manda agora todas as pendentes, inclusive as recusadas antes, e devolve o resumo |

### `POST /sales` (#170)

Os mesmos campos do `POST /api/v1/sales` do backend, em centavos, mais o que só o caixa usa (número, nome do produto e do operador):

```json
{
  "id": "3f0c…",
  "number": "OFF-0042",
  "items": [{ "productId": "8d0c…", "name": "Caixinha de Som BT", "quantity": 2, "unitPrice": 10000 }],
  "paymentMethod": "cash",
  "receivedAmount": 25000,
  "discount": 1000,
  "soldAt": "2026-11-18T13:00:00.000Z",
  "operatorId": "cccc…",
  "operatorName": "Esposa do Sergio"
}
```

- O `ValidationPipe` recusa com 400 campo a mais, valor que não é inteiro e forma de pagamento fora de `cash`, `pix` e `card`. Desconto maior que o subtotal também dá 400.
- O `id` é o UUID gerado pelo caixa e é o mesmo no backend: gravar o mesmo id de novo devolve a venda já gravada, com 200, e não duplica nada.
- `subtotal`, `total` e `changeAmount` (troco) são calculados aqui. Recebido e troco só existem no dinheiro: no Pix e no cartão ficam `null`.
- `name` dos itens, `operatorId` e `operatorName` são opcionais só por causa das vendas antigas que estavam pendentes no navegador do caixa.
- A resposta é a venda gravada com `synced` e `stockWarnings`. A API tenta mandar a venda ao backend na hora, com 3 s de tempo-limite (o caixa espera até 4 s); sem resposta, a venda volta `synced: false` e fica para a fila.

### Sincronização com o backend

A cada `SYNC_INTERVAL_MS`, as vendas com `synced = false` vão da mais antiga para a mais nova ao `POST /api/v1/sales`, só com os campos que o backend aceita (`id`, `items` com `productId`, `quantity` e `unitPrice`, `paymentMethod`, `receivedAmount` no dinheiro, `discount` quando há, `soldAt` e `operatorId` quando há).

| Resposta do backend | O que acontece |
| --- | --- |
| 2xx | `synced = true` e `syncedAt` |
| 4xx (menos 408 e 429) | O motivo fica em `lastSyncError` e a venda sai do envio automático; volta só pelo `POST /sales/sync`. As outras seguem |
| Sem resposta, 5xx, 408 ou 429 | Fica pendente; a rodada para (as seguintes também não iam passar) e a próxima tenta de novo |

O backend não baixa o estoque duas vezes da mesma venda (o id é a chave), então reenviar é seguro. Uma rodada roda por vez.

Venda com produto de exemplo (id que não é UUID, vendido pelo caixa quando ele abre sem o backend) nunca vai ao backend, que não conhece o produto: ela fica marcada `localOnly`, com o motivo em `lastSyncError`, e sai do `GET /sales?synced=false`.

### Banco local

As vendas ficam na tabela `pdv_sales`. A tabela `sale` da versão anterior (total em reais, itens em texto, sem forma de pagamento) não é alterada nem lida: mudar aquela tabela faria o `synchronize` do SQLite recriá-la e esbarrar nas colunas novas obrigatórias. As vendas dela ficam no arquivo só para consulta; o caixa reenviava ao backend as que estavam pendentes pelo navegador, e essas o PDV passa para cá (veja o README do PDV).

## Validação

```sh
pnpm --filter pdv-local-api lint
pnpm --filter pdv-local-api test       # serviço com SQLite em memória e backend simulado
pnpm --filter pdv-local-api test:e2e   # rotas com SQLite em memória e um backend HTTP simulado
pnpm --filter pdv-local-api build
```

O `better-sqlite3` usa o binário pré-compilado que vem no pacote (`prebuilds/`), então os testes rodam sem compilar nada nem precisar do Visual Studio no Windows.

## Limitações

- Na janela do Tauri, o `LOCAL_DB_PATH` vem do app (`apps/pdv/src-tauri/src/lib.rs`) e o `BACKEND_URL` vem do `.env` gravado ao lado do sidecar por `apps/pdv/scripts/prepare-sidecar.sh`. Esse `.env` usa `PDV_BACKEND_URL` ou a mesma `VITE_API_URL` do front (nesta ordem), então a janela e a sincronização apontam para o mesmo servidor. Para trocar a URL sem gerar outro build, abra o app com `BACKEND_URL=...` no ambiente — o `dotenv` não sobrescreve variável já definida.
- Os avisos de estoque das vendas enviadas pela fila não chegam ao caixa; só os do envio na hora (`stockWarnings` da resposta) e os do `POST /sales/sync`.
